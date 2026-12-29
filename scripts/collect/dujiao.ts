/**
 * 独角数卡（Dujiaoka Next）公开商品接口采集器。
 *
 * 独角数卡的新版前台提供公开接口 `GET {baseUrl}/api/v1/public/products`，
 * 返回店铺全部在售商品（标题、价格、SKU、库存、分类、交付类型等）。
 * 本采集器只调用这一个公开接口，每次运行对每个店铺仅请求一次，并带明确的 UA。
 *
 * 用法：
 *   npm run collect:dujiao -- --source ac-card            # 采集 registry 中的来源
 *   npm run collect:dujiao -- --url https://shop.example --id my-shop --name "我的卡网"
 *   可选参数：--out data/feeds/<id>.json   --dry-run（只打印不写文件）
 *
 * 输出 feed JSON 到 data/feeds/<id>.json，随后用：
 *   npm run import:feed -- data/feeds/<id>.json
 * 导入到 src/data（导入脚本会校验、去重、标记 isDemo=false）。
 *
 * 注意：采集前请确认目标站点允许被程序访问（条款 / robots / 站长许可），不要高频请求。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { DeliveryType, StockStatus } from "../../src/lib/types";
import {
  cleanTitle,
  hash8,
  inferCategory,
  inferDelivery,
  matchAllStandardProducts,
  slugifyAscii,
  specImpliesDifferentTier,
  stripHtml,
} from "./taxonomy";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DATA_DIR = resolve(ROOT, "src/data");
const FEED_DIR = resolve(ROOT, "data/feeds");
const SOURCES_FILE = resolve(ROOT, "config/collector-sources.json");

export const COLLECTOR_USER_AGENT = "CardHunterBot/0.2 (+https://github.com/ShrinkShi/CardHunter)";

export interface CollectorSource {
  id: string;
  name: string;
  baseUrl: string;
  platform: string;
  enabled?: boolean;
  note?: string;
  description?: string;
}

export interface DujiaoSku {
  spec_values?: Record<string, string>;
  price_amount?: string | number;
  auto_stock_available?: number;
  manual_stock_available?: number;
  manual_stock_total?: number;
  stock_status?: string;
  is_sold_out?: boolean;
  is_active?: boolean;
  [key: string]: unknown;
}

export interface DujiaoProduct {
  id?: number | string;
  slug?: string;
  title?: string | Record<string, string>;
  description?: string | Record<string, string>;
  content?: string | Record<string, string>;
  price_amount?: string | number;
  category?: { name?: string | Record<string, string> } | null;
  fulfillment_type?: string;
  auto_stock_available?: number;
  manual_stock_available?: number;
  stock_status?: string;
  is_sold_out?: boolean;
  stock_quantity_hidden?: boolean;
  skus?: DujiaoSku[];
  [key: string]: unknown;
}

export interface FeedShop {
  id: string;
  name: string;
  domain: string;
  url: string;
  platform: string;
  status: string;
  categories: string[];
  description: string;
  tags: string[];
  deliveryTypes: DeliveryType[];
  paymentMethods: string[];
  riskNotes: string[];
  lastCheckedAt: string;
}

export interface FeedProduct {
  id: string;
  name: string;
  category: string;
  aliases: string[];
  description: string;
  tags: string[];
}

export interface FeedOffer {
  id: string;
  productId: string;
  title: string;
  price: number;
  stock: number | null;
  stockStatus: StockStatus;
  delivery: DeliveryType;
  url: string;
  tags: string[];
  updatedAt: string;
}

export interface Feed {
  shop: FeedShop;
  products: FeedProduct[];
  offers: FeedOffer[];
  /** true 表示这份 feed 是该店铺当前全部报价（采集器生成），导入时替换该店铺的旧报价。 */
  full?: boolean;
}

export interface DatasetContext {
  existingProductIds: Set<string>;
  /** 小写商品名 → 商品 id（复用已存在的自定义商品，实现跨店铺聚合）。 */
  existingProductNames: Map<string, string>;
  /** 商品 id → 品类 id。 */
  productCategoryById: Map<string, string>;
  categoryIds: Set<string>;
}

export function loadDatasetContext(dataDir = DATA_DIR): DatasetContext {
  const products = JSON.parse(readFileSync(resolve(dataDir, "products.json"), "utf8")) as Array<{
    id: string;
    name: string;
    category: string;
  }>;
  const categories = JSON.parse(readFileSync(resolve(dataDir, "categories.json"), "utf8")) as Array<{ id: string }>;
  return {
    existingProductIds: new Set(products.map((product) => product.id)),
    existingProductNames: new Map(products.map((product) => [String(product.name).toLowerCase(), product.id])),
    productCategoryById: new Map(products.map((product) => [product.id, product.category])),
    categoryIds: new Set(categories.map((category) => category.id)),
  };
}

export function loadSources(file = SOURCES_FILE): CollectorSource[] {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { sources?: CollectorSource[] };
  return Array.isArray(raw.sources) ? raw.sources : [];
}

// ---------------------------------------------------------------------------
// 字段解析
// ---------------------------------------------------------------------------

/** 解析多语言字段：字符串直接返回；对象按 zh-CN → zh-TW → en-US → 首个非空值。 */
export function localized(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  for (const key of ["zh-CN", "zh-TW", "en-US", "zh", "en"]) {
    const candidate = record[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  for (const candidate of Object.values(record)) {
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  return "";
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** 合并 SKU 级与商品级库存（自动 + 人工）；商家隐藏库存时返回 null。 */
export function resolveStock(sku: DujiaoSku | undefined, product: DujiaoProduct): number | null {
  if (product.stock_quantity_hidden) return null;
  const auto = toNumber(sku?.auto_stock_available) ?? toNumber(product.auto_stock_available);
  const manual =
    toNumber(sku?.manual_stock_available) ??
    toNumber(sku?.manual_stock_total) ??
    toNumber(product.manual_stock_available);
  if (auto === null && manual === null) return null;
  return Math.max(0, (auto ?? 0) + (manual ?? 0));
}

export function resolveStockStatus(
  product: DujiaoProduct,
  sku: DujiaoSku | undefined,
  stock: number | null,
): StockStatus {
  if (product.is_sold_out || sku?.is_sold_out) return "out_of_stock";
  const raw = String(sku?.stock_status ?? product.stock_status ?? "").toLowerCase();
  if (raw === "out_of_stock" || raw === "sold_out") return "out_of_stock";
  // 商家隐藏具体数量（stock 为 null）时，以商家公布的状态为准
  if (raw === "low_stock") return stock !== null && stock <= 0 ? "out_of_stock" : "low_stock";
  if (raw === "in_stock") {
    if (stock === null) return "in_stock";
    if (stock <= 0) return "out_of_stock";
    if (stock <= 5) return "low_stock";
    return "in_stock";
  }
  if (stock === null) return "unknown";
  if (stock <= 0) return "out_of_stock";
  if (stock <= 5) return "low_stock";
  return "in_stock";
}

/** 档位型 SKU 的自定义商品名：保留规格后缀，标题过长时压缩主体而不是截掉规格。 */
function composeTierTitle(rawTitle: string, spec: string): string {
  const base = cleanTitle(rawTitle);
  const specClean = cleanTitle(spec);
  if (!specClean) return base.slice(0, 80);
  const combined = `${base} / ${specClean}`;
  if (combined.length <= 80) return combined;
  const maxBase = Math.max(16, 80 - specClean.length - 4);
  return `${base.slice(0, maxBase).replace(/\s+$/g, "")}… / ${specClean}`.slice(0, 80);
}

function makeCustomProductId(baseTitle: string, taken: Set<string>): string {
  const ascii = slugifyAscii(baseTitle);
  let base = ascii.length >= 3 ? `x-${ascii}` : `x-${hash8(baseTitle)}`;
  if (base.length > 56) base = base.slice(0, 56).replace(/-+$/g, "");
  let id = base;
  let suffix = 2;
  while (taken.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  taken.add(id);
  return id;
}

// ---------------------------------------------------------------------------
// 映射
// ---------------------------------------------------------------------------

/**
 * 把独角数卡公开商品列表映射为 CardHunter feed 的 products + offers。
 * 纯函数（不访问网络 / 文件），便于单测。
 */
export function mapDujiaoProducts(
  products: DujiaoProduct[],
  params: { shopId: string; shopName: string; baseUrl: string; nowIso: string; ctx: DatasetContext },
): { products: FeedProduct[]; offers: FeedOffer[] } {
  const { shopId, shopName, baseUrl, nowIso, ctx } = params;
  const newProducts: FeedProduct[] = [];
  const emittedProductIds = new Set<string>();
  const pushProduct = (product: FeedProduct) => {
    if (emittedProductIds.has(product.id)) return;
    emittedProductIds.add(product.id);
    newProducts.push(product);
  };
  const offers: FeedOffer[] = [];
  const customIdByTitle = new Map<string, string>();

  for (const product of products) {
    const rawTitle = localized(product.title).trim() || String(product.slug ?? product.id ?? "").trim();
    if (!rawTitle) continue;

    const categoryName = localized(product.category?.name).trim();
    const productDescription = stripHtml(
      localized(product.description) || localized(product.content),
    ).slice(0, 160);

    const activeSkus = (Array.isArray(product.skus) ? product.skus : []).filter((sku) => sku.is_active !== false);
    const skuList: Array<DujiaoSku | undefined> = activeSkus.length > 0 ? activeSkus : [undefined];

    for (const sku of skuList) {
      const spec = sku ? localized(sku.spec_values).trim() : "";
      const rawFullTitle = spec && spec !== rawTitle ? `${rawTitle} / ${spec}` : rawTitle;
      const title = cleanTitle(rawFullTitle);
      if (!title) continue;

      const price = toNumber(sku?.price_amount) ?? toNumber(product.price_amount);
      if (price === null || price <= 0) continue;

      const stock = resolveStock(sku, product);
      const stockStatus = resolveStockStatus(product, sku, stock);
      const delivery = inferDelivery(rawFullTitle, product.fulfillment_type);

      // 1) 标准商品匹配（只在匹配到的 id 真实存在时采用）
      //    - 有 SKU 规格时优先看规格；规格暗示"另一个档位"（PRO 5X / Max / Team / 新帐号…）且未命中标准商品时，
      //      不再回退用商品标题匹配，避免把 PRO 5X 的 SKU 归到 Plus；
      //    - 商品标题同时命中多个标准商品（歧义）时，只信任规格。
      const titleMatches = matchAllStandardProducts(rawTitle).filter((id) => ctx.existingProductIds.has(id));
      let productId: string | null = null;
      if (spec) {
        const specMatches = matchAllStandardProducts(spec).filter((id) => ctx.existingProductIds.has(id));
        if (specMatches.length === 1) productId = specMatches[0];
        else if (specMatches.length === 0 && !specImpliesDifferentTier(spec) && titleMatches.length === 1) {
          productId = titleMatches[0];
        }
      } else if (titleMatches.length === 1) {
        productId = titleMatches[0];
      }

      // 2) 未匹配：生成 / 复用自定义商品（名称 = 清洗后的商品标题；档位型规格用完整标题）
      if (!productId) {
        const baseTitle =
          (spec && specImpliesDifferentTier(spec) ? composeTierTitle(rawTitle, spec) : cleanTitle(rawTitle)) || title;
        const key = baseTitle.toLowerCase();
        const knownId = customIdByTitle.get(key) ?? ctx.existingProductNames.get(key);
        // 只用标题推断品类：店铺自定义分类名（如 "gpt"）容易把无关商品带偏
        const inferred = inferCategory(rawTitle);
        const targetCategory = ctx.categoryIds.has(inferred) ? inferred : "other";
        const productEntry: FeedProduct = {
          id: "",
          name: baseTitle,
          category: targetCategory,
          aliases: [...new Set([baseTitle, rawTitle.trim()].filter(Boolean))].slice(0, 4),
          description: productDescription || `${categoryName || "数字商品"} · 自动采集自 ${shopName}`,
          tags: ["自动采集"],
        };
        if (knownId) {
          productId = knownId;
          // 已存在的自定义商品：品类与推断不一致时，随 feed 一并更新
          const currentCategory = ctx.productCategoryById.get(knownId);
          if (currentCategory && currentCategory !== targetCategory) {
            pushProduct({ ...productEntry, id: knownId });
          }
        } else {
          productId = makeCustomProductId(baseTitle, ctx.existingProductIds);
          customIdByTitle.set(key, productId);
          pushProduct({ ...productEntry, id: productId });
        }
      }

      const slug = String(product.slug ?? product.id ?? "");
      offers.push({
        id: `offer-${shopId}-${hash8(`${productId}|${title}`)}`,
        productId,
        title,
        price: Math.round(price * 100) / 100,
        stock,
        stockStatus,
        delivery,
        url: `${baseUrl}/products/${encodeURIComponent(slug)}`,
        tags: [
          categoryName,
          product.fulfillment_type === "auto" ? "自动发货" : product.fulfillment_type === "manual" ? "人工处理" : "",
        ].filter(Boolean),
        updatedAt: nowIso,
      });
    }
  }

  return { products: newProducts, offers };
}

// ---------------------------------------------------------------------------
// 抓取
// ---------------------------------------------------------------------------

export async function fetchDujiaoProducts(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 25000,
): Promise<DujiaoProduct[]> {
  const url = `${baseUrl.replace(/\/+$/, "")}/api/v1/public/products`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      headers: {
        "User-Agent": COLLECTOR_USER_AGENT,
        Accept: "application/json",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.6",
      },
      signal: controller.signal,
      redirect: "follow",
    });
    if (!response.ok) throw new Error(`请求 ${url} 返回 HTTP ${response.status}`);
    const payload: unknown = await response.json();
    const record = payload as { data?: unknown } | unknown[];
    const data = Array.isArray(record) ? record : Array.isArray((record as { data?: unknown })?.data) ? (record as { data: unknown[] }).data : null;
    if (!data) throw new Error(`${url} 的响应里没有 data 数组，可能不是独角数卡公开接口`);
    return data as DujiaoProduct[];
  } finally {
    clearTimeout(timer);
  }
}

export interface CollectStats {
  rawProducts: number;
  offers: number;
  /** feed.products 的条目数（新建的自定义商品 + 需要更新品类的已有自定义商品）。 */
  productEntries: number;
  inStockOffers: number;
  outOfStockOffers: number;
  unknownStockOffers: number;
}

export async function collectDujiao(
  source: CollectorSource,
  ctx: DatasetContext,
  options: { fetchImpl?: typeof fetch; now?: Date; timeoutMs?: number } = {},
): Promise<{ feed: Feed; stats: CollectStats }> {
  const baseUrl = source.baseUrl.replace(/\/+$/, "");
  const nowIso = (options.now ?? new Date()).toISOString();
  const rawProducts = await fetchDujiaoProducts(baseUrl, options.fetchImpl, options.timeoutMs);
  const mapped = mapDujiaoProducts(rawProducts, {
    shopId: source.id,
    shopName: source.name,
    baseUrl,
    nowIso,
    ctx,
  });

  const categoryOf = (productId: string) =>
    ctx.productCategoryById.get(productId) ?? mapped.products.find((product) => product.id === productId)?.category;

  const categories = [...new Set(mapped.offers.map((offer) => categoryOf(offer.productId)).filter((id): id is string => Boolean(id)))];
  const deliveryTypes = [
    ...new Set(mapped.offers.map((offer) => offer.delivery).filter((delivery) => delivery !== "unknown")),
  ];

  const domain = new URL(baseUrl).host;
  const feed: Feed = {
    shop: {
      id: source.id,
      name: source.name,
      domain,
      url: baseUrl,
      platform: "dujiaoka",
      status: "active",
      categories,
      description:
        source.description ??
        `${source.name}：独角数卡发卡站，商品信息通过公开商品接口自动采集（${rawProducts.length} 个在售商品）。`,
      tags: ["自动采集", "独角数卡"],
      deliveryTypes,
      paymentMethods: [],
      riskNotes: [
        "信息由公开接口自动采集，价格与库存可能滞后，购买前请回到原站核验",
        "自动采集不代表推荐或担保",
      ],
      lastCheckedAt: nowIso,
    },
    products: mapped.products,
    offers: mapped.offers,
    full: true,
  };

  const stats: CollectStats = {
    rawProducts: rawProducts.length,
    offers: mapped.offers.length,
    productEntries: mapped.products.length,
    inStockOffers: mapped.offers.filter((offer) => offer.stockStatus === "in_stock" || offer.stockStatus === "low_stock").length,
    outOfStockOffers: mapped.offers.filter((offer) => offer.stockStatus === "out_of_stock").length,
    unknownStockOffers: mapped.offers.filter((offer) => offer.stockStatus === "unknown").length,
  };

  return { feed, stats };
}

export function feedOutputPath(sourceId: string): string {
  return resolve(FEED_DIR, `${sourceId}.json`);
}

export function writeFeed(feed: Feed, outPath: string): void {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(feed, null, 2)}\n`, "utf8");
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function argValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const outArg = argValue(args, "--out");

  let source: CollectorSource | undefined;
  const sourceId = argValue(args, "--source");
  if (sourceId) {
    source = loadSources().find((item) => item.id === sourceId);
    if (!source) {
      console.error(`registry 中没有 id 为 "${sourceId}" 的来源，请检查 config/collector-sources.json`);
      process.exit(1);
    }
  } else if (argValue(args, "--url")) {
    const baseUrl = argValue(args, "--url")!;
    let host = baseUrl;
    try {
      host = new URL(baseUrl).host;
    } catch {
      console.error(`--url 不是合法地址：${baseUrl}`);
      process.exit(1);
    }
    source = {
      id: argValue(args, "--id") ?? host.replace(/[^a-z0-9]+/gi, "-").toLowerCase(),
      name: argValue(args, "--name") ?? host,
      baseUrl,
      platform: "dujiaoka",
    };
  }

  if (!source) {
    console.error(
      "用法：npm run collect:dujiao -- --source <id> | --url <baseUrl> [--id <id>] [--name <名称>] [--out <path>] [--dry-run]",
    );
    process.exit(1);
  }

  const ctx = loadDatasetContext();
  const { feed, stats } = await collectDujiao(source, ctx);
  const summary =
    `「${source.name}」(${source.baseUrl})：原始商品 ${stats.rawProducts} 个 → 报价 ${stats.offers} 条` +
    `（有货 ${stats.inStockOffers} / 缺货 ${stats.outOfStockOffers} / 未知 ${stats.unknownStockOffers}），商品条目 ${stats.productEntries} 个`;

  if (dryRun) {
    console.log(`（dry-run）${summary}`);
    return;
  }

  const outPath = outArg ? resolve(process.cwd(), outArg) : feedOutputPath(source.id);
  writeFeed(feed, outPath);
  const relative = outPath.replace(ROOT, "").replace(/^[\\/]+/, "").replace(/\\/g, "/");
  console.log(`✓ 采集完成：${summary}`);
  console.log(`  已写入 ${relative}`);
  console.log(`  下一步：npm run import:feed -- ${relative}`);
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === invokedPath) {
  main().catch((error: unknown) => {
    console.error(`采集失败：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
