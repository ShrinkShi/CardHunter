/**
 * Kami 风格发卡站（卡密类系统）公开商品接口采集器。
 *
 * 接口：`GET {baseUrl}/user/api/index/commodity?limit=100&page=N` → `{ code: 200, data: [...] }`
 * 字段：id、name、user_price / price、stock（数字，或 "充足" 等文字）、hide、status、
 *       delivery_way（0 = 自动发货）、inventory_hidden、category.name。
 * 详情页：`{baseUrl}/item/{id}`。
 *
 * 用法：
 *   npm run collect:kami -- --source kelie
 *   npm run collect:kami -- --url https://shop.example --id my-shop --name "我的卡网"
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
import { cleanTitle, hash8, inferDelivery } from "./taxonomy";

export interface KamiItem {
  id?: number | string;
  name?: string;
  price?: number | string;
  user_price?: number | string;
  stock?: number | string | null;
  hide?: number | string | boolean;
  status?: number | string;
  delivery_way?: number | string;
  inventory_hidden?: boolean | number;
  category?: { name?: string } | null;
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

/** 解析库存：数字 → 数量；"充足" 等文字或 inventory_hidden → null（数量未知，状态按上架情况）。 */
export function parseKamiStock(stock: unknown, inventoryHidden: unknown): number | null {
  if (inventoryHidden === true || Number(inventoryHidden) === 1) return null;
  if (typeof stock === "number" && Number.isFinite(stock)) return Math.max(0, Math.round(stock));
  if (typeof stock === "string") {
    const trimmed = stock.trim();
    if (!trimmed) return null;
    // 已售罄 / 缺货类文字 → 0（缺货）
    if (/已售罄|售罄|售完|缺货|缺貨|无货|無貨|下架|已下架/.test(trimmed)) return 0;
    // 充足类文字 → 数量未知（状态按上架情况）
    if (/充足|充足库存|无限|大量/.test(trimmed)) return null;
    const parsed = Number.parseFloat(trimmed);
    if (Number.isFinite(parsed)) return Math.max(0, Math.round(parsed));
  }
  return null;
}

export function resolveKamiStockStatus(
  item: KamiItem,
  stock: number | null,
): StockStatus {
  const hidden = Number(item.hide ?? 0) !== 0;
  const disabled = Number(item.status ?? 1) !== 1 || hidden;
  if (disabled) return "out_of_stock";
  if (stock === null) return "in_stock";
  if (stock <= 0) return "out_of_stock";
  if (stock <= 5) return "low_stock";
  return "in_stock";
}

/** 把 Kami 风格商品列表映射为 feed 的 products + offers。纯函数，便于单测。 */
export function mapKamiItems(
  items: KamiItem[],
  params: { shopId: string; shopName: string; baseUrl: string; nowIso: string; ctx: DatasetContext },
): { products: FeedProduct[]; offers: FeedOffer[] } {
  const { shopId, shopName, baseUrl, nowIso, ctx } = params;
  const state = createResolveState(ctx);
  const offers: FeedOffer[] = [];

  for (const item of items) {
    const rawTitle = String(item.name ?? "").trim();
    if (!rawTitle) continue;
    const title = cleanTitle(rawTitle);
    if (!title) continue;

    const price = toNumber(item.user_price) ?? toNumber(item.price);
    if (price === null || price <= 0) continue;

    const stock = parseKamiStock(item.stock, item.inventory_hidden);
    const stockStatus = resolveKamiStockStatus(item, stock);
    const disabled = stockStatus === "out_of_stock" && (Number(item.hide ?? 0) !== 0 || Number(item.status ?? 1) !== 1);
    const categoryName = String(item.category?.name ?? "").trim();
    const delivery = inferDelivery(rawTitle, Number(item.delivery_way ?? 0) === 0 ? "auto" : undefined);

    const productId = resolveProductForOffer({
      rawTitle,
      spec: "",
      rawFullTitle: rawTitle,
      categoryName,
      description: "",
      shopName,
      ctx,
      state,
    });

    offers.push({
      id: `offer-${shopId}-${hash8(`${productId}|${title}`)}`,
      productId,
      title,
      price: Math.round(price * 100) / 100,
      stock: disabled ? null : stock,
      stockStatus,
      delivery,
      url: `${baseUrl}/item/${encodeURIComponent(String(item.id ?? ""))}`,
      tags: [
        ...new Set(
          [
            categoryName,
            Number(item.delivery_way ?? 0) === 0 ? "自动发货" : "",
            Number(item.hide ?? 0) !== 0 ? "隐藏商品" : "",
          ].filter(Boolean),
        ),
      ].slice(0, 6),
      updatedAt: nowIso,
    });
  }

  return { products: state.products, offers };
}

export async function fetchKamiItems(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 25000,
  maxPages = 5,
): Promise<KamiItem[]> {
  const base = baseUrl.replace(/\/+$/, "");
  const items: KamiItem[] = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const url = `${base}/user/api/index/commodity?limit=100&page=${page}`;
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
      const data = Array.isArray(record) ? record : Array.isArray(record?.data) ? record.data : null;
      if (!data) throw new Error(`${url} 的响应里没有 data 数组，可能不是 Kami 风格公开接口`);
      items.push(...(data as KamiItem[]));
      if (data.length < 100) break;
    } finally {
      clearTimeout(timer);
    }
  }
  return items;
}

export async function collectKami(
  source: CollectorSource,
  ctx: DatasetContext,
  options: { fetchImpl?: typeof fetch; now?: Date; timeoutMs?: number } = {},
): Promise<{ feed: Feed; stats: CollectStats }> {
  const baseUrl = source.baseUrl.replace(/\/+$/, "");
  const nowIso = (options.now ?? new Date()).toISOString();
  const rawItems = await fetchKamiItems(baseUrl, options.fetchImpl, options.timeoutMs);
  const mapped = mapKamiItems(rawItems, {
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
      platform: "kami",
      status: "active",
      categories,
      description:
        source.description ??
        `${source.name}：Kami 风格卡密发卡站，商品信息通过公开商品接口（/user/api/index/commodity）自动采集（${rawItems.length} 个商品）。`,
      tags: ["自动采集", "Kami 卡密"],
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
    rawProducts: rawItems.length,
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
      platform: "kami",
    };
  }
  if (!source) {
    console.error(
      "用法：npm run collect:kami -- --source <id> | --url <baseUrl> [--id <id>] [--name <名称>] [--out <path>] [--dry-run]",
    );
    process.exit(1);
  }

  const ctx = loadDatasetContext();
  const { feed, stats } = await collectKami(source, ctx);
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
