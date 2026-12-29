/**
 * public-products 采集器：适配提供公开 `GET {baseUrl}/api/products` 接口的自建站
 * （例如猫咔 CatCard：https://catcard.uk/api/products）。
 *
 * 响应可以是数组，或 { products: [...] }，或 { data: { products: [...] } }。
 * 字段做了兼容处理：name/display_name/displayName/productName/title、
 * price/price_cny/priceCny/amount、stock/stock_count/stockCount、
 * is_hidden/hidden/isVisible/status、supply_paused、require_login、
 * catalog_type=spec_group + spec_group.specs[]（按规格拆成多条报价）、tags、updated_at、warranty_info。
 *
 * 用法：
 *   npm run collect:public -- --source catcard
 *   npm run collect:public -- --url https://shop.example --id my-shop --name "我的卡网"
 *   可选参数：--out data/feeds/<id>.json   --dry-run
 */
import { pathToFileURL } from "node:url";
import type { StockStatus } from "../../src/lib/types";
import {
  COLLECTOR_USER_AGENT,
  loadDatasetContext,
  type CollectorSource,
  type CollectStats,
  type DatasetContext,
  type Feed,
  type FeedOffer,
  type FeedProduct,
} from "./dujiao";
import { createResolveState, resolveProductForOffer } from "./resolve-product";
import { cleanTitle, hash8, inferDelivery, stripHtml } from "./taxonomy";

export interface PublicApiSpec {
  product_id?: number | string;
  spec_name?: string;
  product_name?: string;
  description?: string;
  price?: number | string;
  stock?: number | string | null;
  supply_paused?: boolean;
  [key: string]: unknown;
}

export interface PublicApiProduct {
  id?: number | string;
  name?: string;
  display_name?: string;
  displayName?: string;
  productName?: string;
  title?: string;
  description?: string;
  price?: number | string;
  price_cny?: number | string;
  priceCny?: number | string;
  amount?: number | string;
  stock?: number | string | null;
  stock_count?: number | string;
  stockCount?: number | string;
  is_hidden?: boolean;
  hidden?: boolean;
  isVisible?: boolean;
  status?: number | string;
  supply_paused?: boolean;
  require_login?: boolean;
  updated_at?: string;
  warranty_info?: string;
  catalog_type?: string;
  tags?: Array<string | { text?: string; name?: string }>;
  spec_group?: {
    display_title?: string;
    name?: string;
    specs?: PublicApiSpec[];
  } | null;
  group_name?: string;
  groupName?: string;
  delivery_label?: string;
  deliveryLabel?: string;
  product_type?: string;
  productType?: string;
  project_title?: string;
  projectTitle?: string;
  [key: string]: unknown;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function normalizeStock(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const parsed = toNumber(value);
  if (parsed === null) return null;
  return Math.max(0, Math.round(parsed));
}

function deriveStockStatus(stock: number | null): StockStatus {
  if (stock === null) return "unknown";
  if (stock <= 0) return "out_of_stock";
  if (stock <= 5) return "low_stock";
  return "in_stock";
}

interface MappedEntry {
  rawTitle: string;
  spec: string;
  rawFullTitle: string;
  price: number;
  stock: number | null;
  paused: boolean;
  idPart: string | number | undefined;
}

/**
 * 把公开商品接口返回的商品列表映射为 feed 的 products + offers。纯函数，便于单测。
 */
export function mapPublicApiProducts(
  products: PublicApiProduct[],
  params: { shopId: string; shopName: string; baseUrl: string; nowIso: string; ctx: DatasetContext },
): { products: FeedProduct[]; offers: FeedOffer[] } {
  const { shopId, shopName, baseUrl, nowIso, ctx } = params;
  const state = createResolveState(ctx);
  const offers: FeedOffer[] = [];

  for (const product of products) {
    const name = pickString(product.name, product.display_name, product.displayName, product.productName, product.title);
    if (!name) continue;

    const description = stripHtml(String(product.description ?? "")).slice(0, 160);
    const categoryName = pickString(
      product.group_name,
      product.groupName,
      product.project_title,
      product.projectTitle,
      product.product_type,
      product.productType,
    );
    const productTags = (Array.isArray(product.tags) ? product.tags : [])
      .map((tag) => (typeof tag === "string" ? tag : pickString(tag?.text, tag?.name)))
      .filter(Boolean) as string[];
    const disabledByFlag =
      product.is_hidden === true ||
      product.hidden === true ||
      product.isVisible === false ||
      Number(product.status ?? 1) === 0;

    const group =
      product.catalog_type === "spec_group" && product.spec_group && Array.isArray(product.spec_group.specs)
        ? product.spec_group
        : null;

    const entries: MappedEntry[] = [];
    if (group && (group.specs?.length ?? 0) > 0) {
      const groupTitle = pickString(group.display_title, group.name, name);
      for (const spec of group.specs ?? []) {
        const specName = String(spec.spec_name ?? "").trim();
        const price = toNumber(spec.price) ?? toNumber(product.price);
        if (price === null || price <= 0) continue;
        entries.push({
          rawTitle: groupTitle,
          spec: specName,
          rawFullTitle: specName ? `${groupTitle} / ${specName}` : groupTitle,
          price,
          stock: normalizeStock(spec.stock),
          paused: Boolean(spec.supply_paused) || Boolean(product.supply_paused),
          idPart: spec.product_id ?? product.id,
        });
      }
    } else {
      const price =
        toNumber(product.price) ??
        toNumber(product.price_cny) ??
        toNumber(product.priceCny) ??
        toNumber(product.amount);
      if (price === null || price <= 0) continue;
      entries.push({
        rawTitle: name,
        spec: "",
        rawFullTitle: name,
        price,
        stock: normalizeStock(product.stock ?? product.stock_count ?? product.stockCount),
        paused: Boolean(product.supply_paused),
        idPart: product.id,
      });
    }

    for (const entry of entries) {
      const title = cleanTitle(entry.rawFullTitle);
      if (!title) continue;
      const delivery = inferDelivery(entry.rawFullTitle, undefined);
      const disabled = disabledByFlag || entry.paused;
      const stockStatus: StockStatus = disabled ? "out_of_stock" : deriveStockStatus(entry.stock);
      // 暂停供应 / 隐藏 / 下架时，数量不再可信 → 置 null（状态为 out_of_stock）
      const stock = disabled ? null : entry.stock;

      const productId = resolveProductForOffer({
        rawTitle: entry.rawTitle,
        spec: entry.spec,
        rawFullTitle: entry.rawFullTitle,
        categoryName,
        description,
        shopName,
        ctx,
        state,
      });

      offers.push({
        id: `offer-${shopId}-${hash8(`${productId}|${title}`)}`,
        productId,
        title,
        price: Math.round(entry.price * 100) / 100,
        stock,
        stockStatus,
        delivery,
        url: `${baseUrl}/products/${encodeURIComponent(String(entry.idPart ?? ""))}/`,
        tags: [
          ...new Set([
            ...productTags,
            ...(entry.paused ? ["暂停供应"] : []),
            ...(product.require_login ? ["需登录"] : []),
            ...(product.warranty_info ? [String(product.warranty_info)] : []),
          ]),
        ].slice(0, 6),
        updatedAt: nowIso,
      });
    }
  }

  return { products: state.products, offers };
}

export async function fetchPublicApiProducts(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 25000,
): Promise<PublicApiProduct[]> {
  const url = `${baseUrl.replace(/\/+$/, "")}/api/products`;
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
    const record = payload as { products?: unknown; data?: { products?: unknown } } | unknown[];
    const list = Array.isArray(record)
      ? record
      : Array.isArray(record?.products)
        ? record.products
        : Array.isArray(record?.data?.products)
          ? record.data.products
          : null;
    if (!list) throw new Error(`${url} 的响应里没有商品数组（期望数组或 { products: [...] }）`);
    return list as PublicApiProduct[];
  } finally {
    clearTimeout(timer);
  }
}

export async function collectPublicProductsApi(
  source: CollectorSource,
  ctx: DatasetContext,
  options: { fetchImpl?: typeof fetch; now?: Date; timeoutMs?: number } = {},
): Promise<{ feed: Feed; stats: CollectStats }> {
  const baseUrl = source.baseUrl.replace(/\/+$/, "");
  const nowIso = (options.now ?? new Date()).toISOString();
  const rawProducts = await fetchPublicApiProducts(baseUrl, options.fetchImpl, options.timeoutMs);
  const mapped = mapPublicApiProducts(rawProducts, {
    shopId: source.id,
    shopName: source.name,
    baseUrl,
    nowIso,
    ctx,
  });

  const categoryOf = (productId: string) =>
    ctx.productCategoryById.get(productId) ?? mapped.products.find((product) => product.id === productId)?.category;
  const categories = [
    ...new Set(mapped.offers.map((offer) => categoryOf(offer.productId)).filter((id): id is string => Boolean(id))),
  ];
  const deliveryTypes = [
    ...new Set(mapped.offers.map((offer) => offer.delivery).filter((delivery) => delivery !== "unknown")),
  ];

  const feed: Feed = {
    shop: {
      id: source.id,
      name: source.name,
      domain: new URL(baseUrl).host,
      url: baseUrl,
      platform: "public-api",
      status: "active",
      categories,
      description:
        source.description ??
        `${source.name}：通过公开商品接口（/api/products）自动采集（${rawProducts.length} 个商品条目）。`,
      tags: ["自动采集", "公开商品接口"],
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

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { loadSources, feedOutputPath, writeFeed } = await import("./dujiao");
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const value = (name: string) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };

  let source: CollectorSource | undefined;
  const sourceId = value("--source");
  if (sourceId) {
    source = loadSources().find((item) => item.id === sourceId);
    if (!source) {
      console.error(`registry 中没有 id 为 "${sourceId}" 的来源，请检查 config/collector-sources.json`);
      process.exit(1);
    }
  } else if (value("--url")) {
    const baseUrl = value("--url")!;
    let host = baseUrl;
    try {
      host = new URL(baseUrl).host;
    } catch {
      console.error(`--url 不是合法地址：${baseUrl}`);
      process.exit(1);
    }
    source = {
      id: value("--id") ?? host.replace(/[^a-z0-9]+/gi, "-").toLowerCase(),
      name: value("--name") ?? host,
      baseUrl,
      platform: "public-api",
    };
  }
  if (!source) {
    console.error(
      "用法：npm run collect:public -- --source <id> | --url <baseUrl> [--id <id>] [--name <名称>] [--out <path>] [--dry-run]",
    );
    process.exit(1);
  }

  const ctx = loadDatasetContext();
  const { feed, stats } = await collectPublicProductsApi(source, ctx);
  const summary =
    `「${source.name}」(${source.baseUrl})：原始商品 ${stats.rawProducts} 个 → 报价 ${stats.offers} 条` +
    `（有货 ${stats.inStockOffers} / 缺货 ${stats.outOfStockOffers} / 未知 ${stats.unknownStockOffers}），商品条目 ${stats.productEntries} 个`;
  if (dryRun) {
    console.log(`（dry-run）${summary}`);
    return;
  }
  const outPath = value("--out") ? `${process.cwd()}/${value("--out")}` : feedOutputPath(source.id);
  writeFeed(feed, outPath);
  console.log(`✓ 采集完成：${summary}`);
  console.log(`  已写入 ${outPath}`);
  console.log(`  下一步：npm run import:feed -- data/feeds/${source.id}.json`);
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === invokedPath) {
  main().catch((error: unknown) => {
    console.error(`采集失败：${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
