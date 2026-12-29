import type { Category, DeliveryType, Offer, Product, Shop } from "@/lib/types";

export type SearchType = "all" | "product" | "shop";

export type SearchSort = "relevance" | "price_asc" | "price_desc" | "offers" | "updated";

export interface SearchRequest {
  q: string;
  type?: SearchType;
  category?: string;
  shop?: string;
  /** 仅看有货（含有货与库存紧张）。 */
  stock?: "in";
  delivery?: DeliveryType;
  priceMin?: number;
  priceMax?: number;
  sort?: SearchSort;
  /** 商品结果页码，从 1 开始。 */
  page?: number;
  /** 卡网结果页码，从 1 开始。 */
  shopPage?: number;
  pageSize?: number;
  shopPageSize?: number;
}

export interface OfferHit {
  offer: Offer;
  shop: Shop;
  product: Product;
  score: number;
}

export interface ProductHit {
  product: Product;
  category: Category;
  score: number;
  /** 匹配报价中的最低价：优先有货最低价，否则全部最低价。 */
  minPrice: number | null;
  maxPrice: number | null;
  priceBasis: "in_stock" | "any" | "none";
  offerCount: number;
  shopCount: number;
  inStockCount: number;
  /** 用于列表展示的前几条报价（有货优先、价格从低到高）。 */
  offers: OfferHit[];
  updatedAt: string;
  matchedShopIds: string[];
}

export interface ShopHit {
  shop: Shop;
  score: number;
  /** 店铺在数据集中的全部报价数与有货报价数。 */
  offerCount: number;
  inStockCount: number;
  /** 与当前搜索词 + 筛选条件匹配的报价数。 */
  matchedOfferCount: number;
  productCount: number;
  minPrice: number | null;
  categories: Category[];
  matchedProductIds: string[];
  topOffers: OfferHit[];
}

export interface FacetBucket {
  id: string;
  label: string;
  count: number;
}

export interface SearchFacets {
  categories: FacetBucket[];
  shops: FacetBucket[];
  deliveries: FacetBucket[];
  stock: {
    inStock: number;
    lowStock: number;
    outOfStock: number;
    unknown: number;
  };
  price: { min: number; max: number } | null;
}

export interface SearchResult {
  query: string;
  normalizedQuery: string;
  tokens: string[];
  expandedTerms: { term: string; weight: number }[];
  type: SearchType;
  sort: SearchSort;
  products: ProductHit[];
  shops: ShopHit[];
  totalProducts: number;
  totalShops: number;
  /** 不受 type 影响的查询级计数，用于页签上的数字。 */
  counts: { products: number; shops: number };
  productPage: number;
  shopPage: number;
  pageSize: number;
  shopPageSize: number;
  facets: SearchFacets;
  tookMs: number;
  isDemo: boolean;
  /** 无结果或空查询时给出的推荐搜索词。 */
  suggestions: string[];
  appliedFilters: {
    category?: string;
    shop?: string;
    stock?: "in";
    delivery?: DeliveryType;
    priceMin?: number;
    priceMax?: number;
  };
}

export interface SuggestResult {
  query: string;
  suggestions: string[];
}

export interface DatasetOverview {
  shopCount: number;
  activeShopCount: number;
  productCount: number;
  offerCount: number;
  inStockOfferCount: number;
  categoryCount: number;
  lastUpdatedAt: string;
  isDemo: boolean;
}
