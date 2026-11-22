import { describe, expect, it } from "vitest";
import { extractProduct } from "@/utils/price-parse";

const URL = "https://shop.example/item/1";
const ld = (json: unknown) => `<html><head><script type="application/ld+json">${JSON.stringify(json)}</script></head></html>`;

describe("цена из JSON-LD", () => {
  it("простое предложение", () => {
    const p = extractProduct(ld({ "@type": "Product", name: "Кофемашина", image: "https://cdn.example/a.jpg", offers: { "@type": "Offer", price: "11500", priceCurrency: "RUB" } }), URL);
    expect(p).toMatchObject({ title: "Кофемашина", image: "https://cdn.example/a.jpg", price: 11500, currency: "RUB", source: "json-ld" });
  });
  it("число, а не строка, и копейки", () => {
    expect(extractProduct(ld({ "@type": "Product", offers: { price: 11499.9, priceCurrency: "RUB" } }), URL).price).toBe(11499.9);
  });
  it("цена с пробелами и запятой", () => {
    expect(extractProduct(ld({ "@type": "Product", offers: { price: "11 500,50", priceCurrency: "RUB" } }), URL).price).toBe(11500.5);
  });
  it("AggregateOffer берёт минимальную цену", () => {
    expect(extractProduct(ld({ "@type": "Product", offers: { "@type": "AggregateOffer", lowPrice: "9990", highPrice: "12990", priceCurrency: "RUB" } }), URL).price).toBe(9990);
  });
  it("массив предложений и цена в priceSpecification", () => {
    expect(extractProduct(ld({ "@type": "Product", offers: [{ priceSpecification: { price: "700", priceCurrency: "RUB" } }] }), URL).price).toBe(700);
  });
  it("товар внутри @graph и @type массивом", () => {
    const p = extractProduct(ld({ "@graph": [{ "@type": "WebSite", name: "Магазин" }, { "@type": ["Product", "Thing"], name: "Чайник", offers: { price: 3200 } }] }), URL);
    expect(p).toMatchObject({ title: "Чайник", price: 3200 });
  });
  it("image объектом и относительной ссылкой", () => {
    const p = extractProduct(ld({ "@type": "Product", image: [{ "@type": "ImageObject", url: "/img/1.jpg" }], offers: { price: 100 } }), URL);
    expect(p.image).toBe("https://shop.example/img/1.jpg");
  });
  it("варианты товара (ProductGroup)", () => {
    const p = extractProduct(ld({ "@type": "ProductGroup", name: "Кроссовки", hasVariant: [{ "@type": "Product", offers: { price: "5990", priceCurrency: "RUB" } }] }), URL);
    expect(p).toMatchObject({ title: "Кроссовки", price: 5990 });
  });
  it("битый JSON-LD пропускается, цена берётся из других источников", () => {
    const html = `<script type="application/ld+json">{ это не JSON</script><meta property="product:price:amount" content="1500">`;
    expect(extractProduct(html, URL)).toMatchObject({ price: 1500, source: "meta" });
  });
});

describe("цена из метатегов и microdata", () => {
  it("Open Graph с валютой", () => {
    const html = `<meta property="og:title" content="Наушники &quot;Pro&quot;"><meta property="og:image" content="https://cdn.example/p.png"><meta property="product:price:amount" content="7 990"><meta property="product:price:currency" content="RUB">`;
    expect(extractProduct(html, URL)).toMatchObject({ title: 'Наушники "Pro"', image: "https://cdn.example/p.png", price: 7990, currency: "RUB", source: "meta" });
  });
  it("microdata: itemprop до и после content", () => {
    expect(extractProduct(`<span itemprop="price" content="2490.00">2 490 ₽</span>`, URL).price).toBe(2490);
    expect(extractProduct(`<meta content="2490" itemprop="price"><meta itemprop="priceCurrency" content="RUB">`, URL)).toMatchObject({ price: 2490, source: "microdata" });
  });
});

describe("когда цену определить нельзя", () => {
  it("страница без цены: название берётся из заголовка", () => {
    const p = extractProduct(`<html><head><title>Магазин &amp; Ко: Лампа</title></head></html>`, URL);
    expect(p).toMatchObject({ title: "Магазин & Ко: Лампа", price: null, source: "none" });
  });
  it("не рубли: цена не используется, причина указана", () => {
    const p = extractProduct(ld({ "@type": "Product", name: "Phone", offers: { price: "499", priceCurrency: "USD" } }), URL);
    expect(p).toMatchObject({ price: null, problem: "not-rubles", currency: "USD" });
  });
  it("нулевая и мусорная цена игнорируются", () => {
    expect(extractProduct(ld({ "@type": "Product", offers: { price: "0" } }), URL).price).toBeNull();
    expect(extractProduct(ld({ "@type": "Product", offers: { price: "по запросу" } }), URL).price).toBeNull();
  });
  it("опасные ссылки на картинку отбрасываются", () => {
    expect(extractProduct(ld({ "@type": "Product", image: "javascript:alert(1)", offers: { price: 1 } }), URL).image).toBeNull();
  });
});

describe("Яндекс Маркет", () => {
  // Фрагмент данных реальной страницы товара (блок аналитики). Рядом есть цена по карте Пэй 3315 и зачёркнутая 13890.
  const fragment = `{"widgets":{"@light/ToggleWishlist":{"price":{"value":3315,"currency":"RUR"}}}} {"ecommerce":{"detail":{"products":[{"id":"5901380360","name":"Внешний жесткий диск HDD KESU 500 ГБ","brand":"KESU","categoryId":70177756,"hid":70177338,"vendorId":53263988,"price":3383,"oldPrice":13890}]}},"event":"PRODUCT_VIEW"}`;
  const page = `<html><head><meta property="og:title" content="Внешний жесткий диск KESU"><meta property="og:image" content="https://avatars.mds.yandex.net/get-mpic/1/orig"></head><body><script>${fragment}</script></body></html>`;
  it("берёт обычную цену, а не цену по карте и не зачёркнутую", () => {
    const p = extractProduct(page, "https://market.yandex.ru/card/disk/5129359355");
    expect(p).toMatchObject({ price: 3383, currency: "RUB", source: "market", title: "Внешний жесткий диск KESU" });
  });
  it("на других сайтах этот разбор не применяется", () => {
    expect(extractProduct(page, "https://other-shop.example/item").price).toBeNull();
  });
  it("если блока аналитики нет, цена не определяется", () => {
    expect(extractProduct(`<html><title>Маркет</title></html>`, "https://market.yandex.ru/card/x/1").price).toBeNull();
  });
});
