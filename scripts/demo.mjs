// Демо-режим: приложение работает без интернета и без вашего Supabase.
// Запуск: npm run demo, затем откройте http://localhost:3000 и войдите с любой почтой и паролем.
// Поддельный сервер хранит данные только в памяти: после остановки всё возвращается к тестовым данным.
// Нужен, чтобы смотреть оформление, блоки и экраны. Настоящие функции базы (миграции, уведомления, проверка цен) здесь не работают.
import http from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const MOCK_PORT = Number(process.env.MOCK_PORT ?? 54321);
const APP_PORT = Number(process.env.PORT ?? 3000);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const iso = (d) => d.toISOString().slice(0, 10);
const today = new Date();
const ago = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return iso(d); };
const ahead = (n) => ago(-n);

const me = { id: "u-me", email: "demo@together.local", display_name: "Аня", avatar_url: null, created_at: "2024-01-01T00:00:00Z" };
const partner = { id: "u-p", email: "max@together.local", display_name: "Макс", avatar_url: null, created_at: "2024-01-01T00:00:00Z" };
const couple = { id: "c1", start_date: "2024-09-10", created_at: "2024-09-10T00:00:00Z", features: null };

const db = {
  habits: [
    { id: "h1", couple_id: "c1", owner_id: null, scope: "shared", title: "Прогулка 30 минут", created_at: ago(60) + "T10:00:00Z", color: "sage", icon: "walk" },
    { id: "h2", couple_id: "c1", owner_id: "u-me", scope: "personal", title: "Стакан воды утром", created_at: ago(50) + "T10:00:00Z", color: "ocean", icon: "water" },
  ],
  habit_checkins: [0, 1, 2, 3, 5].map((n) => ({ id: randomUUID(), habit_id: "h1", user_id: "u-me", day: ago(n) })).concat([0, 1, 2].map((n) => ({ id: randomUUID(), habit_id: "h1", user_id: "u-p", day: ago(n) }))),
  calendar_events: [
    { id: "e1", couple_id: "c1", created_by: "u-me", title: "Ужин в «Саду»", note: null, color: "rose", start_day: ahead(2), end_day: ahead(2), repeat: "none", start_time: "19:00", end_time: "21:00" },
    { id: "e2", couple_id: "c1", created_by: "u-p", title: "Поездка к родителям", note: null, color: "sunset", start_day: ahead(5), end_day: ahead(6), repeat: "none" },
  ],
  mood_entries: [{ id: "m1", couple_id: "c1", user_id: "u-p", mood: "good", note: null, day: ago(0) }],
  todos: [{ id: "t1", couple_id: "c1", created_by: "u-me", title: "Купить билеты", assignee_id: null, due_day: ahead(3), done_at: null, done_by: null, created_at: ago(2) + "T10:00:00Z", color: null, sort_order: 0 }],
  gratitude_notes: [{ id: "g1", couple_id: "c1", user_id: "u-p", day: ago(1), text: "Спасибо за вкусный ужин" }],
  savings_goals: [{ id: "sg1", couple_id: "c1", owner_id: "u-me", scope: "shared", title: "Отпуск у моря", link: null, image_url: null, price: 120000, price_mode: "manual", pending_price: null, color: "ocean", archived_at: null, created_at: ago(30) + "T10:00:00Z" }],
  savings_contributions: [{ id: "sc1", goal_id: "sg1", couple_id: "c1", user_id: "u-me", amount: 45000, note: null, day: ago(5), created_at: ago(5) + "T10:00:00Z" }],
};

const session = () => {
  const exp = Math.floor(Date.now() / 1000) + 86400;
  const user = { id: me.id, email: me.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: { display_name: me.display_name }, created_at: me.created_at };
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: me.id, role: "authenticated", exp })}.demo`;
  return { access_token: token, refresh_token: "demo-refresh", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
};

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" };
const send = (res, status, body, extra = {}) => { res.writeHead(status, { ...cors, "content-type": "application/json", ...extra }); res.end(body === undefined ? "" : JSON.stringify(body)); };

/** Простые фильтры PostgREST: поле=eq.значение и поле=in.(a,b). Остальные игнорируются. */
function filterRows(rows, params) {
  return rows.filter((row) => {
    for (const [key, value] of params) {
      if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(key)) continue;
      const eq = /^eq\.(.*)$/.exec(value);
      const inn = /^in\.\((.*)\)$/.exec(value);
      if (eq && String(row[key]) !== eq[1]) return false;
      if (inn && !inn[1].split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(row[key]))) return false;
    }
    return true;
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${MOCK_PORT}`);
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const chunks = []; for await (const c of req) chunks.push(c);
  let body = {}; try { body = JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { /* не JSON */ }
  const path = url.pathname;

  // ---- вход
  if (path === "/auth/v1/token" || path === "/auth/v1/signup") return send(res, 200, session());
  if (path === "/auth/v1/user") return send(res, 200, session().user);
  if (path.startsWith("/auth/v1/")) return send(res, 200, {});

  // ---- функции и хранилище
  if (path.startsWith("/functions/v1/")) return send(res, 200, { error: "В демо-режиме эта возможность недоступна." });
  if (path.startsWith("/storage/v1/")) return send(res, 200, {});

  // ---- база
  if (path === "/rest/v1/rpc/get_workspace") return send(res, 200, { profile: me, couple, member_ids: [me.id, partner.id], partner, alias: null });
  if (path.startsWith("/rest/v1/rpc/")) return send(res, 200, null);
  if (path.startsWith("/rest/v1/")) {
    const table = path.split("/").pop();
    const rows = (db[table] ??= []);
    const wantsObject = (req.headers.accept ?? "").includes("vnd.pgrst.object");
    const prefer = req.headers.prefer ?? "";
    if (req.method === "GET" || req.method === "HEAD") {
      const found = filterRows(rows, url.searchParams);
      if (wantsObject) return found.length ? send(res, 200, found[0]) : send(res, 406, { code: "PGRST116", message: "no rows", details: null, hint: null });
      return send(res, 200, found);
    }
    if (req.method === "POST") {
      const incoming = Array.isArray(body) ? body : [body];
      const keys = (url.searchParams.get("on_conflict") ?? "").split(",").filter(Boolean);
      const saved = incoming.map((item) => {
        const row = { id: randomUUID(), created_at: new Date().toISOString(), ...item };
        const same = keys.length ? rows.findIndex((r) => keys.every((k) => String(r[k]) === String(row[k]))) : -1;
        if (same >= 0) { rows[same] = { ...rows[same], ...item }; return rows[same]; }
        rows.push(row); return row;
      });
      if (prefer.includes("return=representation")) return send(res, 201, wantsObject ? saved[0] : saved);
      return send(res, 201, undefined);
    }
    if (req.method === "PATCH") {
      const found = filterRows(rows, url.searchParams);
      found.forEach((r) => Object.assign(r, body));
      return prefer.includes("return=representation") ? send(res, 200, wantsObject ? (found[0] ?? null) : found) : send(res, 204);
    }
    if (req.method === "DELETE") {
      const found = new Set(filterRows(rows, url.searchParams));
      db[table] = rows.filter((r) => !found.has(r));
      return prefer.includes("return=representation") ? send(res, 200, [...found]) : send(res, 204);
    }
  }
  send(res, 404, { message: "Не найдено" });
});

server.listen(MOCK_PORT, () => {
  console.log(`\nДемо-сервер запущен на порту ${MOCK_PORT}.`);
  console.log(`Откройте http://localhost:${APP_PORT} и войдите с любой почтой и паролем.\n`);
  const child = spawn("npx", ["next", "dev", "-p", String(APP_PORT)], {
    stdio: "inherit", shell: true,
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${MOCK_PORT}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: "demo-key", NEXT_TELEMETRY_DISABLED: "1" },
  });
  const stop = () => { child.kill(); server.close(); process.exit(0); };
  process.on("SIGINT", stop); process.on("SIGTERM", stop);
  child.on("exit", (code) => { server.close(); process.exit(code ?? 0); });
});
