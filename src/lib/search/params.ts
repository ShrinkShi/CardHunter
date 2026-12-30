import { DELIVERY_FILTER_ORDER } from "@/lib/labels";
import type { DeliveryType } from "@/lib/types";
import type { SearchRequest, SearchSort, SearchType } from "./types";

export interface SearchState {
  q: string;
  type: SearchType;
  category: string;
  shop: string;
  stock: "" | "in";
  delivery: "" | DeliveryType;
  priceMin: string;
  priceMax: string;
  sort: SearchSort;
  page: number;
  shopPage: number;
}

export const DEFAULT_SEARCH_STATE: SearchState = {
  q: "",
  type: "all",
  category: "",
  shop: "",
  stock: "",
  delivery: "",
  priceMin: "",
  priceMax: "",
  sort: "relevance",
  page: 1,
  shopPage: 1,
};

const SEARCH_TYPES: SearchType[] = ["all", "product", "shop"];
const SEARCH_SORTS: SearchSort[] = ["relevance", "price_asc", "price_desc", "offers", "updated"];
const MAX_QUERY_LENGTH = 120;

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function readParam(source: ParamSource, key: string): string | undefined {
  if (source instanceof URLSearchParams) return source.get(key) ?? undefined;
  const value = source[key];
  return Array.isArray(value) ? value[0] : value;
}

function sanitizePrice(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!/^\d{1,6}(\.\d{0,2})?$/.test(trimmed)) return "";
  return trimmed.endsWith(".") ? trimmed.slice(0, -1) : trimmed;
}

function sanitizeId(value: string | undefined): string {
  if (!value) return "";
  return value.trim().slice(0, 80);
}

function toPositiveInt(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 9999) : 1;
}

/** 把 URL 查询参数或 Next.js searchParams 对象解析成经过校验的搜索状态。 */
export function parseSearchState(source: ParamSource): SearchState {
  const type = readParam(source, "type");
  const sort = readParam(source, "sort");
  const stock = readParam(source, "stock");
  const delivery = readParam(source, "delivery");

  return {
    q: (readParam(source, "q") ?? "").trim().slice(0, MAX_QUERY_LENGTH),
    type: SEARCH_TYPES.includes(type as SearchType) ? (type as SearchType) : "all",
    category: sanitizeId(readParam(source, "category")),
    shop: sanitizeId(readParam(source, "shop")),
    stock: stock === "in" ? "in" : "",
    delivery: DELIVERY_FILTER_ORDER.includes(delivery as DeliveryType) ? (delivery as DeliveryType) : "",
    priceMin: sanitizePrice(readParam(source, "priceMin")),
    priceMax: sanitizePrice(readParam(source, "priceMax")),
    sort: SEARCH_SORTS.includes(sort as SearchSort) ? (sort as SearchSort) : "relevance",
    page: toPositiveInt(readParam(source, "page")),
    shopPage: toPositiveInt(readParam(source, "shopPage")),
  };
}

export function toSearchRequest(state: SearchState): SearchRequest {
  const priceMin = state.priceMin ? Number.parseFloat(state.priceMin) : undefined;
  const priceMax = state.priceMax ? Number.parseFloat(state.priceMax) : undefined;
  return {
    q: state.q,
    type: state.type,
    category: state.category || undefined,
    shop: state.shop || undefined,
    stock: state.stock === "in" ? "in" : undefined,
    delivery: state.delivery || undefined,
    priceMin: Number.isFinite(priceMin) ? priceMin : undefined,
    priceMax: Number.isFinite(priceMax) ? priceMax : undefined,
    sort: state.sort,
    page: state.page,
    shopPage: state.shopPage,
  };
}

/** 生成紧凑的查询参数（省略默认值），保证可分享的 URL 干净。 */
export function buildSearchParams(state: SearchState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.type !== "all") params.set("type", state.type);
  if (state.category) params.set("category", state.category);
  if (state.shop) params.set("shop", state.shop);
  if (state.stock === "in") params.set("stock", "in");
  if (state.delivery) params.set("delivery", state.delivery);
  if (state.priceMin) params.set("priceMin", state.priceMin);
  if (state.priceMax) params.set("priceMax", state.priceMax);
  if (state.sort !== "relevance") params.set("sort", state.sort);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.shopPage > 1) params.set("shopPage", String(state.shopPage));
  return params;
}

/**
 * 搜索页路径：静态导出（trailingSlash）时为 "/search/"，本地 / Node 部署为 "/search"。
 * 由 NEXT_PUBLIC_SEARCH_PATH 注入（见 scripts/build-pages.mjs）。
 */
const SEARCH_PATH = process.env.NEXT_PUBLIC_SEARCH_PATH ?? "/search";

export function buildSearchHref(state: SearchState): string {
  const query = buildSearchParams(state).toString();
  return query ? `${SEARCH_PATH}?${query}` : SEARCH_PATH;
}

export function hasActiveFilters(state: SearchState): boolean {
  return Boolean(state.category || state.shop || state.stock || state.delivery || state.priceMin || state.priceMax);
}

export function resetFilters(state: SearchState): SearchState {
  return {
    ...state,
    category: "",
    shop: "",
    stock: "",
    delivery: "",
    priceMin: "",
    priceMax: "",
    page: 1,
    shopPage: 1,
  };
}
