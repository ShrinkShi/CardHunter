import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearchEngine } from "../src/lib/search/engine";
import type { SearchResult } from "../src/lib/search/types";
import { fixtureDataset } from "./fixtures/dataset";

/**
 * 基于夹具数据集（tests/fixtures/dataset.ts）的引擎行为测试：
 * 与 src/data 的实际内容无关，接入真实卡网数据后依然稳定运行。
 */
const engine = createSearchEngine(fixtureDataset);

function productIds(result: SearchResult): string[] {
  return result.products.map((hit) => hit.product.id);
}

test("精确商品名：ChatGPT Plus 只召回 ChatGPT Plus", () => {
  const result = engine.search({ q: "ChatGPT Plus" });
  assert.deepEqual(productIds(result), ["chatgpt-plus"]);
  assert.equal(result.counts.products, 1);
});

test("有货最低价：缺货的 100 元不参与最低价，取有货最低 120 元", () => {
  const hit = engine.search({ q: "ChatGPT Plus" }).products[0]!;
  assert.equal(hit.minPrice, 120);
  assert.equal(hit.maxPrice, 130);
  assert.equal(hit.priceBasis, "in_stock");
  assert.equal(hit.offerCount, 3);
  assert.equal(hit.shopCount, 2);
  assert.equal(hit.inStockCount, 2);
  // 报价排序：有货优先，价格升序（120 → 130 → 缺货 100）
  assert.deepEqual(
    hit.offers.map((item) => item.offer.price),
    [120, 130, 100],
  );
});

test("仅看有货：过滤掉缺货报价后最低价与报价数同步变化", () => {
  const hit = engine.search({ q: "ChatGPT Plus", stock: "in" }).products[0]!;
  assert.equal(hit.offerCount, 2);
  assert.equal(hit.inStockCount, 2);
  assert.equal(hit.minPrice, 120);
  assert.ok(hit.offers.every((item) => item.offer.stockStatus !== "out_of_stock"));
});

test("中文别名与意图词：奈飞会员 / 奈飞 哪家便宜 命中 Netflix", () => {
  for (const q of ["奈飞", "奈飞会员", "netflix", "奈飞 哪家便宜"]) {
    const result = engine.search({ q });
    assert.equal(result.products[0]?.product.id, "netflix", `查询 ${q}`);
  }
});

test("防误召回：claude pro 不包含 Cursor Pro；cursor 只命中 Cursor", () => {
  assert.deepEqual(productIds(engine.search({ q: "claude pro" })), ["claude-pro"]);
  assert.deepEqual(productIds(engine.search({ q: "cursor" })), ["cursor-pro"]);
});

test("gpt 会员：只召回 ChatGPT 订阅，不召回只有“会员”的其他商品", () => {
  const ids = productIds(engine.search({ q: "gpt 会员" }));
  assert.deepEqual([...ids].sort(), ["chatgpt-plus", "chatgpt-pro"]);
});

test("无有货报价时退回全部最低价并标记 any", () => {
  const result = engine.search({ q: "", shop: "shop-c" });
  const netflix = result.products.find((hit) => hit.product.id === "netflix");
  assert.ok(netflix);
  assert.equal(netflix!.minPrice, 30, "有货报价 30 应优先于缺货 25");
  assert.equal(netflix!.priceBasis, "in_stock");

  const onlyOutOfStock = createSearchEngine({
    ...fixtureDataset,
    offers: fixtureDataset.offers.filter((o) => o.id === "o10"),
  }).search({ q: "Netflix" });
  assert.equal(onlyOutOfStock.products[0]?.minPrice, 25);
  assert.equal(onlyOutOfStock.products[0]?.priceBasis, "any");
});

test("筛选：品类 / 价格 / 店铺 / 交付方式", () => {
  const cloud = engine.search({ q: "", category: "cloud" });
  assert.deepEqual([...productIds(cloud)].sort(), ["baidu-netdisk-svip", "quark-netdisk-svip"]);

  const cheap = engine.search({ q: "", priceMax: 30, stock: "in" });
  assert.ok(cheap.products.every((hit) => hit.offers.every((o) => o.offer.price <= 30)));
  assert.deepEqual(
    [...productIds(cheap)].sort(),
    ["baidu-netdisk-svip", "netflix", "quark-netdisk-svip", "spotify"],
  );

  const byShop = engine.search({ q: "", shop: "shop-c" });
  assert.deepEqual(productIds(byShop), ["netflix"]);

  const byDelivery = engine.search({ q: "", delivery: "account", pageSize: 50 });
  assert.ok(byDelivery.totalProducts > 0);
  assert.ok(byDelivery.products.every((hit) => hit.offers.every((o) => o.offer.delivery === "account")));
});

test("排序：price_asc / price_desc 单调，updated 最新在前", () => {
  const asc = engine.search({ q: "", sort: "price_asc", pageSize: 50 });
  const ascPrices = asc.products.map((hit) => hit.minPrice ?? Number.POSITIVE_INFINITY);
  assert.deepEqual(ascPrices, [...ascPrices].sort((a, b) => a - b));

  const desc = engine.search({ q: "", sort: "price_desc", pageSize: 50 });
  const descPrices = desc.products.map((hit) => hit.minPrice ?? Number.NEGATIVE_INFINITY);
  assert.deepEqual(descPrices, [...descPrices].sort((a, b) => b - a));

  const updated = engine.search({ q: "", sort: "updated", pageSize: 50 });
  const times = updated.products.map((hit) => hit.updatedAt);
  assert.deepEqual(times, [...times].sort().reverse());
});

test("分页：翻页不重复、总数一致", () => {
  const page1 = engine.search({ q: "", pageSize: 3, page: 1 });
  const page2 = engine.search({ q: "", pageSize: 3, page: 2 });
  assert.equal(page1.totalProducts, 9);
  assert.equal(page1.products.length, 3);
  assert.equal(page2.products.length, 3);
  const first = new Set(productIds(page1));
  assert.ok(productIds(page2).every((id) => !first.has(id)));

  const shopPage = engine.search({ q: "", shopPageSize: 2, shopPage: 1 });
  assert.equal(shopPage.totalShops, 3);
  assert.equal(shopPage.shops.length, 2);
});

test("facets：基于查询级结果统计，与筛选无关", () => {
  const all = engine.search({ q: "chatgpt", pageSize: 50 });
  const filtered = engine.search({ q: "chatgpt", category: "ai-subscription", pageSize: 50 });
  assert.deepEqual(filtered.facets.categories, all.facets.categories);
  // q=chatgpt 命中 o1/o2/o3/o4（ChatGPT Plus ×3 + ChatGPT Pro ×1）
  assert.equal(
    all.facets.stock.inStock + all.facets.stock.lowStock + all.facets.stock.outOfStock + all.facets.stock.unknown,
    4,
  );
  assert.deepEqual(all.facets.price, { min: 100, max: 900 });
  assert.deepEqual(all.facets.stock, { inStock: 2, lowStock: 1, outOfStock: 1, unknown: 0 });
});

test("店铺检索：店名直接命中排第一，并带上匹配报价", () => {
  const result = engine.search({ q: "星河" });
  assert.equal(result.shops[0]?.shop.id, "shop-a");
  assert.ok(result.shops[0]!.matchedOfferCount > 0);

  const beian = engine.search({ q: "北岸" });
  assert.equal(beian.shops[0]?.shop.id, "shop-c");
});

test("type 过滤：product 不返回店铺，shop 不返回商品", () => {
  const productsOnly = engine.search({ q: "ChatGPT", type: "product" });
  assert.ok(productsOnly.totalProducts > 0);
  assert.equal(productsOnly.totalShops, 0);
  assert.equal(productsOnly.shops.length, 0);
  assert.ok(productsOnly.counts.shops > 0, "counts 不受 type 影响");

  const shopsOnly = engine.search({ q: "ChatGPT", type: "shop" });
  assert.equal(shopsOnly.totalProducts, 0);
  assert.equal(shopsOnly.products.length, 0);
  assert.ok(shopsOnly.totalShops > 0);
});

test("浏览模式：空查询返回全部商品与店铺", () => {
  const result = engine.search({ q: "" });
  assert.equal(result.totalProducts, 9);
  assert.equal(result.totalShops, 3);
  assert.equal(result.products.length, 9);
  assert.equal(result.shops.length, 3);
  assert.deepEqual(result.suggestions, fixtureDataset.aliases.hotKeywords);
});

test("无结果：返回空结果与推荐词", () => {
  const result = engine.search({ q: "zzzz不存在的商品" });
  assert.equal(result.totalProducts, 0);
  assert.equal(result.totalShops, 0);
  assert.deepEqual(result.suggestions, fixtureDataset.aliases.hotKeywords.slice(0, 6));
});

test("价格区间非法时交换，负数忽略", () => {
  const swapped = engine.search({ q: "", priceMin: 60, priceMax: 30, pageSize: 50 });
  assert.equal(swapped.appliedFilters.priceMin, 30);
  assert.equal(swapped.appliedFilters.priceMax, 60);
  assert.ok(swapped.products.every((hit) => hit.offers.every((o) => o.offer.price >= 30 && o.offer.price <= 60)));

  const negative = engine.search({ q: "", priceMin: -5 });
  assert.equal(negative.appliedFilters.priceMin, undefined);
});

test("确定性：同一查询两次结果一致", () => {
  const a = engine.search({ q: "百度网盘", sort: "relevance" });
  const b = engine.search({ q: "百度网盘", sort: "relevance" });
  assert.deepEqual(productIds(a), productIds(b));
  assert.deepEqual(
    a.products.map((hit) => hit.score),
    b.products.map((hit) => hit.score),
  );
});

test("suggest：前缀 / 子串 / 空查询", () => {
  assert.deepEqual(engine.suggest(""), fixtureDataset.aliases.hotKeywords.slice(0, 8));
  assert.ok(engine.suggest("chat").includes("ChatGPT Plus"));
  assert.ok(engine.suggest("奈").includes("Netflix 会员"));
  assert.equal(engine.suggest("xyzxyz").length, 0);
});

test("多个引擎实例互不影响（同一数据集可重复构建）", () => {
  const other = createSearchEngine(fixtureDataset);
  assert.equal(other.search({ q: "ChatGPT Plus" }).products[0]?.product.id, "chatgpt-plus");
  assert.notEqual(other, engine);
});
