// Edge Function: цена товара по ссылке для копилки.
//  • по расписанию (cron, раз в сутки): обновляет цену у целей в режиме «по ссылке»;
//  • по запросу из приложения: «подтянуть цену» при добавлении ссылки и «обновить сейчас».
// Читает только публичную страницу товара (разметка для поисковиков), без обхода защиты магазинов.
// Секреты: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY (выдаются автоматически) и WEBHOOK_SECRET (для расписания).
// Развёртывание: supabase functions deploy price-check --no-verify-jwt (JWT человека проверяется внутри).
import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// <generated:price-parse>
// Этот блок создаётся командой npm run sync:price из src/utils/price-parse.ts, руками его не правьте.
/**
 * Разбор страницы товара: название, фото и цена в рублях.
 * Файл без зависимостей: тот же код вставляется в серверную функцию price-check командой npm run sync:price.
 * Читаем только то, что магазины сами публикуют для поисковиков: разметку JSON-LD (schema.org Product/Offer),
 * метатеги Open Graph и microdata. Если ничего из этого нет, цену определить нельзя, и приложение просит ввести её вручную.
 */

type ProductInfo = {
  title: string | null;
  image: string | null;
  price: number | null;
  currency: string | null;
  source: "json-ld" | "meta" | "microdata" | "market" | "none";
  /** Цена найдена, но не в рублях. */
  problem?: "not-rubles";
};

/** Число из «11 500», «11500.00», «11 499,90 ₽», 11500. null, если это не цена. */
function parsePrice(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  if (typeof raw !== "string") return null;
  let text = raw.replace(/[\s\u00A0\u202F]/g, "").replace(/(?:₽|руб(?:\.|лей|ля|ль)?|р\.?|RUB|RUR)/gi, "");
  if (!/^\d[\d.,]*$/.test(text)) return null;
  const comma = text.lastIndexOf(","), dot = text.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    text = decimal === "," ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "");
  } else if (comma >= 0) {
    text = /^\d{1,3}(,\d{3})+$/.test(text) ? text.replace(/,/g, "") : text.replace(",", ".");
  } else if (dot >= 0 && /^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 && value < 1e9 ? Math.round(value * 100) / 100 : null;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&");
}
const cleanTitle = (t: unknown): string | null => {
  if (typeof t !== "string") return null;
  const text = decodeEntities(t).replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 120) : null;
};
const absolute = (value: unknown, base: string): string | null => {
  if (typeof value !== "string" || !value.trim()) return null;
  try { const url = new URL(decodeEntities(value.trim()), base); return url.protocol === "http:" || url.protocol === "https:" ? url.href : null; } catch { return null; }
};
const normCurrency = (c: unknown): string | null => (typeof c === "string" && c.trim() ? c.trim().toUpperCase() : null);
const isRub = (c: string | null) => c === null || c === "RUB" || c === "RUR" || c === "₽";

type Json = Record<string, unknown>;
const asArray = <T,>(v: T | T[] | undefined | null): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

/** Все объекты из JSON-LD (в том числе внутри @graph и массивов). */
function ldNodes(html: string): Json[] {
  const out: Json[] = [];
  const walk = (node: unknown, depth: number) => {
    if (depth > 6 || node === null || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach((n) => walk(n, depth + 1)); return; }
    const obj = node as Json;
    out.push(obj);
    if (obj["@graph"]) walk(obj["@graph"], depth + 1);
    if (obj.hasVariant) walk(obj.hasVariant, depth + 1);
  };
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim()), 0); } catch { /* битая разметка пропускается */ }
  }
  return out;
}
const isProduct = (n: Json) => asArray(n["@type"] as string | string[]).some((t) => typeof t === "string" && /^(Product|ProductGroup|IndividualProduct)$/i.test(t.replace(/^.*[/#]/, "")));

function offerPrice(offers: unknown): { price: number | null; currency: string | null } {
  for (const offer of asArray(offers as Json | Json[])) {
    if (!offer || typeof offer !== "object") continue;
    const spec = asArray((offer as Json).priceSpecification as Json | Json[])[0] ?? {};
    const price = parsePrice((offer as Json).price) ?? parsePrice((offer as Json).lowPrice) ?? parsePrice((spec as Json).price);
    if (price !== null) return { price, currency: normCurrency((offer as Json).priceCurrency) ?? normCurrency((spec as Json).priceCurrency) };
    const nested = offerPrice((offer as Json).offers);
    if (nested.price !== null) return nested;
  }
  return { price: null, currency: null };
}

function metaMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /content\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1];
    if (key && content !== undefined && !map.has(key)) map.set(key, content);
  }
  return map;
}

/**
 * Яндекс Маркет не отдаёт цену в стандартной разметке, но кладёт в данные страницы блок аналитики ecommerce.detail
 * с обычной ценой товара (без скидки по карте Яндекс Пэй и без зачёркнутой «старой» цены).
 */
function marketPrice(html: string, baseUrl: string): number | null {
  let host = "";
  try { host = new URL(baseUrl).hostname; } catch { return null; }
  if (!/(^|\.)market\.yandex\.(ru|by|kz|uz)$/.test(host)) return null;
  const m = /"ecommerce"\s*:\s*\{\s*"detail"\s*:\s*\{\s*"products"\s*:\s*\[\s*\{[^\]]*?"price"\s*:\s*(\d+(?:\.\d+)?)/.exec(html);
  return parsePrice(m?.[1]);
}

function extractProduct(html: string, baseUrl: string): ProductInfo {
  const meta = metaMap(html);
  let title: string | null = null, image: string | null = null;
  let price: number | null = null, currency: string | null = null;
  let source: ProductInfo["source"] = "none";

  // 1. JSON-LD: самый надёжный источник
  for (const node of ldNodes(html).filter(isProduct)) {
    title ??= cleanTitle(node.name);
    const img = asArray(node.image as unknown)[0];
    image ??= absolute(typeof img === "object" && img ? (img as Json).url : img, baseUrl);
    if (price === null) {
      const found = offerPrice(node.offers);
      if (found.price !== null) { price = found.price; currency = found.currency; source = "json-ld"; }
    }
  }

  // 2. Метатеги Open Graph / product
  if (price === null) {
    const amount = meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("product:sale_price:amount");
    const found = parsePrice(amount);
    if (found !== null) { price = found; currency = normCurrency(meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? meta.get("product:sale_price:currency")); source = "meta"; }
  }
  // 3. Microdata: <meta itemprop="price" content="…"> или <span itemprop="price" content="…">
  if (price === null) {
    const m = /itemprop\s*=\s*["']price["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(html) ?? /content\s*=\s*["']([^"']+)["'][^>]*itemprop\s*=\s*["']price["']/i.exec(html);
    const found = parsePrice(m?.[1]);
    if (found !== null) {
      price = found; source = "microdata";
      const cur = /itemprop\s*=\s*["']priceCurrency["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(html) ?? /content\s*=\s*["']([^"']+)["'][^>]*itemprop\s*=\s*["']priceCurrency["']/i.exec(html);
      currency = normCurrency(cur?.[1]);
    }
  }

  // 4. Яндекс Маркет: обычная цена из данных страницы (рубли)
  if (price === null) {
    const found = marketPrice(html, baseUrl);
    if (found !== null) { price = found; currency = "RUB"; source = "market"; }
  }

  title ??= cleanTitle(meta.get("og:title")) ?? cleanTitle(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
  image ??= absolute(meta.get("og:image") ?? meta.get("twitter:image"), baseUrl);

  if (price !== null && !isRub(currency)) return { title, image, price: null, currency, source, problem: "not-rubles" };
  return { title, image, price, currency, source: price === null ? "none" : source };
}
// </generated:price-parse>

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const UA = "Mozilla/5.0 (compatible; TogetherPriceCheck/1.0)";
const MAX_BYTES = 2_000_000;
const JUMP = 0.3; // скачок цены больше 30% требует подтверждения человека

class UserError extends Error {}

/* ---------- Защита от обращения к внутренним адресам (SSRF) ---------- */

function privateIPv4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || a >= 224;
}
function privateIPv6(ip: string): boolean {
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  if (v === "::" || v === "::1") return true;
  if (/^(fc|fd|fe[89ab]|fe[c-f])/.test(v)) return true; // уникальные локальные, link-local, site-local
  if (v.startsWith("64:ff9b:") || v.startsWith("2002:") || v.startsWith("2001:db8")) return true; // NAT64, 6to4, документация
  // IPv4 внутри IPv6: ::ffff:1.2.3.4 и (после нормализации адреса в URL) ::ffff:7f00:1
  const dotted = /^(?:0:0:0:0:0:ffff:|::ffff:|::)(\d+\.\d+\.\d+\.\d+)$/.exec(v);
  if (dotted) return privateIPv4(dotted[1]);
  const hex = /^(?:0{1,4}:){5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$|^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(v);
  if (hex) {
    const hi = parseInt(hex[1] ?? hex[3], 16), lo = parseInt(hex[2] ?? hex[4], 16);
    return privateIPv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
  }
  return false;
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new UserError("Ссылка выглядит неверно."); }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UserError("Нужна ссылка, которая начинается с http или https.");
  if (url.username || url.password) throw new UserError("Ссылка не должна содержать логин и пароль.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new UserError("Эта ссылка не подходит.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || /\.(localhost|local|internal|lan|home\.arpa)$/.test(host)) throw new UserError("Эта ссылка не подходит.");
  if (/^[\d.]+$/.test(host)) { if (privateIPv4(host)) throw new UserError("Эта ссылка не подходит."); }
  else if (host.includes(":")) { if (privateIPv6(host)) throw new UserError("Эта ссылка не подходит."); }
  else {
    // Имя сайта не должно вести во внутреннюю сеть
    const [a, aaaa] = await Promise.all([Deno.resolveDns(host, "A").catch(() => [] as string[]), Deno.resolveDns(host, "AAAA").catch(() => [] as string[])]);
    if ([...a, ...aaaa].some((ip) => privateIPv4(ip) || privateIPv6(ip))) throw new UserError("Эта ссылка не подходит.");
  }
  return url;
}

async function readLimited(res: Response): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value); total += value.length;
  }
  reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(total, MAX_BYTES));
  let offset = 0;
  for (const c of chunks) { const part = c.subarray(0, out.length - offset); out.set(part, offset); offset += part.length; if (offset >= out.length) break; }
  return out;
}

function decodeBody(bytes: Uint8Array, contentType: string): string {
  const header = /charset=([\w-]+)/i.exec(contentType)?.[1];
  const sniff = /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder("latin1").decode(bytes.subarray(0, 4096)))?.[1];
  for (const label of [header, sniff, "utf-8"]) {
    if (!label) continue;
    try { return new TextDecoder(label).decode(bytes); } catch { /* неизвестная кодировка: пробуем следующую */ }
  }
  return new TextDecoder().decode(bytes);
}

/** Скачивает страницу: до 3 перенаправлений, каждое проверяется заново; таймаут 9 секунд; не больше 2 МБ. */
async function fetchPage(raw: string): Promise<{ html: string; finalUrl: string }> {
  let url = await assertPublicUrl(raw);
  for (let hop = 0; hop <= 3; hop++) {
    let res: Response;
    try {
      res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(9000), headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "ru-RU,ru;q=0.9" } });
    } catch {
      throw new UserError("Сайт не ответил. Попробуйте позже.");
    }
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get("location");
      if (!location) throw new UserError("Сайт вернул неверное перенаправление.");
      url = await assertPublicUrl(new URL(location, url).href);
      continue;
    }
    if (res.status === 403 || res.status === 429 || res.status === 503) throw new UserError("Магазин не отдаёт цену автоматически. Введите цену вручную.");
    if (!res.ok) throw new UserError(`Магазин ответил ошибкой ${res.status}.`);
    const type = res.headers.get("content-type") ?? "";
    if (!/html|xml/i.test(type)) throw new UserError("По этой ссылке не страница товара.");
    return { html: decodeBody(await readLimited(res), type), finalUrl: url.href };
  }
  throw new UserError("Слишком много перенаправлений.");
}

async function inspect(link: string) {
  const { html, finalUrl } = await fetchPage(link);
  return extractProduct(html, finalUrl);
}

/* ---------- Проверка цели ---------- */

// deno-lint-ignore no-explicit-any
type Goal = Record<string, any>;

async function checkGoal(goal: Goal): Promise<{ ok: boolean; error?: string; price?: number; pending?: number | null }> {
  const now = new Date().toISOString();
  try {
    const info = await inspect(goal.link);
    if (info.price === null) {
      const error = info.problem === "not-rubles" ? "Цена на сайте указана не в рублях." : "Не удалось найти цену на странице. Введите её вручную.";
      await admin.from("savings_goals").update({ price_checked_at: now, price_error: error }).eq("id", goal.id);
      return { ok: false, error };
    }
    const current = Number(goal.price);
    const patch: Record<string, unknown> = { price_checked_at: now, price_error: null };
    if (!goal.image_url && info.image) patch.image_url = info.image;
    let pending: number | null = goal.pending_price === null || goal.pending_price === undefined ? null : Number(goal.pending_price);
    if (info.price === current) {
      if (pending !== null) { patch.pending_price = null; pending = null; }
    } else if (current > 0 && Math.abs(info.price - current) / current > JUMP) {
      if (pending !== info.price) patch.pending_price = info.price; // большой скачок: ждём подтверждения человека
      pending = info.price;
    } else {
      patch.price = info.price;
      if (pending !== null) { patch.pending_price = null; pending = null; }
    }
    await admin.from("savings_goals").update(patch).eq("id", goal.id);
    return { ok: true, price: (patch.price as number | undefined) ?? current, pending };
  } catch (e) {
    const error = e instanceof UserError ? e.message : "Не удалось проверить цену. Попробуем ещё раз позже.";
    if (!(e instanceof UserError)) console.error("price check failed", goal.id, e);
    await admin.from("savings_goals").update({ price_checked_at: now, price_error: error }).eq("id", goal.id);
    return { ok: false, error };
  }
}

async function runCron() {
  const cutoff = new Date(Date.now() - 20 * 3600_000).toISOString();
  const { data } = await admin.from("savings_goals").select("*").eq("price_mode", "tracked").is("archived_at", null).not("link", "is", null)
    .or(`price_checked_at.is.null,price_checked_at.lt.${cutoff}`).order("price_checked_at", { ascending: true, nullsFirst: true }).limit(40);
  let ok = 0;
  for (const goal of data ?? []) {
    if ((await checkGoal(goal)).ok) ok++;
    await new Promise((r) => setTimeout(r, 1500)); // не нагружаем магазины
  }
  return { checked: data?.length ?? 0, ok };
}

/* ---------- Доступ ---------- */

function secretMatches(received: string | null): boolean {
  const expected = Deno.env.get("WEBHOOK_SECRET");
  if (!expected || received === null) return false;
  const a = new TextEncoder().encode(received), b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function userFrom(req: Request) {
  const header = req.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const { data } = await admin.auth.getUser(header.slice(7));
  if (!data.user) return null;
  const client = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { global: { headers: { Authorization: header } } });
  return { id: data.user.id, client };
}

// Простое ограничение: не больше 30 обращений в час от одного человека (в пределах работающего экземпляра функции)
const calls = new Map<string, number[]>();
function allowed(userId: string): boolean {
  const hourAgo = Date.now() - 3600_000;
  const recent = (calls.get(userId) ?? []).filter((t) => t > hourAgo);
  if (recent.length >= 30) { calls.set(userId, recent); return false; }
  recent.push(Date.now()); calls.set(userId, recent);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Метод не поддерживается." }, 405);
  try {
    const body = await req.json().catch(() => ({}));

    // По расписанию: запрос из базы с секретом
    if (secretMatches(req.headers.get("x-webhook-secret"))) {
      if (body.type === "cron") return json(await runCron());
      return json({ error: "Неизвестный запрос." }, 400);
    }

    // Из приложения: нужен вход в аккаунт
    const user = await userFrom(req);
    if (!user) return json({ error: "Войдите в аккаунт." }, 401);
    if (!allowed(user.id)) return json({ error: "Слишком много проверок. Попробуйте через час." }, 429);

    if (typeof body.url === "string") {
      try {
        const info = await inspect(body.url);
        return json({ title: info.title, image: info.image, price: info.price, currency: info.currency, problem: info.problem ?? null });
      } catch (e) {
        if (e instanceof UserError) return json({ error: e.message });
        throw e;
      }
    }

    if (typeof body.goalId === "string") {
      // Читаем цель от имени человека: политики базы не покажут чужую скрытую цель
      const { data: goal } = await user.client.from("savings_goals").select("*").eq("id", body.goalId).maybeSingle();
      if (!goal) return json({ error: "Цель не найдена." }, 404);
      if (goal.scope === "personal" && goal.owner_id !== user.id) return json({ error: "Эту цель может обновлять только владелец." }, 403);
      if (!goal.link) return json({ error: "У цели нет ссылки." }, 400);
      return json(await checkGoal(goal));
    }
    return json({ error: "Неизвестный запрос." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Ошибка сервера." }, 500);
  }
});
