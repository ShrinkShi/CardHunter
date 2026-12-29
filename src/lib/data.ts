import type {
  AliasesConfig,
  Category,
  Dataset,
  DatasetMeta,
  Offer,
  Product,
  Shop,
  StockStatus,
} from "./types";

import categoriesJson from "@/data/categories.json";
import shopsJson from "@/data/shops.json";
import productsJson from "@/data/products.json";
import offersJson from "@/data/offers.json";
import aliasesJson from "@/data/aliases.json";
import metaJson from "@/data/dataset-meta.json";

export const categories = categoriesJson as Category[];
export const shops = shopsJson as unknown as Shop[];
export const products = productsJson as Product[];
export const offers = offersJson as unknown as Offer[];
export const aliases = aliasesJson as AliasesConfig;
export const meta = metaJson as DatasetMeta;

export const dataset: Dataset = { categories, shops, products, offers, aliases, meta };

export const categoryById: ReadonlyMap<string, Category> = new Map(categories.map((c) => [c.id, c]));
export const shopById: ReadonlyMap<string, Shop> = new Map(shops.map((s) => [s.id, s]));
export const productById: ReadonlyMap<string, Product> = new Map(products.map((p) => [p.id, p]));

export const offersByProduct: ReadonlyMap<string, Offer[]> = (() => {
  const map = new Map<string, Offer[]>();
  for (const offer of offers) {
    const list = map.get(offer.productId);
    if (list) list.push(offer);
    else map.set(offer.productId, [offer]);
  }
  return map;
})();

export const offersByShop: ReadonlyMap<string, Offer[]> = (() => {
  const map = new Map<string, Offer[]>();
  for (const offer of offers) {
    const list = map.get(offer.shopId);
    if (list) list.push(offer);
    else map.set(offer.shopId, [offer]);
  }
  return map;
})();

export function getCategory(id: string): Category | undefined {
  return categoryById.get(id);
}

export function getShop(id: string): Shop | undefined {
  return shopById.get(id);
}

export function getProduct(id: string): Product | undefined {
  return productById.get(id);
}

export function getOffersForProduct(productId: string): Offer[] {
  return offersByProduct.get(productId) ?? [];
}

export function getOffersForShop(shopId: string): Offer[] {
  return offersByShop.get(shopId) ?? [];
}

export function getProductsForCategory(categoryId: string): Product[] {
  return products.filter((p) => p.category === categoryId);
}

export function isInStock(status: StockStatus): boolean {
  return status === "in_stock" || status === "low_stock";
}

export interface PriceSummary {
  /** 有货（含库存紧张）报价中的最低价；没有有货报价时为 null。 */
  inStockMin: number | null;
  inStockMax: number | null;
  /** 全部报价中的最低价（含缺货/未知）。 */
  anyMin: number | null;
  anyMax: number | null;
  /** 用于展示的基准价：优先有货最低价，否则全部最低价。 */
  displayMin: number | null;
  priceBasis: "in_stock" | "any" | "none";
  inStockCount: number;
  offerCount: number;
  shopCount: number;
}

export function summarizePrices(list: Offer[]): PriceSummary {
  if (list.length === 0) {
    return {
      inStockMin: null,
      inStockMax: null,
      anyMin: null,
      anyMax: null,
      displayMin: null,
      priceBasis: "none",
      inStockCount: 0,
      offerCount: 0,
      shopCount: 0,
    };
  }
  const inStock = list.filter((o) => isInStock(o.stockStatus));
  const inStockPrices = inStock.map((o) => o.price);
  const allPrices = list.map((o) => o.price);
  const inStockMin = inStockPrices.length ? Math.min(...inStockPrices) : null;
  const inStockMax = inStockPrices.length ? Math.max(...inStockPrices) : null;
  const anyMin = Math.min(...allPrices);
  const anyMax = Math.max(...allPrices);
  return {
    inStockMin,
    inStockMax,
    anyMin,
    anyMax,
    displayMin: inStockMin ?? anyMin,
    priceBasis: inStockMin !== null ? "in_stock" : "any",
    inStockCount: inStock.length,
    offerCount: list.length,
    shopCount: new Set(list.map((o) => o.shopId)).size,
  };
}

export interface CategoryStat {
  category: Category;
  productCount: number;
  offerCount: number;
  inStockOfferCount: number;
  minPrice: number | null;
  shopCount: number;
}

export interface DatasetStats {
  shopCount: number;
  activeShopCount: number;
  productCount: number;
  offerCount: number;
  inStockOfferCount: number;
  categoryCount: number;
  lastUpdatedAt: string;
  isDemo: boolean;
  categories: CategoryStat[];
}

let statsCache: DatasetStats | null = null;

export function getDatasetStats(): DatasetStats {
  if (statsCache) return statsCache;

  const byCategory = new Map<string, Offer[]>();
  for (const offer of offers) {
    const product = productById.get(offer.productId);
    if (!product) continue;
    const list = byCategory.get(product.category);
    if (list) list.push(offer);
    else byCategory.set(product.category, [offer]);
  }

  const categoryStats: CategoryStat[] = categories.map((category) => {
    const list = byCategory.get(category.id) ?? [];
    const summary = summarizePrices(list);
    return {
      category,
      productCount: products.filter((p) => p.category === category.id).length,
      offerCount: list.length,
      inStockOfferCount: summary.inStockCount,
      minPrice: summary.displayMin,
      shopCount: summary.shopCount,
    };
  });

  const lastUpdatedAt = offers.reduce((latest, offer) => (offer.updatedAt > latest ? offer.updatedAt : latest), "");

  statsCache = {
    shopCount: shops.length,
    activeShopCount: shops.filter((s) => s.status === "active").length,
    productCount: products.length,
    offerCount: offers.length,
    inStockOfferCount: offers.filter((o) => isInStock(o.stockStatus)).length,
    categoryCount: categories.length,
    lastUpdatedAt,
    isDemo: Boolean(meta.demo),
    categories: categoryStats,
  };
  return statsCache;
}

// ---------------------------------------------------------------------------
// 展示用聚合
// ---------------------------------------------------------------------------

export interface ShopSummary {
  offerCount: number;
  inStockCount: number;
  productCount: number;
  minPrice: number | null;
  categories: Category[];
  lastUpdatedAt: string;
}

export function getShopSummary(shopId: string): ShopSummary {
  const shop = shopById.get(shopId);
  const list = getOffersForShop(shopId);
  const summary = summarizePrices(list);
  return {
    offerCount: summary.offerCount,
    inStockCount: summary.inStockCount,
    productCount: new Set(list.map((o) => o.productId)).size,
    minPrice: summary.displayMin,
    categories: (shop?.categories ?? []).map((id) => categoryById.get(id)).filter((c): c is Category => Boolean(c)),
    lastUpdatedAt: list.reduce((latest, o) => (o.updatedAt > latest ? o.updatedAt : latest), ""),
  };
}

export interface ProductSummary {
  product: Product;
  category: Category;
  summary: PriceSummary;
  offers: Offer[];
  updatedAt: string;
  isHot: boolean;
}

/** 全部商品的报价聚合，按需过滤。 */
export function getProductSummaries(filter?: (product: Product) => boolean): ProductSummary[] {
  const result: ProductSummary[] = [];
  for (const product of products) {
    if (filter && !filter(product)) continue;
    const category = categoryById.get(product.category);
    if (!category) continue;
    const list = getOffersForProduct(product.id);
    result.push({
      product,
      category,
      summary: summarizePrices(list),
      offers: list,
      updatedAt: list.reduce((latest, o) => (o.updatedAt > latest ? o.updatedAt : latest), ""),
      isHot: product.tags.includes("热门"),
    });
  }
  return result;
}

/** 首页"有货低价"：热门商品优先，其次按有货最低价升序。 */
export function getHotProductSummaries(limit = 6): ProductSummary[] {
  const list = getProductSummaries((p) => p.tags.includes("热门"));
  list.sort(
    (a, b) =>
      Number(b.summary.inStockCount > 0) - Number(a.summary.inStockCount > 0) ||
      (a.summary.displayMin ?? Number.POSITIVE_INFINITY) - (b.summary.displayMin ?? Number.POSITIVE_INFINITY),
  );
  if (list.length >= limit) return list.slice(0, limit);
  const rest = getProductSummaries((p) => !p.tags.includes("热门"))
    .filter((s) => s.summary.inStockCount > 0)
    .sort((a, b) => (a.summary.displayMin ?? 0) - (b.summary.displayMin ?? 0));
  return [...list, ...rest].slice(0, limit);
}

// 展示文案常量集中在 labels.ts，客户端组件可直接引用而不打包数据集。
export * from "./labels";
