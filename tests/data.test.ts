import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aliases,
  categories,
  dataset,
  getDatasetStats,
  meta,
  offers,
  products,
  shops,
  summarizePrices,
} from "../src/lib/data";
import { parseSearchState, toSearchRequest, buildSearchHref, DEFAULT_SEARCH_STATE } from "../src/lib/search/params";

test("ID 唯一性", () => {
  for (const [name, list] of [
    ["categories", categories],
    ["shops", shops],
    ["products", products],
    ["offers", offers],
  ] as const) {
    const ids = list.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length, `${name} 存在重复 ID`);
  }
});

test("引用完整性：报价 → 商品 / 店铺，商品 → 品类，店铺 → 品类", () => {
  const productIds = new Set(products.map((p) => p.id));
  const shopIds = new Set(shops.map((s) => s.id));
  const categoryIds = new Set(categories.map((c) => c.id));

  for (const offer of offers) {
    assert.ok(productIds.has(offer.productId), `报价 ${offer.id} 引用了不存在的商品 ${offer.productId}`);
    assert.ok(shopIds.has(offer.shopId), `报价 ${offer.id} 引用了不存在的店铺 ${offer.shopId}`);
  }
  for (const product of products) {
    assert.ok(categoryIds.has(product.category), `商品 ${product.id} 引用了不存在的品类 ${product.category}`);
    assert.ok(product.aliases.length > 0, `商品 ${product.id} 缺少搜索别名`);
  }
  for (const shop of shops) {
    assert.ok(shop.categories.length > 0, `店铺 ${shop.id} 缺少品类`);
    for (const categoryId of shop.categories) {
      assert.ok(categoryIds.has(categoryId), `店铺 ${shop.id} 引用了不存在的品类 ${categoryId}`);
    }
  }
});

test("每个商品都有报价，每家店铺都有报价", () => {
  const productWithOffers = new Set(offers.map((o) => o.productId));
  const shopWithOffers = new Set(offers.map((o) => o.shopId));
  for (const product of products) assert.ok(productWithOffers.has(product.id), `商品 ${product.id} 没有报价`);
  for (const shop of shops) assert.ok(shopWithOffers.has(shop.id), `店铺 ${shop.id} 没有报价`);
});

test("报价字段合法：价格、库存状态、时间", () => {
  for (const offer of offers) {
    assert.ok(Number.isFinite(offer.price) && offer.price > 0, `报价 ${offer.id} 价格非法`);
    if (offer.originalPrice !== undefined) {
      assert.ok(offer.originalPrice >= offer.price, `报价 ${offer.id} 划线价低于现价`);
    }
    // stock 为 null 表示商家未公开具体数量；有状态时数量必须与状态一致
    if (offer.stockStatus === "in_stock" || offer.stockStatus === "low_stock") {
      assert.ok(offer.stock === null || offer.stock > 0, `报价 ${offer.id} 标记有货但库存为 0`);
    }
    if (offer.stockStatus === "out_of_stock") assert.ok(offer.stock === 0 || offer.stock === null);
    if (offer.stockStatus === "unknown") assert.equal(offer.stock, null);
    assert.ok(!Number.isNaN(Date.parse(offer.updatedAt)), `报价 ${offer.id} updatedAt 非法`);
    assert.ok(!Number.isNaN(Date.parse(offer.firstSeenAt ?? offer.updatedAt)));
  }
});

test("演示数据边界：演示记录必须使用 .example 域名，meta.demo 与店铺标记一致", () => {
  // meta.demo 仅在全部店铺都是演示店铺时为 true
  assert.equal(meta.demo, shops.every((shop) => Boolean(shop.isDemo)));
  for (const shop of shops) {
    if (!shop.isDemo) continue;
    assert.ok(shop.domain.endsWith(".example"), `演示店铺 ${shop.id} 应使用 .example 域名`);
    assert.ok(shop.url.endsWith(".example") || shop.url.includes(".example/"));
  }
  for (const offer of offers) {
    if (!offer.isDemo) continue;
    assert.ok(offer.url.includes(".example/"), `演示报价 ${offer.id} 的链接应指向 .example 域名`);
  }
});

test("别名与热门词配置可用", () => {
  assert.ok(aliases.groups.length > 0);
  assert.ok(aliases.hotKeywords.length >= 6);
  assert.ok(aliases.intentTerms.includes("会员"));
  for (const group of aliases.groups) {
    assert.ok(group.terms.length >= 2, `别名组 ${group.canonical} 至少需要 2 个词`);
  }
});

test("别名配置包含常用拼音词（weiruan / naifei / wangpan / youxi）", () => {
  const terms = (canonical: string) => aliases.groups.find((group) => group.canonical === canonical)?.terms ?? [];
  assert.ok(terms("microsoft").includes("weiruan"));
  assert.ok(terms("netflix").includes("naifei"));
  assert.ok(terms("netdisk").includes("wangpan"));
  assert.ok(terms("game").includes("youxi"));
  assert.ok(terms("member").includes("huiyuan"));
  assert.ok(terms("recharge").includes("daichong"));
});

test("summarizePrices：有货最低价优先，缺货只作为兜底", () => {
  const base = offers[0]!;
  const summary = summarizePrices([
    { ...base, id: "a", price: 100, stockStatus: "in_stock", stock: 3 },
    { ...base, id: "b", price: 80, stockStatus: "out_of_stock", stock: 0 },
    { ...base, id: "c", price: 120, stockStatus: "low_stock", stock: 2 },
  ]);
  assert.equal(summary.inStockMin, 100);
  assert.equal(summary.inStockMax, 120);
  assert.equal(summary.anyMin, 80);
  assert.equal(summary.displayMin, 100);
  assert.equal(summary.priceBasis, "in_stock");
  assert.equal(summary.inStockCount, 2);
  assert.equal(summary.shopCount, 1);

  const noStock = summarizePrices([{ ...base, id: "d", price: 50, stockStatus: "out_of_stock", stock: 0 }]);
  assert.equal(noStock.displayMin, 50);
  assert.equal(noStock.priceBasis, "any");
  assert.equal(summarizePrices([]).priceBasis, "none");
});

test("数据集统计与明细一致", () => {
  const stats = getDatasetStats();
  assert.equal(stats.shopCount, shops.length);
  assert.equal(stats.productCount, products.length);
  assert.equal(stats.offerCount, offers.length);
  assert.equal(stats.categoryCount, categories.length);
  assert.equal(stats.isDemo, Boolean(meta.demo));
  const categoryOfferSum = stats.categories.reduce((sum, c) => sum + c.offerCount, 0);
  assert.equal(categoryOfferSum, offers.length);
  assert.ok(stats.lastUpdatedAt.length > 0);
  assert.ok(stats.inStockOfferCount > 0 && stats.inStockOfferCount <= offers.length);
  assert.equal(dataset.offers.length, offers.length);
});

test("URL 状态解析：非法值回退默认值，合法值保留", () => {
  const parsed = parseSearchState(
    new URLSearchParams({
      q: "  ChatGPT Plus  ",
      type: "shop",
      category: "ai-subscription",
      shop: "xinghe-faka",
      stock: "in",
      delivery: "cdkey",
      priceMin: "10",
      priceMax: "99.5",
      sort: "price_asc",
      page: "2",
      shopPage: "3",
    }),
  );
  assert.equal(parsed.q, "ChatGPT Plus");
  assert.equal(parsed.type, "shop");
  assert.equal(parsed.stock, "in");
  assert.equal(parsed.delivery, "cdkey");
  assert.equal(parsed.priceMin, "10");
  assert.equal(parsed.priceMax, "99.5");
  assert.equal(parsed.sort, "price_asc");
  assert.equal(parsed.page, 2);
  assert.equal(parsed.shopPage, 3);

  const fallback = parseSearchState(
    new URLSearchParams({ type: "evil", sort: "drop", stock: "x", delivery: "hack", priceMin: "abc", page: "-1" }),
  );
  assert.equal(fallback.type, "all");
  assert.equal(fallback.sort, "relevance");
  assert.equal(fallback.stock, "");
  assert.equal(fallback.delivery, "");
  assert.equal(fallback.priceMin, "");
  assert.equal(fallback.page, 1);
});

test("URL 构建：省略默认值，可往返解析", () => {
  assert.equal(buildSearchHref(DEFAULT_SEARCH_STATE), "/search");

  const state = { ...DEFAULT_SEARCH_STATE, q: "奈飞", type: "product" as const, stock: "in" as const, sort: "price_asc" as const };
  const href = buildSearchHref(state);
  assert.equal(href, "/search?q=%E5%A5%88%E9%A3%9E&type=product&stock=in&sort=price_asc");
  const roundTrip = parseSearchState(new URLSearchParams(href.split("?")[1]));
  assert.deepEqual(roundTrip, state);
});

test("toSearchRequest：字符串价格转数字，空值转 undefined", () => {
  const request = toSearchRequest({ ...DEFAULT_SEARCH_STATE, q: "x", priceMin: "10", priceMax: "", delivery: "cdkey" });
  assert.equal(request.priceMin, 10);
  assert.equal(request.priceMax, undefined);
  assert.equal(request.delivery, "cdkey");
  assert.equal(request.category, undefined);
});
