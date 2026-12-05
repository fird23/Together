/**
 * Обёртка для констант верхнего уровня с переводимыми текстами (списки разделов, подписи и т. п.).
 * Значение собирается заново при каждом обращении, поэтому текст всегда на текущем языке,
 * а код вокруг остаётся прежним: CATEGORIES.map(...), CATEGORIES[0] и так далее.
 */
export function lazyI18n<T extends object>(build: () => T): T {
  return new Proxy({} as T, {
    get: (_, key) => {
      const value = Reflect.get(build(), key);
      return typeof value === "function" ? value.bind(build()) : value;
    },
    has: (_, key) => Reflect.has(build(), key),
    ownKeys: () => Reflect.ownKeys(build()),
    getOwnPropertyDescriptor: (_, key) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(build(), key);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
    getPrototypeOf: () => Reflect.getPrototypeOf(build()),
  });
}
