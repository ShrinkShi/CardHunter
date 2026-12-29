/**
 * 价格历史：每次导入（采集）时由 scripts/import-feed.ts 写入 data/history/<shopId>.json，
 * 商品页用它计算"每日有货最低价"走势与历史最低价。
 *
 * 说明：
 * - 快照只记录报价（productId / title / price / stockStatus / delivery），不记录店铺元信息；
 * - 同一天内同一店铺多次采集，只取当天最后一次快照；
 * - 某商品在快照中没有"有货"报价时，该店铺当天不参与最低价统计。
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { DeliveryType, StockStatus } from "./types";

export interface HistoryOffer {
  productId: string;
  title: string;
  price: number;
  stockStatus: StockStatus;
  delivery?: DeliveryType;
}

export interface HistorySnapshot {
  at: string;
  offers: HistoryOffer[];
}

export interface ShopHistory {
  shopId: string;
  shopName: string;
  snapshots: HistorySnapshot[];
}

export interface PricePoint {
  /** 北京时间日期 YYYY-MM-DD */
  at: string;
  minPrice: number;
  maxPrice: number;
  offerCount: number;
  shopCount: number;
}

export interface PriceHistorySummary {
  lowest: number | null;
  highest: number | null;
  first: number | null;
  latest: number | null;
  /** 最近一次相对首次的涨跌幅（百分比）；首次为 0 或缺失时为 null */
  changePct: number | null;
  pointCount: number;
}

export interface ProductPriceHistory extends PriceHistorySummary {
  productId: string;
  points: PricePoint[];
  /** 历史中出现过该商品的店铺数 */
  shopCount: number;
}

const MS_PER_DAY = 24 * 3600 * 1000;

function isInStock(status: StockStatus): boolean {
  return status === "in_stock" || status === "low_stock";
}

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 时间戳对应的北京时间日期（YYYY-MM-DD）。 */
export function shanghaiDay(time: number): string {
  return dayFormatter.format(new Date(time));
}

/**
 * 把多店铺的历史快照聚合成"每日有货最低价"序列（按北京时间自然日）。
 * 纯函数，便于测试。
 */
export function buildDailyPricePoints(
  histories: ShopHistory[],
  productId: string,
  options: { days?: number; now?: number } = {},
): PricePoint[] {
  const days = options.days ?? 30;
  const now = options.now ?? Date.now();
  const cutoff = now - days * MS_PER_DAY;

  // day -> shopId -> 当天最后一次快照里的有货价格（null 表示当天该店无有货报价）
  const byDay = new Map<string, Map<string, { at: number; price: number | null }>>();

  for (const history of histories) {
    for (const snapshot of history.snapshots) {
      const at = Date.parse(snapshot.at);
      if (Number.isNaN(at) || at < cutoff) continue;
      const offer = snapshot.offers.find((item) => item.productId === productId);
      if (!offer) continue;
      const day = shanghaiDay(at);
      const shops = byDay.get(day) ?? new Map<string, { at: number; price: number | null }>();
      const price = isInStock(offer.stockStatus) ? offer.price : null;
      const previous = shops.get(history.shopId);
      if (!previous || at > previous.at) shops.set(history.shopId, { at, price });
      byDay.set(day, shops);
    }
  }

  const points: PricePoint[] = [];
  for (const [day, shops] of [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const prices = [...shops.values()]
      .map((entry) => entry.price)
      .filter((price): price is number => price !== null && Number.isFinite(price));
    if (prices.length === 0) continue;
    points.push({
      at: day,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      offerCount: prices.length,
      shopCount: prices.length,
    });
  }
  return points;
}

/** 由每日价格点计算历史统计。纯函数。 */
export function summarizePriceHistory(points: PricePoint[]): PriceHistorySummary {
  if (points.length === 0) {
    return { lowest: null, highest: null, first: null, latest: null, changePct: null, pointCount: 0 };
  }
  const mins = points.map((point) => point.minPrice);
  const first = mins[0];
  const latest = mins[mins.length - 1];
  return {
    lowest: Math.min(...mins),
    highest: Math.max(...mins),
    first,
    latest,
    changePct: first > 0 ? Number((((latest - first) / first) * 100).toFixed(1)) : null,
    pointCount: points.length,
  };
}

// ---------------------------------------------------------------------------
// 文件读取（服务端组件 / 脚本使用）
// ---------------------------------------------------------------------------

const HISTORY_DIR = resolve(process.cwd(), "data/history");

let cachedHistories: ShopHistory[] | null = null;

/** 读取 data/history 下的全部店铺历史（进程内缓存一次）。 */
export function loadHistories(): ShopHistory[] {
  if (cachedHistories) return cachedHistories;
  const histories: ShopHistory[] = [];
  if (existsSync(HISTORY_DIR)) {
    for (const file of readdirSync(HISTORY_DIR).filter((name) => name.endsWith(".json"))) {
      try {
        const parsed = JSON.parse(readFileSync(resolve(HISTORY_DIR, file), "utf8")) as ShopHistory;
        if (parsed && Array.isArray(parsed.snapshots)) histories.push(parsed);
      } catch {
        // 单个历史文件损坏时跳过，不影响其它店铺
      }
    }
  }
  cachedHistories = histories;
  return histories;
}

/** 某个商品的近 N 天价格历史（含历史最低 / 当前 / 首次对比）。 */
export function getProductPriceHistory(
  productId: string,
  options: { days?: number; now?: number } = {},
): ProductPriceHistory {
  const histories = loadHistories();
  const points = buildDailyPricePoints(histories, productId, options);
  const summary = summarizePriceHistory(points);
  const shopIds = new Set<string>();
  for (const history of histories) {
    if (history.snapshots.some((snapshot) => snapshot.offers.some((offer) => offer.productId === productId))) {
      shopIds.add(history.shopId);
    }
  }
  return { productId, points, ...summary, shopCount: shopIds.size };
}
