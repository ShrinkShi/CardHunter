/**
 * 把外部 JSON feed 导入 CardHunter 数据集（src/data/*.json）。
 *
 * 用法：
 *   npm run import:feed -- path/to/feed.json
 *   npm run import:feed -- path/to/feed.json --dry-run
 *
 * feed 结构：
 * {
 *   "shop":    { "id": "...", "name": "...", "domain": "...", "platform": "dujiaoka", ... },
 *   "products":[{ "id": "chatgpt-plus", "name": "ChatGPT Plus", "category": "ai-subscription", ... }],
 *   "offers":  [{ "productId": "chatgpt-plus", "title": "...", "price": 99, "stock": 12, "delivery": "cdkey", "url": "https://..." }]
 * }
 *
 * - 已存在的商品按 id 合并更新；新商品写入 products.json；
 * - 报价按 id 或（店铺 + 商品 + 标题）去重更新，其余追加；
 * - 导入的记录 isDemo=false，域名与链接必须是真实地址（.example 会被拒绝）；
 * - 不改变已有演示记录，演示店铺与真实店铺可以共存（各自带 isDemo 标记）。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = resolve(ROOT, "src/data");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const feedPath = args.find((arg) => !arg.startsWith("--"));

if (!feedPath) {
  console.error("用法：npm run import:feed -- <feed.json> [--dry-run]");
  process.exit(1);
}

type Json = Record<string, any>;

const VALID_STOCK = new Set(["in_stock", "low_stock", "out_of_stock", "unknown"]);
const VALID_DELIVERY = new Set(["auto", "recharge", "account", "cdkey", "invite", "manual", "unknown"]);
const VALID_PLATFORM = new Set(["dujiaoka", "ldxp", "kami", "self-hosted", "public-api", "other"]);
const VALID_SHOP_STATUS = new Set(["active", "unstable", "offline", "unknown"]);

function readJson<T = Json>(name: string): T {
  return JSON.parse(readFileSync(resolve(DATA_DIR, name), "utf8")) as T;
}
function writeJson(name: string, data: unknown) {
  writeFileSync(resolve(DATA_DIR, name), `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function nowIso(): string {
  return new Date().toISOString();
}

function deriveStockStatus(stock: number | null | undefined): string {
  if (stock === null || stock === undefined) return "unknown";
  if (stock <= 0) return "out_of_stock";
  if (stock <= 5) return "low_stock";
  return "in_stock";
}

function slug(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** 稳定的 8 位哈希（djb2），用于给纯中文标题生成可复现的报价 ID。 */
function hash8(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  return hash.toString(16).padStart(8, "0").slice(0, 8);
}

const errors: string[] = [];
const fail = (message: string) => errors.push(message);

let feed: Json;
try {
  feed = JSON.parse(readFileSync(resolve(process.cwd(), feedPath), "utf8")) as Json;
} catch (error) {
  console.error(`读取 feed 失败：${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const categories = readJson<Json[]>("categories.json");
const shops = readJson<Json[]>("shops.json");
const products = readJson<Json[]>("products.json");
const offers = readJson<Json[]>("offers.json");
const aliases = readJson<Json>("aliases.json");
const meta = readJson<Json>("dataset-meta.json");

const categoryIds = new Set(categories.map((c) => c.id));
const productById = new Map(products.map((p) => [p.id, p]));
const shopById = new Map(shops.map((s) => [s.id, s]));

// ---------------------------------------------------------------------------
// 1. 店铺
// ---------------------------------------------------------------------------
const rawShop: Json | undefined = feed.shop;
if (!rawShop || !rawShop.id || !rawShop.name || !rawShop.domain) {
  console.error("feed.shop 缺少必填字段：id / name / domain");
  process.exit(1);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(rawShop.id)) fail(`shop.id 只能包含小写字母、数字与连字符：${rawShop.id}`);
if (String(rawShop.domain).endsWith(".example")) fail("shop.domain 不能使用 .example 保留后缀（那是演示数据专用）");
if (rawShop.platform && !VALID_PLATFORM.has(rawShop.platform)) fail(`shop.platform 非法：${rawShop.platform}`);
if (rawShop.status && !VALID_SHOP_STATUS.has(rawShop.status)) fail(`shop.status 非法：${rawShop.status}`);

const incomingProducts: Json[] = Array.isArray(feed.products) ? feed.products : [];
const incomingOffers: Json[] = Array.isArray(feed.offers) ? feed.offers : [];
if (incomingOffers.length === 0) fail("feed.offers 不能为空");

// ---------------------------------------------------------------------------
// 2. 商品
// ---------------------------------------------------------------------------
for (const raw of incomingProducts) {
  if (!raw.id || !raw.name || !raw.category) {
    fail("feed.products 中存在缺少 id / name / category 的商品");
    continue;
  }
  if (!categoryIds.has(raw.category)) {
    fail(`商品 ${raw.id}: 品类 ${raw.category} 不存在（可用品类：${[...categoryIds].join(", ")}）`);
    continue;
  }
  const existing = productById.get(raw.id);
  const merged: Json = {
    id: raw.id,
    name: raw.name,
    category: raw.category,
    ...(raw.brand ? { brand: raw.brand } : existing?.brand ? { brand: existing.brand } : {}),
    aliases: Array.isArray(raw.aliases) && raw.aliases.length > 0 ? raw.aliases : existing?.aliases ?? [raw.name],
    description: raw.description ?? existing?.description ?? "",
    tags: Array.isArray(raw.tags) ? raw.tags : existing?.tags ?? [],
    isDemo: false,
  };
  if (existing) Object.assign(existing, merged);
  else {
    products.push(merged);
    productById.set(merged.id, merged);
  }
}

// ---------------------------------------------------------------------------
// 3. 报价
// ---------------------------------------------------------------------------
const importedOffers: Json[] = [];
const now = nowIso();

for (const raw of incomingOffers) {
  if (!raw.productId || !raw.title || !raw.url) {
    fail("feed.offers 中存在缺少 productId / title / url 的报价");
    continue;
  }
  if (typeof raw.price !== "number" || !Number.isFinite(raw.price) || raw.price <= 0) {
    fail(`报价 ${raw.title}: price 必须是正数`);
    continue;
  }
  if (!productById.has(raw.productId)) {
    fail(`报价 ${raw.title}: 商品 ${raw.productId} 不存在（请在 feed.products 中一并提供）`);
    continue;
  }
  if (String(raw.url).endsWith(".example") || String(raw.url).includes(".example/")) {
    fail(`报价 ${raw.title}: url 不能使用 .example 保留后缀`);
    continue;
  }
  if (raw.delivery && !VALID_DELIVERY.has(raw.delivery)) {
    fail(`报价 ${raw.title}: delivery 非法（${raw.delivery}）`);
    continue;
  }
  if (raw.stockStatus && !VALID_STOCK.has(raw.stockStatus)) {
    fail(`报价 ${raw.title}: stockStatus 非法（${raw.stockStatus}）`);
    continue;
  }
  if (raw.originalPrice !== undefined && !(raw.originalPrice >= raw.price)) {
    fail(`报价 ${raw.title}: originalPrice 不能低于 price`);
    continue;
  }

  const stock = raw.stock === undefined ? null : raw.stock;
  const stockStatus = raw.stockStatus ?? deriveStockStatus(stock);
  const product = productById.get(raw.productId)!;
  const baseId = raw.id ?? `offer-${rawShop.id}-${slug(raw.productId) || "item"}-${hash8(String(raw.title))}`;

  const offer: Json = {
    id: baseId,
    productId: raw.productId,
    shopId: rawShop.id,
    title: raw.title,
    price: raw.price,
    ...(raw.originalPrice !== undefined ? { originalPrice: raw.originalPrice } : {}),
    currency: "CNY",
    stock,
    stockStatus,
    delivery: raw.delivery ?? "unknown",
    minQuantity: raw.minQuantity ?? 1,
    url: raw.url,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    ...(raw.warranty ? { warranty: raw.warranty } : {}),
    updatedAt: raw.updatedAt && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : now,
    firstSeenAt: raw.firstSeenAt && !Number.isNaN(Date.parse(raw.firstSeenAt)) ? raw.firstSeenAt : now,
    isDemo: false,
  };
  importedOffers.push(offer);
  void product;
}

// 完整 feed（采集器生成，feed.full=true）：先移除该店铺已下架 / 已改归类的旧报价
let removed = 0;
if (feed.full === true) {
  const incomingKeys = new Set(importedOffers.map((offer) => `${offer.productId}|${offer.title}`));
  for (let index = offers.length - 1; index >= 0; index -= 1) {
    const existing = offers[index];
    if (existing.shopId !== rawShop.id) continue;
    if (incomingKeys.has(`${existing.productId}|${existing.title}`)) continue;
    offers.splice(index, 1);
    removed += 1;
  }
}

// 合并：同 id 或（同店铺 + 同商品 + 同标题）视为同一条报价
let added = 0;
let updated = 0;
for (const offer of importedOffers) {
  let index = offers.findIndex((item) => item.id === offer.id);
  if (index === -1) {
    index = offers.findIndex(
      (item) => item.shopId === offer.shopId && item.productId === offer.productId && item.title === offer.title,
    );
  }
  if (index >= 0) {
    offers[index] = { ...offers[index], ...offer, id: offers[index].id };
    updated += 1;
  } else {
    // 避免 id 冲突
    let id = offer.id;
    let suffix = 2;
    while (offers.some((item) => item.id === id)) {
      id = `${offer.id}-${suffix}`;
      suffix += 1;
    }
    offers.push({ ...offer, id });
    added += 1;
  }
}

// 清理没有任何报价的自定义商品（x- 开头），标准商品保留
let prunedProducts = 0;
if (feed.full === true) {
  const usedProductIds = new Set(offers.map((offer) => offer.productId));
  for (let index = products.length - 1; index >= 0; index -= 1) {
    const product = products[index];
    if (String(product.id).startsWith("x-") && !usedProductIds.has(product.id)) {
      products.splice(index, 1);
      productById.delete(product.id);
      prunedProducts += 1;
    }
  }
}

// ---------------------------------------------------------------------------
// 4. 店铺写入
// ---------------------------------------------------------------------------
const deliveryTypes = [
  ...new Set(
    importedOffers
      .map((offer) => offer.delivery as string)
      .filter((delivery) => VALID_DELIVERY.has(delivery) && delivery !== "unknown"),
  ),
];
const shopCategories = new Set<string>(Array.isArray(rawShop.categories) ? rawShop.categories : []);
for (const offer of importedOffers) {
  const product = productById.get(offer.productId);
  if (product) shopCategories.add(product.category);
}
for (const categoryId of shopCategories) {
  if (!categoryIds.has(categoryId)) fail(`shop.categories 中的品类 ${categoryId} 不存在`);
}

const existingShop = shopById.get(rawShop.id);
const mergedShop: Json = {
  ...(existingShop ?? {}),
  id: rawShop.id,
  name: rawShop.name,
  domain: rawShop.domain,
  url: rawShop.url ?? `https://${rawShop.domain}`,
  platform: rawShop.platform ?? existingShop?.platform ?? "other",
  status: rawShop.status ?? existingShop?.status ?? "active",
  categories: [...shopCategories],
  description: rawShop.description ?? existingShop?.description ?? "",
  tags: Array.isArray(rawShop.tags) ? rawShop.tags : existingShop?.tags ?? [],
  deliveryTypes: Array.isArray(rawShop.deliveryTypes) && rawShop.deliveryTypes.length > 0 ? rawShop.deliveryTypes : deliveryTypes,
  paymentMethods: Array.isArray(rawShop.paymentMethods) ? rawShop.paymentMethods : existingShop?.paymentMethods ?? [],
  ...(rawShop.contact ? { contact: rawShop.contact } : existingShop?.contact ? { contact: existingShop.contact } : {}),
  riskNotes: Array.isArray(rawShop.riskNotes) ? rawShop.riskNotes : existingShop?.riskNotes ?? [],
  ...(rawShop.foundedAt ? { foundedAt: rawShop.foundedAt } : existingShop?.foundedAt ? { foundedAt: existingShop.foundedAt } : {}),
  lastCheckedAt: rawShop.lastCheckedAt ?? now,
  featured: Boolean(rawShop.featured),
  isDemo: false,
};
if (existingShop) Object.assign(existingShop, mergedShop);
else {
  shops.push(mergedShop);
  shopById.set(mergedShop.id, mergedShop);
}

// 热门词合并
if (Array.isArray(feed.hotKeywords) && feed.hotKeywords.length > 0) {
  const merged = [...new Set([...feed.hotKeywords, ...(aliases.hotKeywords ?? [])])];
  aliases.hotKeywords = merged.slice(0, 24);
}

// 演示标记：仅当所有店铺都是演示店铺时才算纯演示数据集
meta.demo = shops.every((shop) => Boolean(shop.isDemo));
meta.version = Number(meta.version ?? 1) + 1;
meta.generatedAt = now;
meta.note = meta.demo
  ? "当前数据集为演示数据：店铺为虚构名称，域名使用 .example 保留后缀，价格与库存不代表任何真实卡网。"
  : "数据集包含真实导入的卡网信息与/或演示数据；演示记录仍带 isDemo 标记。价格与库存以原站为准。";

if (errors.length > 0) {
  console.error(`✗ 导入失败（${errors.length} 项）：`);
  for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
  process.exit(1);
}

if (dryRun) {
  console.log(
    `（dry-run）将导入店铺 ${rawShop.name}：新增 ${added} 条报价、更新 ${updated} 条报价` +
      (removed > 0 ? `、移除旧报价 ${removed} 条` : "") +
      (prunedProducts > 0 ? `、清理无报价自定义商品 ${prunedProducts} 个` : "") +
      `，当前共 ${offers.length} 条。`,
  );
  process.exit(0);
}

writeJson("shops.json", shops);
writeJson("products.json", products);
writeJson("offers.json", offers);
writeJson("aliases.json", aliases);
writeJson("dataset-meta.json", meta);

// ---------------------------------------------------------------------------
// 5. 价格历史快照：data/history/<shopId>.json
//    记录该店铺导入后的全部报价（productId / title / price / stockStatus / delivery）。
//    与上一次快照完全一致时只刷新时间；否则追加新快照（最多保留 90 个）。
// ---------------------------------------------------------------------------
const HISTORY_DIR = resolve(ROOT, "data/history");
const MAX_SNAPSHOTS = 90;

interface HistoryOffer {
  productId: string;
  title: string;
  price: number;
  stockStatus: string;
  delivery?: string;
}

interface HistoryFile {
  shopId: string;
  shopName: string;
  snapshots: Array<{ at: string; offers: HistoryOffer[] }>;
}

function buildSnapshot(shopOffers: Json[]): HistoryOffer[] {
  return shopOffers
    .map((offer) => ({
      productId: offer.productId,
      title: offer.title,
      price: offer.price,
      stockStatus: offer.stockStatus,
      delivery: offer.delivery,
    }))
    .sort(
      (a, b) =>
        String(a.productId).localeCompare(String(b.productId)) || String(a.title).localeCompare(String(b.title)),
    );
}

function sameOffers(a: HistoryOffer[], b: HistoryOffer[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (offer, index) =>
      offer.productId === b[index]?.productId &&
      offer.title === b[index]?.title &&
      offer.price === b[index]?.price &&
      offer.stockStatus === b[index]?.stockStatus,
  );
}

const historyPath = resolve(HISTORY_DIR, `${rawShop.id}.json`);
let history: HistoryFile;
if (existsSync(historyPath)) {
  try {
    history = JSON.parse(readFileSync(historyPath, "utf8")) as HistoryFile;
  } catch {
    history = { shopId: rawShop.id, shopName: rawShop.name, snapshots: [] };
  }
  if (!Array.isArray(history.snapshots)) history.snapshots = [];
} else {
  history = { shopId: rawShop.id, shopName: rawShop.name, snapshots: [] };
}
history.shopId = rawShop.id;
history.shopName = rawShop.name;

const snapshotOffers = buildSnapshot(offers.filter((offer) => offer.shopId === rawShop.id));
const lastSnapshot = history.snapshots[history.snapshots.length - 1];
let historyNote: string;
if (lastSnapshot && sameOffers(lastSnapshot.offers, snapshotOffers)) {
  lastSnapshot.at = now;
  historyNote = `价格无变化，刷新最近快照时间（共 ${history.snapshots.length} 个快照）`;
} else {
  history.snapshots.push({ at: now, offers: snapshotOffers });
  if (history.snapshots.length > MAX_SNAPSHOTS) history.snapshots = history.snapshots.slice(-MAX_SNAPSHOTS);
  historyNote = `新增价格快照（共 ${history.snapshots.length} 个快照）`;
}
mkdirSync(HISTORY_DIR, { recursive: true });
writeFileSync(historyPath, `${JSON.stringify(history, null, 2)}\n`, "utf8");

console.log(
  `✓ 已导入「${rawShop.name}」（${rawShop.domain}）：新增 ${added} 条报价、更新 ${updated} 条报价` +
    (removed > 0 ? `、移除旧报价 ${removed} 条` : "") +
    (prunedProducts > 0 ? `、清理无报价自定义商品 ${prunedProducts} 个` : "") +
    `；数据集现有 ${shops.length} 家店铺 / ${products.length} 款商品 / ${offers.length} 条报价。`,
);
console.log(`  价格历史：${historyNote}（data/history/${rawShop.id}.json）`);
console.log("建议运行 npm run data:validate && npm test 复核数据。");
