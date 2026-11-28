/**
 * Список тем и общие настройки. Сами цвета лежат в src/app/globals.css.
 * Файл можно безопасно импортировать и на сервере, и в браузере.
 */
export const THEMES = [
  { id: "hydrangea", name: "Гортензия", season: false, bg: { light: "#F4F1E7", dark: "#12152A" }, deco: "✿ ❀ ✿", blurb: "Спокойные сине-фиолетовые тона. В верхней панели поднимаются соцветия и летает бабочка." },
  { id: "rose", name: "Роза", season: false, bg: { light: "#F8ECEB", dark: "#1B1417" }, deco: "🌸 ♥ 🌸", blurb: "Нежно-розовая. В верхней панели плывут лепестки и поднимаются сердечки." },
  { id: "sunset", name: "Закат", season: false, bg: { light: "#F8EDE2", dark: "#1A1310" }, deco: "☁️ 🌅", blurb: "Тёплые персиковые тона. В верхней панели светит солнце и плывут облака." },
  { id: "ocean", name: "Океан", season: false, bg: { light: "#EAF3F4", dark: "#0B171A" }, deco: "🫧 🐠", blurb: "Бирюзовая. В верхней панели бегут волны, поднимаются пузырьки и плывёт рыбка." },
  { id: "forest", name: "Лес", season: false, bg: { light: "#EEF3EA", dark: "#0E1A12" }, deco: "🍃 🍃", blurb: "Мягкая зелень. В верхней панели летят листья." },
  { id: "graphite", name: "Графит", season: false, bg: { light: "#F1F2F4", dark: "#101114" }, deco: "✦ ◇ ✦", blurb: "Строгая чёрно-белая. В верхней панели мерцают искры и плывут ромбы." },
  // Праздничные: свои цвета и украшения (в верхней панели и, по желанию, на всём экране)
  { id: "halloween", name: "Хэллоуин", season: true, bg: { light: "#F6EBDD", dark: "#140D1C" }, deco: "🦇 🕷️ 🦇", blurb: "Тыквенный и фиолетовый. В верхней панели паутина, летучие мыши и паучок." },
  { id: "newyear", name: "Новый год", season: true, bg: { light: "#EEF4FA", dark: "#0B1626" }, deco: "🎄 ❄️ 🎅", blurb: "Ледяной синий и красный. В верхней панели мигает гирлянда, идёт снег и пролетает Дед Мороз." },
  { id: "birthday", name: "День рождения", season: true, bg: { light: "#FFF6E8", dark: "#1D1026" }, deco: "🎈 🎉 🎂", blurb: "Сливочный и малиновый. В верхней панели флажки, конфетти и воздушный шарик." },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type ModePreference = "light" | "dark" | "system";
export type ResolvedMode = "light" | "dark";

export const DEFAULT_THEME: ThemeId = "hydrangea";
export const DEFAULT_MODE: ModePreference = "system";
export const THEME_STORAGE_KEY = "together-theme";
export const MODE_STORAGE_KEY = "together-mode";

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function isModePreference(value: unknown): value is ModePreference {
  return value === "light" || value === "dark" || value === "system";
}
