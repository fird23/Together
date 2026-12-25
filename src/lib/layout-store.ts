/**
 * Порядок, свёрнутость и скрытость блоков на главной. Хранится на этом устройстве (как тема), поэтому на телефоне
 * и на компьютере можно настроить по-разному. Верхние блоки («Мы вместе уже», календарь, настроение) теперь такие же,
 * как остальные: их можно сворачивать, переставлять и скрывать.
 */
const KEY = "together-dashboard-layout";

/** Верхние блоки. У тех, кто настраивал главную раньше, они появляются вверху, а не внизу. */
export const CORE_IDS = ["hero", "calendar", "mood"] as const;
export const BLOCK_IDS = [...CORE_IDS, "habits", "activity", "todos", "wishlist", "talk", "album", "gratitude", "savings", "memories", "weekly"] as const;
export type BlockId = (typeof BLOCK_IDS)[number];
export type Layout = { order: BlockId[]; collapsed: BlockId[]; hidden: BlockId[] };

const DEFAULT: Layout = { order: [...BLOCK_IDS], collapsed: [], hidden: [] };
const listeners = new Set<() => void>();
let cache: Layout | null = null;

const isBlock = (x: unknown): x is BlockId => typeof x === "string" && (BLOCK_IDS as readonly string[]).includes(x);
const isCore = (x: BlockId) => (CORE_IDS as readonly string[]).includes(x);

export function sanitize(raw: unknown): Layout {
  const r = (raw ?? {}) as { order?: unknown; collapsed?: unknown; hidden?: unknown };
  const order = Array.isArray(r.order) ? [...new Set(r.order.filter(isBlock))] : [];
  const missing = BLOCK_IDS.filter((id) => !order.includes(id));
  // Верхние блоки встают в начало, остальные новые блоки (например, копилка) появляются внизу
  const next = [...missing.filter(isCore), ...order, ...missing.filter((id) => !isCore(id))];
  const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(isBlock))] : []);
  return { order: next, collapsed: list(r.collapsed), hidden: list(r.hidden) };
}

function read(): Layout {
  try {
    const text = window.localStorage.getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : DEFAULT;
  } catch { return DEFAULT; }
}

export function getLayout(): Layout {
  if (typeof window === "undefined") return DEFAULT;
  if (!cache) cache = read();
  return cache;
}
export const getServerLayout = () => DEFAULT;

function commit(next: Layout) {
  cache = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* без хранилища порядок живёт до перезагрузки */ }
  listeners.forEach((l) => l());
}

export function subscribeLayout(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

/** Перемещает блок `id` на место блока `target`. */
export function reorderBlock(id: BlockId, target: BlockId) {
  const { order, ...rest } = getLayout();
  const from = order.indexOf(id), to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  const next = [...order];
  next.splice(from, 1);
  next.splice(to, 0, id);
  commit({ ...rest, order: next });
}

/** Сдвигает блок на шаг вверх (-1) или вниз (+1) среди видимых блоков. */
export function moveBlock(id: BlockId, dir: -1 | 1, visible: BlockId[]) {
  const i = visible.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= visible.length) return;
  reorderBlock(id, visible[j]);
}

const toggle = (list: BlockId[], id: BlockId) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function toggleCollapsed(id: BlockId) {
  const layout = getLayout();
  commit({ ...layout, collapsed: toggle(layout.collapsed, id) });
}

/** Скрывает блок на этом устройстве или возвращает его. Вернуть можно в режиме «Настроить блоки». */
export function toggleHidden(id: BlockId) {
  const layout = getLayout();
  commit({ ...layout, hidden: toggle(layout.hidden, id) });
}

export function resetLayout() { commit({ ...DEFAULT, order: [...BLOCK_IDS] }); }
