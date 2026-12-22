/**
 * Блокировка приложения кодом (4–6 цифр) на этом устройстве.
 * Код нигде не хранится открытым: в localStorage лежат соль и результат PBKDF2. Это защита от случайного просмотра
 * (телефон взяли в руки), а не замена блокировке самого телефона.
 */
export const LOCK_KEY = "together-app-lock";
export const UNLOCKED_KEY = "together-unlocked";
export const HIDDEN_KEY = "together-hidden-at";
export const FAILS_KEY = "together-lock-fails";
export const MIN_PIN = 4;
export const MAX_PIN = 6;
const ITERATIONS = 150_000;

/** Через сколько минут после ухода из приложения просить код: 0 означает «сразу». */
export const LOCK_DELAYS = [0, 1, 5, 15] as const;
export type LockDelay = (typeof LOCK_DELAYS)[number];

export type LockRecord = { salt: string; hash: string; len: number; delay: LockDelay };

export const isValidPin = (pin: string) => new RegExp(`^\\d{${MIN_PIN},${MAX_PIN}}$`).test(pin);

/** Нужно ли просить код: человек вышел из приложения `delay` минут назад или раньше. Не выходил (null) значит не нужно. */
export function shouldLock(hiddenAt: number | null, now: number, delay: LockDelay): boolean {
  if (hiddenAt === null) return false;
  return now - hiddenAt >= delay * 60_000;
}

/** Сколько секунд ждать после неверных кодов: пять ошибок это полминуты, восемь это пять минут, десять и больше это четверть часа. */
export function waitSeconds(failures: number): number {
  if (failures >= 10) return 15 * 60;
  if (failures >= 8) return 5 * 60;
  if (failures >= 5) return 30;
  return 0;
}

const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromB64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(pin: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt as BufferSource, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
  return b64(bits);
}

export function getLock(): LockRecord | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(LOCK_KEY) ?? "null") as Partial<LockRecord> | null;
    if (!raw || typeof raw.salt !== "string" || typeof raw.hash !== "string") return null;
    const len = Number(raw.len);
    const delay = (LOCK_DELAYS as readonly number[]).includes(Number(raw.delay)) ? (Number(raw.delay) as LockDelay) : 0;
    return { salt: raw.salt, hash: raw.hash, len: len >= MIN_PIN && len <= MAX_PIN ? len : MAX_PIN, delay };
  } catch { return null; }
}

/** Включает блокировку (или меняет код). Бросает ошибку, если код не подходит или хранилище недоступно. */
export async function setLock(pin: string, delay: LockDelay): Promise<void> {
  if (!isValidPin(pin)) throw new Error("PIN must be 4–6 digits");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const record: LockRecord = { salt: b64(salt), hash: await derive(pin, salt), len: pin.length, delay };
  window.localStorage.setItem(LOCK_KEY, JSON.stringify(record));
  window.localStorage.removeItem(FAILS_KEY);
  markUnlocked();
}

export function setLockDelay(delay: LockDelay) {
  const lock = getLock();
  if (lock) window.localStorage.setItem(LOCK_KEY, JSON.stringify({ ...lock, delay }));
}

export async function checkPin(pin: string): Promise<boolean> {
  const lock = getLock();
  if (!lock || !isValidPin(pin)) return false;
  const ok = (await derive(pin, fromB64(lock.salt))) === lock.hash;
  if (ok) window.localStorage.removeItem(FAILS_KEY);
  return ok;
}

export function removeLock() {
  window.localStorage.removeItem(LOCK_KEY);
  window.localStorage.removeItem(FAILS_KEY);
  window.sessionStorage.removeItem(UNLOCKED_KEY);
  window.sessionStorage.removeItem(HIDDEN_KEY);
}

/** Неудачные попытки и время, до которого вход закрыт. Хранятся на устройстве, чтобы перезагрузка страницы не сбрасывала паузу. */
export function readFails(): { count: number; until: number } {
  try {
    const raw = JSON.parse(window.localStorage.getItem(FAILS_KEY) ?? "null") as { count?: number; until?: number } | null;
    return { count: Number(raw?.count) || 0, until: Number(raw?.until) || 0 };
  } catch { return { count: 0, until: 0 }; }
}
export function recordFail(now = Date.now()): { count: number; until: number } {
  const count = readFails().count + 1;
  const wait = waitSeconds(count);
  const next = { count, until: wait ? now + wait * 1000 : 0 };
  window.localStorage.setItem(FAILS_KEY, JSON.stringify(next));
  return next;
}

export const markUnlocked = () => window.sessionStorage.setItem(UNLOCKED_KEY, "1");
export const isUnlocked = () => window.sessionStorage.getItem(UNLOCKED_KEY) === "1";
export const markLocked = () => window.sessionStorage.removeItem(UNLOCKED_KEY);
