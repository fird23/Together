/**
 * Разбор страницы товара: название, фото и цена в рублях.
 * Файл без зависимостей: тот же код вставляется в серверную функцию price-check командой npm run sync:price.
 * Читаем только то, что магазины сами публикуют для поисковиков: разметку JSON-LD (schema.org Product/Offer),
 * метатеги Open Graph и microdata. Если ничего из этого нет, цену определить нельзя, и приложение просит ввести её вручную.
 */

export type ProductInfo = {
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

export function extractProduct(html: string, baseUrl: string): ProductInfo {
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
