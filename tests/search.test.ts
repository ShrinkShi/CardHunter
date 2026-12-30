import assert from "node:assert/strict";
import { test } from "node:test";
import { search, suggest } from "../src/lib/search/default-engine";
import { isInStock, meta } from "../src/lib/data";
import type { SearchResult } from "../src/lib/search/types";

// 依赖演示数据集具体内容的断言：接入真实数据后自动跳过，避免误报
const demoSkip = meta.demo ? false : "当前数据集不是纯演示数据集，跳过依赖演示数据的断言";

function productIds(result: SearchResult): string[] {
  return result.products.map((p) => p.product.id);
}

test("精确商品名：ChatGPT Plus 只召回 ChatGPT Plus", { skip: demoSkip }, () => {
  const result = search({ q: "ChatGPT Plus" });
  assert.equal(result.products[0]?.product.id, "chatgpt-plus");
  assert.equal(result.totalProducts, 1);
  assert.ok(result.products[0]!.offerCount >= 2, "至少应聚合 2 条报价");
  assert.ok(result.products[0]!.minPrice! > 0);
});

test("中文别名：奈飞 / 奈飞会员 命中 Netflix 且不误召回其他影音商品", { skip: demoSkip }, () => {
  for (const q of ["奈飞", "奈飞会员", "netflix"]) {
    const result = search({ q });
    assert.deepEqual(productIds(result), ["netflix"], `查询 ${q} 应只返回 Netflix`);
  }
});

test("别名扩展：gpt / office 365 / clash 能召回对应商品", { skip: demoSkip }, () => {
  const gpt = search({ q: "gpt 会员" });
  const ids = productIds(gpt);
  // 前 4 名必须是 ChatGPT 订阅；与 GPT/OpenAI 相关的 API 商品可以低权重跟随
  assert.deepEqual(ids.slice(0, 4).sort(), ["chatgpt-go", "chatgpt-plus", "chatgpt-pro", "chatgpt-team"]);
  assert.ok(gpt.totalProducts <= 8, `结果过多: ${ids.join(",")}`);

  const office = search({ q: "office 365 便宜" });
  assert.equal(office.products[0]?.product.id, "microsoft-365");

  const clash = search({ q: "clash" });
  const clashIds = productIds(clash);
  assert.ok(clashIds.includes("clash-node"));
  assert.ok(!clashIds.includes("vpn-account"), "不应把普通 VPN 账号算作 Clash 节点");
});

test("防误召回：claude pro 不包含 Cursor Pro；API 中转 只命中中转额度", { skip: demoSkip }, () => {
  const claude = search({ q: "claude pro" });
  assert.deepEqual(productIds(claude), ["claude-pro"]);

  const relay = search({ q: "API 中转" });
  assert.deepEqual(productIds(relay), ["api-relay-credit"]);
});

test("意图词：'ChatGPT 哪家便宜' 仍能召回 ChatGPT 商品，且热门款排前", { skip: demoSkip }, () => {
  const result = search({ q: "ChatGPT 哪家便宜" });
  assert.ok(result.totalProducts > 0);
  assert.ok(result.products[0]!.product.id.startsWith("chatgpt-"));
  assert.equal(result.products[0]!.product.id, "chatgpt-plus");
});

test("无结果查询返回空结果与推荐词", () => {
  const result = search({ q: "zzzz不存在的商品xyz" });
  assert.equal(result.totalProducts, 0);
  assert.equal(result.totalShops, 0);
  assert.ok(result.suggestions.length > 0);
});

test("空查询 = 浏览模式：返回全部商品/店铺，并给出热门词", { skip: demoSkip }, () => {
  const result = search({ q: "" });
  assert.equal(result.totalProducts, 51);
  assert.equal(result.totalShops, 12);
  assert.equal(result.products.length, 12, "默认每页 12 条商品");
  assert.equal(result.shops.length, 6, "默认每页 6 家卡网");
  assert.ok(result.suggestions.length > 0);
  assert.equal(result.tookMs >= 0, true);
});

test("商品聚合：报价按有货优先、价格从低到高排列，且最低价优先取有货报价", { skip: demoSkip }, () => {
  const result = search({ q: "ChatGPT Plus" });
  const hit = result.products[0]!;
  const prices = hit.offers.map((o) => o.offer.price);
  const stockFlags = hit.offers.map((o) => isInStock(o.offer.stockStatus));

  // 有货的排在缺货前面
  const firstOutOfStock = stockFlags.indexOf(false);
  if (firstOutOfStock !== -1) {
    assert.ok(stockFlags.slice(firstOutOfStock).every((flag) => !flag));
  }
  // 有货报价之间价格递增
  const inStockPrices = prices.filter((_, i) => stockFlags[i]);
  assert.deepEqual(inStockPrices, [...inStockPrices].sort((a, b) => a - b));

  // minPrice 等于有货最低价（若存在有货报价）
  const inStock = hit.offers.filter((o) => isInStock(o.offer.stockStatus));
  if (inStock.length > 0) {
    assert.equal(hit.priceBasis, "in_stock");
    assert.equal(hit.minPrice, Math.min(...inStock.map((o) => o.offer.price)));
  }
});

test("筛选：品类 / 有货 / 价格区间 / 店铺 / 交付方式", { skip: demoSkip }, () => {
  const streaming = search({ q: "", category: "streaming" });
  assert.equal(streaming.totalProducts, 6);
  assert.ok(streaming.products.every((p) => p.product.category === "streaming"));

  const inStockOnly = search({ q: "", category: "streaming", stock: "in" });
  assert.ok(inStockOnly.products.every((p) => p.inStockCount === p.offerCount));
  assert.ok(inStockOnly.products.every((p) => p.priceBasis === "in_stock"));

  const priced = search({ q: "", priceMin: 30, priceMax: 60, pageSize: 50 });
  for (const hit of priced.products) {
    assert.ok(hit.offers.every((o) => o.offer.price >= 30 && o.offer.price <= 60));
  }

  const byShop = search({ q: "", shop: "xinghe-faka", pageSize: 50 });
  assert.ok(byShop.totalProducts > 0);
  assert.ok(byShop.products.every((p) => p.matchedShopIds.every((id) => id === "xinghe-faka")));

  const byDelivery = search({ q: "", delivery: "invite", pageSize: 50 });
  assert.ok(byDelivery.totalProducts > 0);
  assert.ok(byDelivery.products.every((p) => p.offers.every((o) => o.offer.delivery === "invite")));
});

test("筛选与查询组合：shop 过滤后商品只保留该店铺报价", { skip: demoSkip }, () => {
  const result = search({ q: "ChatGPT", shop: "xinghe-faka" });
  assert.ok(result.totalProducts > 0);
  for (const hit of result.products) {
    assert.ok(hit.offers.every((o) => o.shop.id === "xinghe-faka"));
    assert.deepEqual(hit.matchedShopIds, ["xinghe-faka"]);
  }
});

test("排序：price_asc / price_desc 单调，updated 最新在前", () => {
  const asc = search({ q: "", sort: "price_asc", pageSize: 50 });
  const ascPrices = asc.products.map((p) => p.minPrice ?? Number.POSITIVE_INFINITY);
  assert.deepEqual(ascPrices, [...ascPrices].sort((a, b) => a - b));

  const desc = search({ q: "", sort: "price_desc", pageSize: 50 });
  const descPrices = desc.products.map((p) => p.minPrice ?? Number.NEGATIVE_INFINITY);
  assert.deepEqual(descPrices, [...descPrices].sort((a, b) => b - a));

  const updated = search({ q: "", sort: "updated", pageSize: 50 });
  // 数据集中可能混有 +08:00 与 Z 两种时间格式，按真实时间比较
  const times = updated.products.map((p) => Date.parse(p.updatedAt));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test("分页：page 翻页不重复、总数一致", { skip: demoSkip }, () => {
  const page1 = search({ q: "", pageSize: 10, page: 1 });
  const page2 = search({ q: "", pageSize: 10, page: 2 });
  assert.equal(page1.totalProducts, 51);
  assert.equal(page1.products.length, 10);
  assert.equal(page2.products.length, 10);
  const ids1 = new Set(productIds(page1));
  assert.ok(productIds(page2).every((id) => !ids1.has(id)));

  const shopPage1 = search({ q: "", shopPageSize: 5, shopPage: 1 });
  const shopPage2 = search({ q: "", shopPageSize: 5, shopPage: 2 });
  assert.equal(shopPage1.totalShops, 12);
  assert.equal(shopPage1.shops.length, 5);
  assert.equal(shopPage2.shops.length, 5);
  const shopIds1 = new Set(shopPage1.shops.map((s) => s.shop.id));
  assert.ok(shopPage2.shops.every((s) => !shopIds1.has(s.shop.id)));
});

test("facets：基于查询级结果统计，不受当前筛选影响", { skip: demoSkip }, () => {
  const all = search({ q: "ChatGPT", pageSize: 50 });
  const filtered = search({ q: "ChatGPT", category: "ai-subscription", pageSize: 50 });
  assert.deepEqual(filtered.facets.categories, all.facets.categories);
  assert.ok(all.facets.categories.length > 0);
  assert.ok(all.facets.shops.length > 0);
  assert.ok(all.facets.price && all.facets.price.min <= all.facets.price.max);

  const stockSum =
    all.facets.stock.inStock + all.facets.stock.lowStock + all.facets.stock.outOfStock + all.facets.stock.unknown;
  const categorySum = all.facets.categories.reduce((sum, bucket) => sum + bucket.count, 0);
  assert.equal(stockSum, categorySum, "库存分面总数应等于品类分面总数");
});

test("店铺检索：店名直接命中排第一，并带上匹配报价", { skip: demoSkip }, () => {
  const result = search({ q: "星河" });
  assert.equal(result.shops[0]?.shop.id, "xinghe-faka");
  assert.ok(result.shops[0]!.matchedOfferCount > 0);
});

test("type 过滤：product 不返回店铺，shop 不返回商品", { skip: demoSkip }, () => {
  const productsOnly = search({ q: "ChatGPT", type: "product" });
  assert.ok(productsOnly.totalProducts > 0);
  assert.equal(productsOnly.totalShops, 0);
  assert.equal(productsOnly.shops.length, 0);

  const shopsOnly = search({ q: "ChatGPT", type: "shop" });
  assert.equal(shopsOnly.totalProducts, 0);
  assert.equal(shopsOnly.products.length, 0);
  assert.ok(shopsOnly.totalShops > 0);
});

test("确定性：同一查询两次结果一致", { skip: demoSkip }, () => {
  const a = search({ q: "百度网盘", sort: "relevance" });
  const b = search({ q: "百度网盘", sort: "relevance" });
  assert.deepEqual(productIds(a), productIds(b));
  assert.deepEqual(
    a.products.map((p) => p.score),
    b.products.map((p) => p.score),
  );
});

test("价格区间非法时自动交换，负数被忽略", () => {
  const swapped = search({ q: "", priceMin: 60, priceMax: 30, pageSize: 50 });
  assert.ok(swapped.products.every((p) => p.offers.every((o) => o.offer.price >= 30 && o.offer.price <= 60)));
  assert.equal(swapped.appliedFilters.priceMin, 30);
  assert.equal(swapped.appliedFilters.priceMax, 60);

  const negative = search({ q: "", priceMin: -5 });
  assert.equal(negative.appliedFilters.priceMin, undefined);
});

test("拼音搜索：weiruan / naifei / wangpan / youxi 命中对应商品", { skip: demoSkip }, () => {
  assert.equal(search({ q: "naifei" }).products[0]?.product.id, "netflix");
  assert.equal(search({ q: "weiruan" }).products[0]?.product.id, "microsoft-365");
  assert.ok(search({ q: "wangpan" }).products.some((hit) => hit.product.id === "baidu-netdisk-svip"));
  const game = search({ q: "youxi" });
  assert.ok(game.totalProducts > 0);
  assert.ok(game.products.every((hit) => hit.product.category === "game"));
  assert.equal(search({ q: "kelaode" }).products[0]?.product.id, "claude-pro");
});

test("suggest：前缀 / 子串 / 空查询", { skip: demoSkip }, () => {
  const empty = suggest("");
  assert.ok(empty.length > 0);
  assert.ok(suggest("chatg").includes("ChatGPT Plus"));
  assert.ok(suggest("百").includes("百度网盘 SVIP"));
  assert.ok(suggest("xyzxyz").length === 0);
});
