// Edge Function: отправляет push-уведомления.
//  • по расписанию (cron, раз в час): напоминания о привычках, памятные даты, события календаря;
//  • по событию в базе: партнёр отметил настроение / выполнил привычку.
// Для телефона (Android) нужен только секрет FIREBASE_SERVICE_ACCOUNT.
// Уведомления в браузере (VAPID_PUBLIC_KEY и VAPID_PRIVATE_KEY) необязательны.
import { createClient } from "npm:@supabase/supabase-js@2";
import { nextReminderAt, reminderDay, whenLabel } from "./reminders.ts";
import { messageOf, routeOf, type Change } from "./partner-events.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// deno-lint-ignore no-explicit-any
let webpushLib: any = undefined;
/** Библиотека веб-пуша подключается, только если заданы ключи VAPID. */
// deno-lint-ignore no-explicit-any
async function webPush(): Promise<any | null> {
  if (webpushLib !== undefined) return webpushLib;
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return (webpushLib = null);
  const mod = await import("npm:web-push@3.6.7");
  mod.default.setVapidDetails(Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com", pub, priv);
  return (webpushLib = mod.default);
}

type Payload = { title: string; body: string; url?: string; tag?: string };
const MORNING_HOUR = 9;
// <generated:moods>
// Этот блок создаётся командой npm run sync:moods из src/lib/moods.ts, руками его не правьте.
const MOODS: Record<string, string> = {
  good: "😊 Хорошо",
  great: "🤩 Прекрасно",
  love: "😍 Влюблён",
  happy: "😄 Счастье",
  joyful: "😆 Радость",
  excited: "🥳 Восторг",
  inspired: "💡 Вдохновение",
  grateful: "🙏 Благодарность",
  proud: "😎 Гордость",
  playful: "😜 Игривое",
  energetic: "⚡ Бодрость",
  cozy: "🥰 Уют",
  tender: "🫶 Нежность",
  confident: "💪 Уверенность",
  calm: "😌 Спокойно",
  tired: "🫠 Без сил",
  miss: "🥹 Скучаю",
  thoughtful: "🤔 Задумчиво",
  bored: "😑 Скучно",
  sleepy: "🥱 Сонно",
  curious: "🧐 Любопытно",
  surprised: "😲 Удивление",
  confused: "😕 Растерянность",
  nostalgic: "🌅 Ностальгия",
  indifferent: "😐 Безразлично",
  focused: "🎯 Сосредоточенно",
  sad: "😢 Грустно",
  stressed: "😰 Тревожно",
  angry: "😡 Злой",
  annoyed: "😤 Раздражение",
  lonely: "😔 Одиноко",
  hurt: "💔 Обида",
  disappointed: "😞 Разочарование",
  exhausted: "😩 Выжато",
  overwhelmed: "🤯 Перегруз",
  afraid: "😨 Страх",
  ashamed: "😳 Стыд",
  jealous: "😒 Ревность",
  guilty: "😓 Вина",
  sick: "🤒 Нездоровится",
};
// </generated:moods>

/* ---------- Android (Firebase Cloud Messaging, HTTP v1) ---------- */
const b64url = (input: string | ArrayBuffer) => {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let fcmCache: { token: string; projectId: string; exp: number } | null = null;

async function fcmAccess(): Promise<{ token: string; projectId: string } | null> {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT");
  if (!raw) return null;
  if (fcmCache && fcmCache.exp > Date.now() + 60_000) return fcmCache;
  const account = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({
    iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }))}`;
  const der = Uint8Array.from(atob(String(account.private_key).replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(signature)}` }),
  });
  if (!res.ok) { console.error("FCM auth failed", await res.text()); return null; }
  const json = await res.json();
  fcmCache = { token: json.access_token, projectId: account.project_id, exp: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return fcmCache;
}

/** Возвращает false, если токен устарел и его нужно удалить. */
async function sendFcm(token: string, payload: Payload): Promise<boolean> {
  const access = await fcmAccess();
  if (!access) return true;
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${access.projectId}/messages:send`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${access.token}` },
    body: JSON.stringify({ message: {
      token,
      notification: { title: payload.title, body: payload.body },
      data: { url: payload.url ?? "/dashboard", tag: payload.tag ?? "" },
      android: { priority: "HIGH", notification: { channel_id: "together_default", tag: payload.tag, icon: "ic_stat_notify", color: "#4A52A3" } },
    } }),
  });
  if (res.ok) return true;
  const text = await res.text();
  return !(res.status === 404 || text.includes("UNREGISTERED") || text.includes("INVALID_ARGUMENT"));
}

/** Тихие часы: окно может переходить через полночь (то же правило, что inQuietHours в src/utils/notification-time.ts). */
function inQuiet(hour: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

// deno-lint-ignore no-explicit-any
type PrefsRow = Record<string, any> | null | undefined;

/** Нужно ли сейчас молчать для этого человека: пауза или тихие часы. */
function isSilenced(p: PrefsRow): boolean {
  if (!p) return false;
  if (p.paused_until && Date.parse(p.paused_until) > Date.now()) return true;
  if (p.quiet_enabled) return inQuiet(localNow(p.timezone ?? "UTC").hour, p.quiet_from ?? 23, p.quiet_to ?? 8);
  return false;
}

async function push(userId: string, original: Payload) {
  let payload = original;
  const result = { android: 0, web: 0, failed: 0 };
  // Список уведомлений в приложении (колокольчик): запись остаётся всегда.
  const { error } = await sb.from("notifications").insert({ user_id: userId, title: payload.title, body: original.body, url: original.url ?? null, tag: original.tag ?? null });
  if (error) console.error("Inbox insert failed", error.message);
  // Звук и всплывающее окно подчиняются паузе, тихим часам и настройкам.
  // select("*"): работает и до миграций 039/046 (нет новых колонок: ограничений нет).
  const prefs = (await sb.from("notification_prefs").select("*").eq("user_id", userId).maybeSingle()).data;
  if (isSilenced(prefs)) return result;
  if (payload.tag === "support" && prefs?.support_replies === false) return result;
  if (payload.tag?.startsWith("calendar-event-") && prefs?.event_reminders === false) return result;
  // «Скрывать текст в уведомлениях»: на экране блокировки только заголовок, а полный текст остаётся в колокольчике
  if (prefs?.hide_previews === true) payload = { ...payload, body: "Откройте приложение, чтобы прочитать" };
  const { data: devices } = await sb.from("device_tokens").select("id,token").eq("user_id", userId);
  for (const d of devices ?? []) {
    try {
      if (await sendFcm(d.token, payload)) result.android++;
      else { result.failed++; await sb.from("device_tokens").delete().eq("id", d.id); }
    } catch (e) { result.failed++; console.error("FCM error", e); }
  }

  const webpush = await webPush();
  if (!webpush) return result;
  const { data: subs } = await sb.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", userId);
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86_400 });
      result.web++;
    } catch (e) {
      result.failed++;
      const code = (e as { statusCode?: number }).statusCode;
      console.error("Web push error", code, (e as { body?: string }).body ?? "");
      // 404/410: устройство отписалось; 401/403: подписка создана с другим ключом VAPID. Приложение переподпишет устройство само.
      if (code === 404 || code === 410 || code === 401 || code === 403) await sb.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
  return result;
}

/** Местная дата и час в часовом поясе пользователя. */
function localNow(tz: string) {
  let zone = tz;
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { zone = "UTC"; }
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

/* Памятные даты: те же правила, что в src/utils/days.ts */
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoOf = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => isoOf(ms(iso) + n * 86_400_000);
function addMonths(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return isoOf(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last)));
}
const DAY_MARKS = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000];
function keyDateToday(start: string, today: string): string | null {
  for (const n of DAY_MARKS) if (addDays(start, n) === today) return `${n} дней вместе`;
  if (addMonths(start, 6) === today) return "полгода вместе";
  for (let y = 1; y <= 60; y++) if (addMonths(start, y * 12) === today) return y === 1 ? "год вместе" : `${y} лет вместе`;
  return null;
}

/** Начинается ли пометка (с учётом повтора) в этот день. */
function startsOn(start: string, repeat: string, date: string): boolean {
  if (date < start) return false;
  if (repeat === "none" || !repeat) return start === date;
  if (repeat === "daily") return true;
  if (repeat === "weekly") return (ms(date) - ms(start)) / 86_400_000 % 7 === 0;
  const months = repeat === "yearly" ? 12 : 1;
  const [y1, m1] = start.split("-").map(Number), [y2, m2] = date.split("-").map(Number);
  const diff = (y2 - y1) * 12 + (m2 - m1);
  return diff % months === 0 && addMonths(start, diff) === date;
}

/** Напоминания, заданные у событий календаря. Cron вызывает это каждую минуту. */
async function runCalendarReminders() {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const { data: due, error } = await sb.from("calendar_events")
    .select("id,couple_id,created_by,title,start_day,start_time,repeat,reminder_at,reminder_offset_minutes")
    .not("reminder_at", "is", null)
    .is("reminder_sent_at", null)
    .lte("reminder_at", now)
    .limit(100);
  if (error) {
    // Старые проекты до миграций 045/046 продолжают получать остальные уведомления.
    if (!/reminder_/.test(error.message ?? "")) console.error("Calendar reminder query failed", error.message);
    return;
  }
  for (const event of due ?? []) {
    const firedAt = Date.parse(event.reminder_at);
    const members = await membersOf(event.couple_id);
    const prefsRows = members.length ? (await sb.from("notification_prefs").select("*").in("user_id", members)).data ?? [] : [];
    const zones = new Map<string, string>(prefsRows.map((p) => [p.user_id as string, (p.timezone as string | null) ?? "UTC"]));
    const authorZone = zones.get(event.created_by) ?? zones.values().next().value ?? "UTC";
    // Повторяющееся событие получает следующее напоминание, остальные помечаются отправленными.
    // Забираем задачу атомарно (по id и прежнему моменту), чтобы два запуска cron не отправили дубль.
    const next = nextReminderAt(event, Math.max(firedAt, nowMs), authorZone);
    const patch = next !== null ? { reminder_at: new Date(next).toISOString(), reminder_sent_at: null } : { reminder_sent_at: now };
    const { data: claimed, error: claimError } = await sb.from("calendar_events").update(patch).eq("id", event.id).eq("reminder_at", event.reminder_at).select("id");
    if (claimError || !claimed?.length) continue;
    if (nowMs - firedAt > 6 * 3_600_000) continue; // сервис долго не работал: запоздалое уведомление только разбудит
    const day = reminderDay(event, firedAt, authorZone);
    for (const userId of members) {
      const zone = zones.get(userId) ?? authorZone;
      await push(userId, {
        title: `⏰ ${event.title}`,
        body: whenLabel(day, event.start_time, localNow(zone).date),
        url: `/calendar?date=${day}`,
        tag: `calendar-event-${event.id}`,
      });
    }
  }
}

async function runCron() {
  // Список уведомлений хранит историю 30 дней
  await sb.from("notifications").delete().lt("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  // Служебные журналы админ-панели: ошибки хранятся 30 дней, заходы по дням год
  await sb.from("client_errors").delete().lt("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
  await sb.from("activity_days").delete().lt("day", new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10));
  const [{ data: prefs }, { data: members }, { data: couples }] = await Promise.all([
    sb.from("notification_prefs").select("*"),
    sb.from("couple_members").select("user_id,couple_id"),
    sb.from("couples").select("id,start_date,features"),
  ]);
  const coupleOfUser = new Map((members ?? []).map((m) => [m.user_id, m.couple_id]));
  const coupleById = new Map((couples ?? []).map((c) => [c.id, c]));

  for (const p of prefs ?? []) {
    const couple = coupleById.get(coupleOfUser.get(p.user_id));
    if (!couple) continue;
    const { date, hour } = localNow(p.timezone);

    if (p.habits && hour === p.habits_hour && couple.features?.habits !== false) {
      const { data: habits } = await sb.from("habits").select("id,week_days,per_week").eq("couple_id", couple.id).or(`scope.eq.shared,owner_id.eq.${p.user_id}`);
      const weekday = ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
      // «По дням»: сегодня не по расписанию — не напоминаем
      const scheduled = (habits ?? []).filter((h) => !(h.week_days?.length) || h.week_days.includes(weekday));
      const ids = scheduled.map((h) => h.id);
      if (ids.length) {
        const weekFrom = addDays(date, -(weekday - 1));
        const { data: marks } = await sb.from("habit_checkins").select("habit_id,day").in("habit_id", ids).eq("user_id", p.user_id).gte("day", weekFrom).lte("day", date);
        const doneToday = new Set((marks ?? []).filter((m) => m.day === date).map((m) => m.habit_id));
        const weekCount = (id: string) => (marks ?? []).filter((m) => m.habit_id === id).length;
        // «N в неделю»: норма уже выполнена — не напоминаем
        const left = scheduled.filter((h) => !doneToday.has(h.id) && !(h.per_week && weekCount(h.id) >= h.per_week)).length;
        if (left > 0) await push(p.user_id, { title: "Привычки", body: left === 1 ? "Осталась одна привычка на сегодня" : `Осталось привычек на сегодня: ${left}`, url: "/dashboard", tag: "habits" });
      }
    }

    if (hour === (p.morning_hour ?? MORNING_HOUR)) {
      if (p.dates) {
        const label = keyDateToday(couple.start_date, date);
        if (label) await push(p.user_id, { title: "Особенный день 🎉", body: `Сегодня ${label}!`, url: "/dashboard", tag: "dates" });
      }
      if (p.events) {
        const { data: events } = await sb.from("calendar_events").select("title,start_day,repeat").eq("couple_id", couple.id).or(`start_day.eq.${date},repeat.neq.none`);
        const today = (events ?? []).filter((e) => startsOn(e.start_day, e.repeat, date));
        if (today.length) await push(p.user_id, { title: "Сегодня в календаре", body: today.map((e) => e.title).join(", "), url: `/calendar?date=${date}`, tag: "events" });
      }
    }
  }
}

async function partnerOf(coupleId: string, userId: string) {
  const { data } = await sb.from("couple_members").select("user_id").eq("couple_id", coupleId).neq("user_id", userId).maybeSingle();
  return data?.user_id as string | undefined;
}
/** Имя человека для получателя: сначала то, как получатель сам называет партнёра, иначе настоящее имя. */
const nameOf = async (id: string, forUser?: string) => {
  if (forUser) {
    const alias = (await sb.from("partner_aliases").select("alias").eq("user_id", forUser).eq("partner_id", id).maybeSingle()).data?.alias;
    if (alias) return alias;
  }
  return (await sb.from("profiles").select("display_name").eq("id", id).maybeSingle()).data?.display_name ?? "Партнёр";
};

/** Форматирование сумм в валюте пары (суммы в копилке общие, валюта одна на пару). */
const moneyFor = async (coupleId: string) => {
  const code = (await sb.from("couples").select("currency").eq("id", coupleId).maybeSingle()).data?.currency as string | undefined;
  const format = new Intl.NumberFormat("ru-RU", { style: "currency", currency: code ?? "RUB", currencyDisplay: "narrowSymbol", maximumFractionDigits: 2 });
  return (n: number) => format.format(n);
};

/** Участники пары. */
async function membersOf(coupleId: string): Promise<string[]> {
  const { data } = await sb.from("couple_members").select("user_id").eq("couple_id", coupleId);
  return (data ?? []).map((m) => m.user_id as string);
}

/** Уведомление о копилке, если человек не отключил его в настройках (до миграции 041 колонки нет: тогда включено). */
async function pushSavings(userId: string, title: string, text: string) {
  const prefs = (await sb.from("notification_prefs").select("*").eq("user_id", userId).maybeSingle()).data;
  if (prefs?.savings === false) return;
  await push(userId, { title, body: text, url: "/dashboard", tag: "savings" });
}

/** Партнёр что-то сделал в общем разделе (разговоры, дела, благодарности, желания, альбом, календарь, открытки): сообщаем второму человеку. */
async function pushPartnerEvent(change: Change): Promise<boolean> {
  const route = routeOf(change);
  if (!route) return false;
  const to = route.to ?? await partnerOf(route.coupleId, route.actor);
  if (!to || to === route.actor) return true;
  const msg = messageOf(change, await nameOf(route.actor, to));
  if (!msg) return true;
  // Выключенная функция пары не должна давать уведомлений
  if (msg.feature) {
    const features = (await sb.from("couples").select("features").eq("id", route.coupleId).maybeSingle()).data?.features as Record<string, boolean> | null;
    if (features?.[msg.feature] === false) return true;
  }
  // select("*"): работает и до миграции 052 (колонок ещё нет: тогда уведомление включено)
  const prefs = (await sb.from("notification_prefs").select("*").eq("user_id", to).maybeSingle()).data;
  if (prefs?.[msg.pref] === false) return true;
  if (msg.throttleMinutes) {
    const since = new Date(Date.now() - msg.throttleMinutes * 60_000).toISOString();
    const recent = await sb.from("notifications").select("id").eq("user_id", to).eq("tag", msg.tag).gt("created_at", since).limit(1);
    if ((recent.data ?? []).length > 0) return true;
  }
  await push(to, { title: msg.title, body: msg.body, url: msg.url, tag: msg.tag });
  return true;
}

async function runWebhook(body: { type: string; table: string; record: Record<string, string>; old_record?: Record<string, string> }) {
  if (await pushPartnerEvent(body)) return;
  const r = body.record;
  if (body.table === "savings_contributions") {
    if (body.type !== "INSERT") return;
    const { data: goal } = await sb.from("savings_goals").select("id,title,scope,owner_id,couple_id,price").eq("id", r.goal_id).maybeSingle();
    if (!goal) return;
    const money = await moneyFor(goal.couple_id);
    const amount = Number(r.amount), price = Number(goal.price);
    const saved = ((await sb.from("savings_contributions").select("amount").eq("goal_id", goal.id)).data ?? []).reduce((sum, x) => sum + Number(x.amount), 0);
    if (price > 0 && saved >= price && saved - amount < price) {
      // Цель достигнута: радуем всех, у кого она есть (общая: обоих, личная: владельца)
      const people = goal.scope === "shared" ? await membersOf(goal.couple_id) : [goal.owner_id as string];
      for (const id of people) await pushSavings(id, "Копилка: цель достигнута", `«${goal.title}»: накоплено ${money(saved)} из ${money(price)}. Поздравляем! 🎉`);
      return;
    }
    if (goal.scope !== "shared") return; // личные взносы партнёру не показываем
    const partner = await partnerOf(goal.couple_id, r.user_id);
    if (partner) await pushSavings(partner, "Копилка", `${await nameOf(r.user_id, partner)} добавил(а) ${money(amount)} в «${goal.title}»`);
    return;
  }
  if (body.table === "savings_goals") {
    if (body.type !== "UPDATE" || !body.old_record) return;
    const money = await moneyFor(r.couple_id);
    const was = Number(body.old_record.price), now = Number(r.price);
    const people = r.scope === "shared" ? await membersOf(r.couple_id) : [r.owner_id];
    if (now !== was) {
      // Сообщаем только об изменениях, найденных проверкой ссылки; ручную правку человек делает сам
      if (r.price_checked_at === body.old_record.price_checked_at) return;
      for (const id of people) await pushSavings(id, "Копилка: цена изменилась", `«${r.title}»: ${money(was)} → ${money(now)} (${now > was ? "стало дороже" : "стало дешевле"})`);
    } else if (r.pending_price && r.pending_price !== body.old_record.pending_price) {
      for (const id of people) await pushSavings(id, "Копилка: проверьте цену", `«${r.title}»: на сайте теперь ${money(Number(r.pending_price))} (было ${money(now)}). Подтвердите изменение в приложении.`);
    }
    return;
  }
  if (body.table === "mood_entries") {
    if (body.type === "UPDATE" && body.old_record?.mood === r.mood) return; // изменили только комментарий
    const partner = await partnerOf(r.couple_id, r.user_id);
    if (!partner) return;
    const { data: prefs } = await sb.from("notification_prefs").select("partner_mood").eq("user_id", partner).maybeSingle();
    if (prefs?.partner_mood === false) return;
    await push(partner, { title: `${await nameOf(r.user_id, partner)}: настроение`, body: `${MOODS[r.mood] ?? r.mood}${r.note ? ` — ${r.note}` : ""}`, url: "/dashboard", tag: "mood" });
  }
  if (body.table === "support_tickets") {
    // Администратор ответил на обращение: сообщаем автору
    if (!r.user_id || !r.admin_reply) return;
    const text = r.admin_reply.length > 140 ? `${r.admin_reply.slice(0, 137)}…` : r.admin_reply;
    await push(r.user_id, { title: "Ответ от поддержки", body: text, url: "/support", tag: "support" });
    return;
  }
  if (body.table === "habit_checkins") {
    const { data: habit } = await sb.from("habits").select("title,couple_id").eq("id", r.habit_id).maybeSingle();
    if (!habit) return;
    const partner = await partnerOf(habit.couple_id, r.user_id);
    if (!partner) return;
    const { data: prefs } = await sb.from("notification_prefs").select("partner_habits").eq("user_id", partner).maybeSingle();
    if (!prefs?.partner_habits) return; // по умолчанию выключено
    await push(partner, { title: "Привычки", body: `${await nameOf(r.user_id, partner)} выполнил(а): ${habit.title}`, url: "/dashboard", tag: "partner-habit" });
  }
}

/** Сравнение секрета за постоянное время: по времени ответа нельзя угадать секрет по символам. */
function secretMatches(received: string | null): boolean {
  const expected = Deno.env.get("WEBHOOK_SECRET");
  if (!expected || received === null) return false;
  const a = new TextEncoder().encode(received), b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (!secretMatches(req.headers.get("x-webhook-secret"))) return new Response("forbidden", { status: 403 });
  try {
    const body = await req.json();
    if (body.type === "calendar_reminders") await runCalendarReminders();
    else if (body.type === "cron") await runCron();
    else await runWebhook(body);
    return new Response("ok");
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
