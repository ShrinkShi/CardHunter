/**
 * 校验 src/data 下的数据集：ID 唯一、引用完整、字段合法、演示数据边界。
 * 用法：npm run data:validate
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = resolve(ROOT, "src/data");

type Json = Record<string, unknown>;

function load<T = Json[]>(name: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, name), "utf8")) as T;
}

const categories = load<Array<{ id: string }>>("categories.json");
const shops = load<Array<Record<string, any>>>("shops.json");
const products = load<Array<Record<string, any>>>("products.json");
const offers = load<Array<Record<string, any>>>("offers.json");
const aliases = load<Record<string, any>>("aliases.json");
const meta = load<Record<string, any>>("dataset-meta.json");

const errors: string[] = [];
const warnings: string[] = [];

const fail = (message: string) => errors.push(message);
const warn = (message: string) => warnings.push(message);

function checkUnique(name: string, list: Array<Record<string, any>>) {
  const seen = new Set<string>();
  for (const item of list) {
    if (!item.id) fail(`${name}: 存在缺少 id 的记录`);
    else if (seen.has(item.id)) fail(`${name}: 重复 id "${item.id}"`);
    seen.add(item.id);
  }
}

checkUnique("categories", categories);
checkUnique("shops", shops);
checkUnique("products", products);
checkUnique("offers", offers);

const categoryIds = new Set(categories.map((c) => c.id));
const shopIds = new Set(shops.map((s) => s.id));
const productIds = new Set(products.map((p) => p.id));

for (const product of products) {
  if (!categoryIds.has(product.category)) fail(`商品 ${product.id}: 品类 ${product.category} 不存在`);
  if (!Array.isArray(product.aliases) || product.aliases.length === 0) fail(`商品 ${product.id}: 缺少搜索别名 aliases`);
  if (!product.name) fail(`商品 ${product.id}: 缺少 name`);
}

for (const shop of shops) {
  if (!categoryIds.size) break;
  for (const categoryId of shop.categories ?? []) {
    if (!categoryIds.has(categoryId)) fail(`店铺 ${shop.id}: 品类 ${categoryId} 不存在`);
  }
  if (!shop.domain) fail(`店铺 ${shop.id}: 缺少 domain`);
  if (shop.isDemo && !String(shop.domain).endsWith(".example")) {
    fail(`店铺 ${shop.id}: 演示店铺的域名必须使用 .example 保留后缀（当前 ${shop.domain}）`);
  }
  if (!shop.lastCheckedAt || Number.isNaN(Date.parse(shop.lastCheckedAt))) {
    fail(`店铺 ${shop.id}: lastCheckedAt 不是合法时间`);
  }
  if (!Array.isArray(shop.categories) || shop.categories.length === 0) fail(`店铺 ${shop.id}: 缺少品类`);
}

const VALID_STOCK = new Set(["in_stock", "low_stock", "out_of_stock", "unknown"]);
const VALID_DELIVERY = new Set(["auto", "recharge", "account", "cdkey", "invite", "manual", "unknown"]);

for (const offer of offers) {
  if (!productIds.has(offer.productId)) fail(`报价 ${offer.id}: 商品 ${offer.productId} 不存在`);
  if (!shopIds.has(offer.shopId)) fail(`报价 ${offer.id}: 店铺 ${offer.shopId} 不存在`);
  if (!(typeof offer.price === "number") || !Number.isFinite(offer.price) || offer.price <= 0) {
    fail(`报价 ${offer.id}: price 必须是正数`);
  }
  if (offer.originalPrice !== undefined && !(offer.originalPrice >= offer.price)) {
    fail(`报价 ${offer.id}: originalPrice 不能低于 price`);
  }
  if (!VALID_STOCK.has(offer.stockStatus)) fail(`报价 ${offer.id}: stockStatus 非法（${offer.stockStatus}）`);
  if (!VALID_DELIVERY.has(offer.delivery)) fail(`报价 ${offer.id}: delivery 非法（${offer.delivery}）`);
  if (!offer.title) fail(`报价 ${offer.id}: 缺少原始标题 title`);
  if (!offer.url) fail(`报价 ${offer.id}: 缺少原站链接 url`);
  if (Number.isNaN(Date.parse(offer.updatedAt))) fail(`报价 ${offer.id}: updatedAt 不是合法时间`);
  if (offer.isDemo && !String(offer.url).includes(".example")) {
    fail(`报价 ${offer.id}: 演示报价的链接必须指向 .example 域名`);
  }
  // stock 为 null 表示商家未公开具体数量（状态仍以 stockStatus 为准）
  if ((offer.stockStatus === "in_stock" || offer.stockStatus === "low_stock") && offer.stock !== null && !(offer.stock > 0)) {
    fail(`报价 ${offer.id}: 有货报价的 stock 必须大于 0 或为 null（未公开数量）`);
  }
  if (offer.stockStatus === "out_of_stock" && offer.stock !== 0 && offer.stock !== null) {
    fail(`报价 ${offer.id}: 缺货报价的 stock 必须为 0 或 null`);
  }
  if (offer.stockStatus === "unknown" && offer.stock !== null) fail(`报价 ${offer.id}: 库存未知时 stock 必须为 null`);
}

const productsWithOffers = new Set(offers.map((o) => o.productId));
const shopsWithOffers = new Set(offers.map((o) => o.shopId));
for (const product of products) {
  if (!productsWithOffers.has(product.id)) warn(`商品 ${product.id}: 暂无报价`);
}
for (const shop of shops) {
  if (!shopsWithOffers.has(shop.id)) warn(`店铺 ${shop.id}: 暂无报价`);
}

// 同一店铺 + 同一商品 + 同一标题的多条报价视为重复
const seenOfferKey = new Set<string>();
for (const offer of offers) {
  const key = `${offer.shopId}|${offer.productId}|${String(offer.title).trim()}`;
  if (seenOfferKey.has(key)) warn(`报价 ${offer.id}: 与同店铺同商品的另一条报价标题重复`);
  seenOfferKey.add(key);
}

if (!Array.isArray(aliases.groups) || aliases.groups.length === 0) fail("aliases.json: 缺少 groups");
if (!Array.isArray(aliases.hotKeywords) || aliases.hotKeywords.length === 0) fail("aliases.json: 缺少 hotKeywords");
if (typeof meta.demo !== "boolean") fail("dataset-meta.json: demo 必须是布尔值");

for (const warning of warnings) console.warn(`  ! ${warning}`);
if (errors.length > 0) {
  console.error(`✗ 数据校验失败（${errors.length} 项）：`);
  for (const error of errors.slice(0, 80)) console.error(`  - ${error}`);
  if (errors.length > 80) console.error(`  ... 其余 ${errors.length - 80} 项省略`);
  process.exit(1);
}

console.log(
  `✓ 数据校验通过：${categories.length} 个品类 / ${shops.length} 家店铺 / ${products.length} 款商品 / ${offers.length} 条报价` +
    (warnings.length ? `（${warnings.length} 条提醒）` : ""),
);
