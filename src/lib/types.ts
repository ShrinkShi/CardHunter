/** CardHunter 数据模型：品类、卡网店铺、标准商品与报价。 */

export type DeliveryType = "auto" | "recharge" | "account" | "cdkey" | "invite" | "manual" | "unknown";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "unknown";

export type ShopPlatform = "dujiaoka" | "ldxp" | "kami" | "self-hosted" | "public-api" | "other";

export type ShopStatus = "active" | "unstable" | "offline" | "unknown";

export interface Category {
  id: string;
  name: string;
  shortName: string;
  description: string;
  keywords: string[];
}

export interface Shop {
  id: string;
  name: string;
  domain: string;
  url: string;
  platform: ShopPlatform;
  status: ShopStatus;
  categories: string[];
  description: string;
  tags: string[];
  deliveryTypes: DeliveryType[];
  paymentMethods: string[];
  contact?: {
    qq?: string;
    telegram?: string;
    group?: string;
  };
  riskNotes: string[];
  foundedAt?: string;
  lastCheckedAt: string;
  featured?: boolean;
  isDemo?: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  brand?: string;
  aliases: string[];
  description: string;
  tags: string[];
  isDemo?: boolean;
}

export interface Offer {
  id: string;
  productId: string;
  shopId: string;
  /** 原站商品标题，保留原始措辞用于核验。 */
  title: string;
  price: number;
  originalPrice?: number;
  currency: "CNY";
  /** 库存数量；null 表示商家未公开具体数量（此时以 stockStatus 为准）。 */
  stock: number | null;
  stockStatus: StockStatus;
  delivery: DeliveryType;
  minQuantity?: number;
  url: string;
  tags: string[];
  warranty?: string;
  updatedAt: string;
  firstSeenAt?: string;
  isDemo?: boolean;
}

export interface AliasGroup {
  canonical: string;
  terms: string[];
}

export interface AliasesConfig {
  groups: AliasGroup[];
  intentTerms: string[];
  hotKeywords: string[];
}

export interface DatasetMeta {
  name: string;
  version: number;
  generatedAt: string;
  demo: boolean;
  note: string;
}

export interface Dataset {
  categories: Category[];
  shops: Shop[];
  products: Product[];
  offers: Offer[];
  aliases: AliasesConfig;
  meta: DatasetMeta;
}
