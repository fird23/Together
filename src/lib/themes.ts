/**
 * Список тем и общие настройки. Сами цвета лежат в src/app/globals.css.
 * Файл можно безопасно импортировать и на сервере, и в браузере.
 */
export const THEMES = [
  {
    "id": "hydrangea",
    "name": "Гортензия",
    "bg": {
      "light": "#F4F1E7",
      "dark": "#12152A"
    }
  },
  {
    "id": "rose",
    "name": "Роза",
    "bg": {
      "light": "#F8ECEB",
      "dark": "#1B1417"
    }
  },
  {
    "id": "sage",
    "name": "Шалфей",
    "bg": {
      "light": "#EEF1E7",
      "dark": "#101713"
    }
  },
  {
    "id": "sunset",
    "name": "Закат",
    "bg": {
      "light": "#F8EDE2",
      "dark": "#1A1310"
    }
  },
  {
    "id": "ocean",
    "name": "Океан",
    "bg": {
      "light": "#EAF3F4",
      "dark": "#0B171A"
    }
  },
  {
    "id": "lavender",
    "name": "Лаванда",
    "bg": {
      "light": "#F1EBF7",
      "dark": "#171321"
    }
  },
  {
    "id": "midnight",
    "name": "Полночь",
    "bg": {
      "light": "#E9EDF5",
      "dark": "#101827"
    }
  },
  {
    "id": "coffee",
    "name": "Кофейня",
    "bg": { "light": "#F2E7D8", "dark": "#211914" }
  },
  {
    "id": "aurora",
    "name": "Северное сияние",
    "bg": { "light": "#E7F2EF", "dark": "#101C27" }
  }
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
