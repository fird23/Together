/** Вкладки страницы желаний и их якоря в адресе: /wishlist#watch, /wishlist#savings-new и т. д. */
export type WishTab = "wishes" | "watch" | "read" | "savings";
export const WISH_TABS: WishTab[] = ["wishes", "watch", "read", "savings"];

export type WishRoute = { tab: WishTab; add: boolean };

/**
 * Разбирает якорь адреса. «#new» остаётся за вишлистом: так всегда работала кнопка быстрых действий.
 * Пустой или незнакомый якорь возвращает null: вкладку менять не нужно.
 */
export function parseWishHash(hash: string): WishRoute | null {
  const value = hash.replace(/^#/, "");
  if (value === "new") return { tab: "wishes", add: true };
  const add = value.endsWith("-new");
  const name = add ? value.slice(0, -4) : value;
  return (WISH_TABS as string[]).includes(name) ? { tab: name as WishTab, add } : null;
}

/** Якорь, который открывает форму добавления на нужной вкладке. */
export const addHash = (tab: WishTab) => (tab === "wishes" ? "#new" : `#${tab}-new`);
