/**
 * Порядок и размер плиток в «Итогах недели». Хранится на этом устройстве (как порядок блоков на главной).
 */
const KEY = "together-weekly-layout";

export const TILE_IDS = ["habits", "todos", "gratitude", "moods"] as const;
export type TileId = (typeof TILE_IDS)[number];
export const SIZES = ["compact", "normal"] as const;
export type TileSize = (typeof SIZES)[number];
export type WeeklyLayout = { order: TileId[]; sizes: Record<TileId, TileSize> };

/** Как было до настройки: плитки в ряд на компьютере, друг под другом на телефоне. */
const DEFAULT: WeeklyLayout = { order: [...TILE_IDS], sizes: { habits: "normal", todos: "normal", gratitude: "normal", moods: "normal" } };
const listeners = new Set<() => void>();
let cache: WeeklyLayout | null = null;

const isTile = (x: unknown): x is TileId => typeof x === "string" && (TILE_IDS as readonly string[]).includes(x);
const isSize = (x: unknown): x is TileSize => typeof x === "string" && (SIZES as readonly string[]).includes(x);
/** Прежний размер «wide» убран: он ничего не менял на телефоне. Сохранённый выбор становится обычным размером. */
const normalizeSize = (x: unknown): TileSize | null => (isSize(x) ? x : x === "wide" ? "normal" : null);

function sanitize(raw: unknown): WeeklyLayout {
  const r = (raw ?? {}) as { order?: unknown; sizes?: unknown };
  const unique = [...new Set(Array.isArray(r.order) ? r.order.filter(isTile) : [])];
  for (const id of TILE_IDS) if (!unique.includes(id)) unique.push(id); // новые плитки появляются внизу
  const given = (r.sizes ?? {}) as Record<string, unknown>;
  const sizes = Object.fromEntries(TILE_IDS.map((id) => [id, normalizeSize(given[id]) ?? DEFAULT.sizes[id]])) as Record<TileId, TileSize>;
  return { order: unique, sizes };
}

function read(): WeeklyLayout {
  try {
    const text = window.localStorage.getItem(KEY);
    return text ? sanitize(JSON.parse(text)) : DEFAULT;
  } catch { return DEFAULT; }
}

export function getWeeklyLayout(): WeeklyLayout {
  if (typeof window === "undefined") return DEFAULT;
  if (!cache) cache = read();
  return cache;
}
export const getServerWeeklyLayout = () => DEFAULT;

function commit(next: WeeklyLayout) {
  cache = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* без хранилища настройка живёт до перезагрузки */ }
  listeners.forEach((l) => l());
}

export function subscribeWeeklyLayout(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; listener(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

/**
 * Новый порядок после перетаскивания: плитка `id` встаёт на место плитки `overId` среди видимых.
 * Скрытые плитки (выключенные функции) остаются на своих местах.
 */
export function reorderTiles(order: TileId[], visible: TileId[], id: TileId, overId: TileId): TileId[] {
  const from = visible.indexOf(id), to = visible.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return order;
  const moved = [...visible];
  moved.splice(from, 1);
  moved.splice(to, 0, id);
  let k = 0;
  return order.map((slot) => (visible.includes(slot) ? moved[k++] : slot));
}

/** Применяет перетаскивание плитки к сохранённой раскладке. */
export function dropTile(id: TileId, overId: TileId, visible: TileId[]) {
  const { order, sizes } = getWeeklyLayout();
  const next = reorderTiles(order, visible, id, overId);
  if (next !== order) commit({ order: next, sizes });
}

export function setTileSize(id: TileId, size: TileSize) {
  const { order, sizes } = getWeeklyLayout();
  if (sizes[id] === size) return;
  commit({ order, sizes: { ...sizes, [id]: size } });
}

export function resetWeeklyLayout() { commit(DEFAULT); }

export function isWeeklyDefault(layout: WeeklyLayout): boolean {
  return layout.order.every((id, i) => id === DEFAULT.order[i]) && TILE_IDS.every((id) => layout.sizes[id] === DEFAULT.sizes[id]);
}
