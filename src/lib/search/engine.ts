/**
 * CardHunter 检索引擎
 *
 * 结构：
 *  1. 构建期（进程内惰性一次）：把每条报价（offer）展开成带字段权重的文档，建立倒排表；
 *     店铺（shop）单独建一份文档索引，用于"直接搜店名/描述"。
 *  2. 查询期：查询分词 → 同义词扩展 → BM25 打分（加权词频 + 文档长度归一化）→
 *     覆盖度、短语、精确商品名、库存、时效等加权 → 过滤 → 商品聚合 / 店铺聚合 → 排序分页。
 *
 * 排序目标：让"用户真正想找的商品"排在最前，同时缺货、过期、低质报价不会因为低价被推到最前。
 */
import { dataset } from "@/lib/data";
import { latestIso, timeValue } from "@/lib/format";
import { DELIVERY_SHORT_LABELS, PLATFORM_LABELS } from "@/lib/labels";
import type { Category, Dataset, DeliveryType, Offer, Product, Shop } from "@/lib/types";
import { normalizeText, tokenize, tokenizeWithSpans } from "./text";
import type {
  FacetBucket,
  OfferHit,
  ProductHit,
  SearchFacets,
  SearchRequest,
  SearchResult,
  SearchSort,
  SearchType,
  ShopHit,
} from "./types";

const BM25_K1 = 1.2;
const BM25_B = 0.75;

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;
const DEFAULT_SHOP_PAGE_SIZE = 6;
const MAX_SHOP_PAGE_SIZE = 24;

const MS_PER_DAY = 24 * 3600 * 1000;

interface Posting {
  doc: number;
  tf: number;
}

interface IndexedOffer {
  offer: Offer;
  product: Product;
  shop: Shop;
  category: Category;
  tf: Map<string, number>;
  length: number;
  /** 归一化后的可搜索文本，用于短语命中加权。 */
  searchText: string;
  /** 归一化后的标准商品名与别名，用于精确命中加权。 */
  productKeys: string[];
}

interface IndexedShop {
  shop: Shop;
  tf: Map<string, number>;
  length: number;
  searchText: string;
}

interface QueryToken {
  token: string;
  optional: boolean;
  expansions: { term: string; weight: number }[];
}

interface SearchIndex {
  offerDocs: IndexedOffer[];
  offerPostings: Map<string, Posting[]>;
  avgOfferLen: number;
  shopDocs: IndexedShop[];
  shopPostings: Map<string, Posting[]>;
  avgShopLen: number;
  aliasMap: Map<string, { term: string; weight: number }[]>;
  intentSet: Set<string>;
  /** 归一化后的意图短语（如"哪家""便宜""多少钱"），用于按位置识别查询里的意图片段。 */
  intentPhrases: string[];
}

interface Filters {
  category?: string;
  shop?: string;
  stock?: "in";
  delivery?: DeliveryType;
  priceMin?: number;
  priceMax?: number;
}

interface ScoredOffer {
  doc: IndexedOffer;
  score: number;
  coverage: number;
}

// ---------------------------------------------------------------------------
// 引擎工厂：索引与状态都在闭包内，可用任意数据集构建（测试 / 多数据集）
// ---------------------------------------------------------------------------

export interface SearchEngine {
  search(request: SearchRequest, options?: { now?: number }): SearchResult;
  suggest(query: string, limit?: number): string[];
}

export function createSearchEngine(data: Dataset): SearchEngine {
  const { offers, products, shops, categories, aliases, meta } = data;
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const productById = new Map(products.map((product) => [product.id, product]));
  const shopById = new Map(shops.map((shop) => [shop.id, shop]));
  const isInStock = (status: Offer["stockStatus"]) => status === "in_stock" || status === "low_stock";

// ---------------------------------------------------------------------------
// 索引构建
// ---------------------------------------------------------------------------

function addField(tf: Map<string, number>, text: string | undefined | null, weight: number): number {
  if (!text) return 0;
  let added = 0;
  for (const token of tokenize(text)) {
    tf.set(token, (tf.get(token) ?? 0) + weight);
    added += weight;
  }
  return added;
}

function buildAliasMap(): Map<string, { term: string; weight: number }[]> {
  const map = new Map<string, Map<string, number>>();
  for (const group of aliases.groups) {
    const singles = [
      ...new Set(
        group.terms
          .map((term) => tokenize(term))
          .filter((tokens) => tokens.length === 1)
          .map((tokens) => tokens[0]),
      ),
    ];
    for (const term of singles) {
      const bucket = map.get(term) ?? new Map<string, number>();
      for (const other of singles) {
        if (other === term) continue;
        bucket.set(other, 0.75);
      }
      map.set(term, bucket);
    }
  }
  return new Map([...map.entries()].map(([term, bucket]) => [term, [...bucket.entries()].map(([t, weight]) => ({ term: t, weight }))]));
}

function buildIndex(): SearchIndex {
  const offerDocs: IndexedOffer[] = [];
  for (const offer of offers) {
    const product = productById.get(offer.productId);
    const shop = shopById.get(offer.shopId);
    if (!product || !shop) continue;
    const category = categoryById.get(product.category);
    if (!category) continue;

    const tf = new Map<string, number>();
    let length = 0;
    length += addField(tf, product.name, 4);
    length += addField(tf, product.aliases.join(" "), 2.5);
    length += addField(tf, product.brand, 2);
    length += addField(tf, product.tags.join(" "), 1.2);
    length += addField(tf, product.description, 0.6);
    length += addField(tf, offer.title, 2.5);
    length += addField(tf, offer.tags.join(" "), 1.2);
    length += addField(tf, `${category.name} ${category.shortName} ${category.keywords.join(" ")}`, 1.2);
    length += addField(tf, category.id.replace(/-/g, " "), 0.8);
    length += addField(tf, shop.name, 1);

    offerDocs.push({
      offer,
      product,
      shop,
      category,
      tf,
      length: Math.max(1, length),
      searchText: normalizeText(
        [product.name, product.aliases.join(" "), product.brand ?? "", offer.title, offer.tags.join(" "), shop.name].join(" "),
      ),
      productKeys: [product.name, ...product.aliases].map(normalizeText).filter(Boolean),
    });
  }

  const shopDocs: IndexedShop[] = [];
  for (const shop of shops) {
    const tf = new Map<string, number>();
    let length = 0;
    length += addField(tf, shop.name, 4);
    length += addField(tf, shop.domain, 1.5);
    length += addField(tf, shop.tags.join(" "), 2);
    length += addField(tf, shop.description, 1.2);
    const shopCategories = shop.categories.map((id) => categoryById.get(id)).filter((c): c is Category => Boolean(c));
    length += addField(
      tf,
      shopCategories.map((c) => `${c.name} ${c.shortName} ${c.keywords.join(" ")}`).join(" "),
      1.5,
    );
    length += addField(tf, PLATFORM_LABELS[shop.platform] ?? "", 1.5);
    length += addField(tf, shop.riskNotes.join(" "), 0.3);

    shopDocs.push({
      shop,
      tf,
      length: Math.max(1, length),
      searchText: normalizeText(
        [shop.name, shop.domain, shop.tags.join(" "), shop.description, shopCategories.map((c) => c.name).join(" ")].join(" "),
      ),
    });
  }

  const offerPostings = new Map<string, Posting[]>();
  offerDocs.forEach((doc, index) => {
    for (const [term, tf] of doc.tf) {
      const list = offerPostings.get(term);
      if (list) list.push({ doc: index, tf });
      else offerPostings.set(term, [{ doc: index, tf }]);
    }
  });

  const shopPostings = new Map<string, Posting[]>();
  shopDocs.forEach((doc, index) => {
    for (const [term, tf] of doc.tf) {
      const list = shopPostings.get(term);
      if (list) list.push({ doc: index, tf });
      else shopPostings.set(term, [{ doc: index, tf }]);
    }
  });

  const intentSet = new Set<string>();
  const intentPhrases: string[] = [];
  for (const term of aliases.intentTerms) {
    for (const token of tokenize(term)) intentSet.add(token);
    const phrase = normalizeText(term);
    if (phrase) intentPhrases.push(phrase);
  }

  const avgOfferLen = offerDocs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, offerDocs.length);
  const avgShopLen = shopDocs.reduce((sum, d) => sum + d.length, 0) / Math.max(1, shopDocs.length);

  return {
    offerDocs,
    offerPostings,
    avgOfferLen: avgOfferLen || 1,
    shopDocs,
    shopPostings,
    avgShopLen: avgShopLen || 1,
    aliasMap: buildAliasMap(),
    intentSet,
    intentPhrases: [...new Set(intentPhrases)].sort((a, b) => b.length - a.length),
  };
}

let cachedIndex: SearchIndex | null = null;

function getIndex(): SearchIndex {
  if (!cachedIndex) cachedIndex = buildIndex();
  return cachedIndex;
}

// ---------------------------------------------------------------------------
// 打分
// ---------------------------------------------------------------------------

function buildQueryTokens(query: string, index: SearchIndex): QueryToken[] {
  const normalized = normalizeText(query);
  if (!normalized) return [];

  // 找出查询中所有意图短语的位置区间（如 "chatgpt 哪家便宜" 里的 "哪家" 与 "便宜"）
  const intentRanges: [number, number][] = [];
  for (const phrase of index.intentPhrases) {
    let from = 0;
    while (from <= normalized.length - phrase.length) {
      const at = normalized.indexOf(phrase, from);
      if (at === -1) break;
      intentRanges.push([at, at + phrase.length]);
      from = at + phrase.length;
    }
  }

  const spans = tokenizeWithSpans(normalized);
  const byToken = new Map<string, boolean>();
  for (const span of spans) {
    const overlapsIntent = intentRanges.some(([start, end]) => span.start < end && span.end > start);
    const optional = overlapsIntent || index.intentSet.has(span.token);
    // 同一 token 只要有一次出现在非意图位置，就按必选处理
    byToken.set(span.token, (byToken.get(span.token) ?? true) && optional);
  }

  return [...byToken.entries()].map(([token, optional]) => {
    const expansions: { term: string; weight: number }[] = [{ term: token, weight: 1 }];
    for (const alias of index.aliasMap.get(token) ?? []) {
      if (!expansions.some((e) => e.term === alias.term)) expansions.push(alias);
    }
    return { token, optional, expansions };
  });
}

interface DocScore {
  score: number;
  coverage: number;
  matched: boolean;
}

/**
 * 匹配规则（按查询 token 计）：
 * - 锚点：查询里第一个"非意图词" token 必须命中（全为意图词时取第一个 token）；
 * - 覆盖率：命中的查询 token 数 / 查询 token 总数，需达到 MIN_COVERAGE；
 * - 打分：BM25（字段加权词频 + 文档长度归一化）再乘以覆盖率系数。
 *
 * 这样 "claude pro" 不会召回只有 "pro" 的 Cursor Pro，
 * 而 "奈飞会员"（奈飞 / 飞会 / 会员）能通过锚点 "奈飞" + 2/3 覆盖率召回 Netflix。
 */
const MIN_COVERAGE = 0.6;

function scoreDocument(
  tf: Map<string, number>,
  length: number,
  avgLen: number,
  totalDocs: number,
  postings: Map<string, Posting[]>,
  queryTokens: QueryToken[],
): DocScore {
  if (queryTokens.length === 0) return { score: 0, coverage: 0, matched: false };

  let raw = 0;
  let matchedCount = 0;
  let anchorMatched = false;
  let anchorIndex = queryTokens.findIndex((qt) => !qt.optional);
  if (anchorIndex === -1) anchorIndex = 0;
  let requiredTotal = 0;
  for (const qt of queryTokens) if (!qt.optional) requiredTotal += 1;

  for (let i = 0; i < queryTokens.length; i += 1) {
    const qt = queryTokens[i];
    // 意图词（如"哪家""便宜""会员"）只作为弱加权信号，不影响覆盖率与锚点
    const intentWeight = qt.optional ? 0.35 : 1;
    let tokenMatched = false;
    for (const expansion of qt.expansions) {
      const f = tf.get(expansion.term) ?? 0;
      if (f <= 0) continue;
      tokenMatched = true;
      const df = postings.get(expansion.term)?.length ?? 0;
      if (df === 0) continue;
      const idf = Math.log(1 + (totalDocs - df + 0.5) / (df + 0.5));
      const norm = (f * (BM25_K1 + 1)) / (f + BM25_K1 * (1 - BM25_B + (BM25_B * length) / avgLen));
      raw += idf * norm * expansion.weight * intentWeight;
    }
    if (tokenMatched) {
      matchedCount += 1;
      if (i === anchorIndex) anchorMatched = true;
    }
  }

  // 覆盖率只统计"必选 token"；查询里全是意图词时退化为全部 token
  const coverage = requiredTotal > 0 ? matchedCount / requiredTotal : matchedCount / queryTokens.length;
  const matched = anchorMatched && coverage >= MIN_COVERAGE;

  return { score: matched ? raw * (0.4 + 0.6 * coverage) : 0, coverage, matched };
}

function boostOfferScore(base: number, doc: IndexedOffer, normalizedQuery: string, now: number): number {
  let score = base;
  if (!normalizedQuery) return score;

  // 短语命中：完整查询串出现在标题/商品名/别名里
  if (normalizedQuery.length >= 2 && doc.searchText.includes(normalizedQuery)) {
    score *= 1.2;
  }
  // 精确命中标准商品名或别名
  if (doc.productKeys.some((key) => key === normalizedQuery)) {
    score = score * 1.3 + 3;
  }

  // 库存：有货优先，缺货降权
  switch (doc.offer.stockStatus) {
    case "in_stock":
      score *= 1.06;
      break;
    case "low_stock":
      score *= 1.03;
      break;
    case "out_of_stock":
      score *= 0.82;
      break;
    default:
      break;
  }

  // 时效：近 2 天更新轻微加权
  const ageDays = (now - Date.parse(doc.offer.updatedAt)) / MS_PER_DAY;
  if (Number.isFinite(ageDays)) {
    if (ageDays <= 2) score *= 1.03;
    else if (ageDays <= 7) score *= 1.01;
  }
  if (doc.shop.featured) score *= 1.01;
  // 站内"热门"商品标记作为轻量先验，帮助品牌类查询把最受关注的款式排在前面
  if (doc.product.tags.includes("热门")) score *= 1.04;

  return score;
}

function boostShopScore(base: number, doc: IndexedShop, normalizedQuery: string, now: number): number {
  let score = base;
  if (!normalizedQuery) return score;
  if (normalizedQuery.length >= 2 && doc.searchText.includes(normalizedQuery)) score *= 1.2;
  if (normalizeText(doc.shop.name) === normalizedQuery) score = score * 1.3 + 3;
  if (doc.shop.featured) score *= 1.02;
  const ageDays = (now - Date.parse(doc.shop.lastCheckedAt)) / MS_PER_DAY;
  if (Number.isFinite(ageDays) && ageDays <= 3) score *= 1.02;
  return score;
}

// ---------------------------------------------------------------------------
// 过滤、聚合、排序
// ---------------------------------------------------------------------------

function matchesFilters(offer: Offer, product: Product, filters: Filters): boolean {
  if (filters.category && product.category !== filters.category) return false;
  if (filters.shop && offer.shopId !== filters.shop) return false;
  if (filters.stock === "in" && !isInStock(offer.stockStatus)) return false;
  if (filters.delivery && offer.delivery !== filters.delivery) return false;
  if (filters.priceMin !== undefined && offer.price < filters.priceMin) return false;
  if (filters.priceMax !== undefined && offer.price > filters.priceMax) return false;
  return true;
}

function toOfferHit(item: ScoredOffer): OfferHit {
  return {
    offer: item.doc.offer,
    shop: item.doc.shop,
    product: item.doc.product,
    score: Number(item.score.toFixed(4)),
  };
}

function buildProductHits(scored: ScoredOffer[]): ProductHit[] {
  const groups = new Map<string, { first: IndexedOffer; score: number; offers: OfferHit[] }>();

  for (const item of scored) {
    const productId = item.doc.product.id;
    let group = groups.get(productId);
    if (!group) {
      group = { first: item.doc, score: 0, offers: [] };
      groups.set(productId, group);
    }
    group.score = Math.max(group.score, item.score);
    group.offers.push(toOfferHit(item));
  }

  const hits: ProductHit[] = [];
  for (const group of groups.values()) {
    const offerHits = group.offers;
    const rawOffers = offerHits.map((o) => o.offer);
    const prices = rawOffers.map((o) => o.price);
    const inStockOffers = rawOffers.filter((o) => isInStock(o.stockStatus));
    const inStockPrices = inStockOffers.map((o) => o.price);

    const inStockMin = inStockPrices.length ? Math.min(...inStockPrices) : null;
    const inStockMax = inStockPrices.length ? Math.max(...inStockPrices) : null;
    const anyMin = prices.length ? Math.min(...prices) : null;
    const anyMax = prices.length ? Math.max(...prices) : null;

    const sortedOffers = [...offerHits].sort((a, b) => {
      const stockRank = (o: Offer) => (isInStock(o.stockStatus) ? 0 : 1);
      return (
        stockRank(a.offer) - stockRank(b.offer) ||
        a.offer.price - b.offer.price ||
        timeValue(b.offer.updatedAt) - timeValue(a.offer.updatedAt)
      );
    });

    hits.push({
      product: group.first.product,
      category: group.first.category,
      score: Number((group.score + Math.min(0.6, 0.06 * Math.max(0, offerHits.length - 1))).toFixed(4)),
      minPrice: inStockMin ?? anyMin,
      maxPrice: inStockMin !== null ? inStockMax : anyMax,
      priceBasis: inStockMin !== null ? "in_stock" : prices.length ? "any" : "none",
      offerCount: offerHits.length,
      shopCount: new Set(rawOffers.map((o) => o.shopId)).size,
      inStockCount: inStockOffers.length,
      offers: sortedOffers.slice(0, 3),
      updatedAt: latestIso(rawOffers.map((o) => o.updatedAt)),
      matchedShopIds: [...new Set(rawOffers.map((o) => o.shopId))],
    });
  }
  return hits;
}

function sortProductHits(hits: ProductHit[], sort: SearchSort): ProductHit[] {
  const sorted = [...hits];
  switch (sort) {
    case "price_asc":
      sorted.sort(
        (a, b) =>
          (a.minPrice ?? Number.POSITIVE_INFINITY) - (b.minPrice ?? Number.POSITIVE_INFINITY) || b.score - a.score,
      );
      break;
    case "price_desc":
      sorted.sort(
        (a, b) =>
          (b.minPrice ?? Number.NEGATIVE_INFINITY) - (a.minPrice ?? Number.NEGATIVE_INFINITY) || b.score - a.score,
      );
      break;
    case "offers":
      sorted.sort((a, b) => b.offerCount - a.offerCount || b.score - a.score);
      break;
    case "updated":
      sorted.sort((a, b) => timeValue(b.updatedAt) - timeValue(a.updatedAt) || b.score - a.score);
      break;
    default:
      sorted.sort(
        (a, b) =>
          b.score - a.score ||
          b.inStockCount - a.inStockCount ||
          timeValue(b.updatedAt) - timeValue(a.updatedAt) ||
          (a.minPrice ?? Number.POSITIVE_INFINITY) - (b.minPrice ?? Number.POSITIVE_INFINITY),
      );
  }
  return sorted;
}

function sortShopHits(hits: ShopHit[], sort: SearchSort): ShopHit[] {
  const sorted = [...hits];
  switch (sort) {
    case "price_asc":
      sorted.sort(
        (a, b) =>
          (a.minPrice ?? Number.POSITIVE_INFINITY) - (b.minPrice ?? Number.POSITIVE_INFINITY) || b.score - a.score,
      );
      break;
    case "price_desc":
      sorted.sort(
        (a, b) =>
          (b.minPrice ?? Number.NEGATIVE_INFINITY) - (a.minPrice ?? Number.NEGATIVE_INFINITY) || b.score - a.score,
      );
      break;
    case "offers":
      sorted.sort((a, b) => b.offerCount - a.offerCount || b.score - a.score);
      break;
    case "updated":
      sorted.sort((a, b) => timeValue(b.shop.lastCheckedAt) - timeValue(a.shop.lastCheckedAt) || b.score - a.score);
      break;
    default:
      sorted.sort(
        (a, b) =>
          b.score - a.score ||
          Number(Boolean(b.shop.featured)) - Number(Boolean(a.shop.featured)) ||
          b.inStockCount - a.inStockCount ||
          a.shop.name.localeCompare(b.shop.name, "zh-CN"),
      );
  }
  return sorted;
}

function buildFacets(list: Offer[]): SearchFacets {
  const categoryCount = new Map<string, number>();
  const shopCount = new Map<string, number>();
  const deliveryCount = new Map<string, number>();
  const stock = { inStock: 0, lowStock: 0, outOfStock: 0, unknown: 0 };
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const offer of list) {
    const product = productById.get(offer.productId);
    if (!product) continue;
    categoryCount.set(product.category, (categoryCount.get(product.category) ?? 0) + 1);
    shopCount.set(offer.shopId, (shopCount.get(offer.shopId) ?? 0) + 1);
    deliveryCount.set(offer.delivery, (deliveryCount.get(offer.delivery) ?? 0) + 1);
    if (offer.stockStatus === "in_stock") stock.inStock += 1;
    else if (offer.stockStatus === "low_stock") stock.lowStock += 1;
    else if (offer.stockStatus === "out_of_stock") stock.outOfStock += 1;
    else stock.unknown += 1;
    if (offer.price < min) min = offer.price;
    if (offer.price > max) max = offer.price;
  }

  const toBuckets = (counts: Map<string, number>, labelOf: (id: string) => string): FacetBucket[] =>
    [...counts.entries()]
      .map(([id, count]) => ({ id, label: labelOf(id), count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "zh-CN"));

  return {
    categories: toBuckets(categoryCount, (id) => categoryById.get(id)?.name ?? id),
    shops: toBuckets(shopCount, (id) => shopById.get(id)?.name ?? id),
    deliveries: toBuckets(deliveryCount, (id) => DELIVERY_SHORT_LABELS[id as DeliveryType] ?? id),
    stock,
    price: list.length ? { min, max } : null,
  };
}

function buildShopHits(params: {
  scored: ScoredOffer[];
  index: SearchIndex;
  queryTokens: QueryToken[];
  normalizedQuery: string;
  filters: Filters;
  hasQuery: boolean;
  now: number;
}): ShopHit[] {
  const { scored, index, queryTokens, normalizedQuery, filters, hasQuery, now } = params;

  // 直接命中：店铺名、域名、标签、描述
  const directScores = new Map<string, number>();
  if (hasQuery) {
    for (const doc of index.shopDocs) {
      const result = scoreDocument(
        doc.tf,
        doc.length,
        index.avgShopLen,
        index.shopDocs.length,
        index.shopPostings,
        queryTokens,
      );
      if (!result.matched) continue;
      directScores.set(doc.shop.id, boostShopScore(result.score, doc, normalizedQuery, now));
    }
  }

  // 间接命中：在售商品与查询匹配的店铺
  const derived = new Map<string, { score: number; offers: OfferHit[] }>();
  for (const item of scored) {
    const shopId = item.doc.shop.id;
    let entry = derived.get(shopId);
    if (!entry) {
      entry = { score: 0, offers: [] };
      derived.set(shopId, entry);
    }
    entry.score = Math.max(entry.score, item.score);
    entry.offers.push(toOfferHit(item));
  }

  let candidateIds: Set<string>;
  if (hasQuery) {
    candidateIds = new Set([...directScores.keys(), ...derived.keys()]);
  } else {
    const hasOfferFilters =
      Boolean(filters.category) ||
      Boolean(filters.stock) ||
      Boolean(filters.delivery) ||
      filters.priceMin !== undefined ||
      filters.priceMax !== undefined;
    candidateIds = hasOfferFilters ? new Set(derived.keys()) : new Set(shops.map((s) => s.id));
  }

  const hits: ShopHit[] = [];
  for (const shopId of candidateIds) {
    const shop = shopById.get(shopId);
    if (!shop) continue;
    if (filters.shop && shop.id !== filters.shop) continue;
    if (filters.category && !shop.categories.includes(filters.category) && !derived.has(shopId)) continue;

    const allOffers = offers.filter((o) => o.shopId === shopId);
    const inStockCount = allOffers.filter((o) => isInStock(o.stockStatus)).length;
    const pricePool = allOffers.filter((o) => isInStock(o.stockStatus));
    const minPrice = pricePool.length
      ? Math.min(...pricePool.map((o) => o.price))
      : allOffers.length
        ? Math.min(...allOffers.map((o) => o.price))
        : null;

    const directScore = directScores.get(shopId) ?? 0;
    const derivedEntry = derived.get(shopId);
    const derivedScore = derivedEntry?.score ?? 0;
    let score = Math.max(directScore, derivedScore * 0.9);
    if (directScore > 0 && derivedScore > 0) score += 0.15 * derivedScore;

    const matchedOffers = [...(derivedEntry?.offers ?? [])].sort((a, b) => {
      if (hasQuery && b.score !== a.score) return b.score - a.score;
      const stockRank = (o: Offer) => (isInStock(o.stockStatus) ? 0 : 1);
      return stockRank(a.offer) - stockRank(b.offer) || a.offer.price - b.offer.price;
    });

    hits.push({
      shop,
      score: Number(score.toFixed(4)),
      offerCount: allOffers.length,
      inStockCount,
      matchedOfferCount: derivedEntry?.offers.length ?? 0,
      productCount: new Set(allOffers.map((o) => o.productId)).size,
      minPrice,
      categories: shop.categories.map((id) => categoryById.get(id)).filter((c): c is Category => Boolean(c)),
      matchedProductIds: [...new Set((derivedEntry?.offers ?? []).map((o) => o.offer.productId))],
      topOffers: matchedOffers.slice(0, 2),
    });
  }
  return hits;
}

// ---------------------------------------------------------------------------
// 对外接口
// ---------------------------------------------------------------------------

function clampInt(value: number | undefined, min: number, max: number, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function normalizeSort(sort: SearchSort | undefined): SearchSort {
  switch (sort) {
    case "price_asc":
    case "price_desc":
    case "offers":
    case "updated":
      return sort;
    default:
      return "relevance";
  }
}

function normalizeType(type: SearchType | undefined): SearchType {
  return type === "product" || type === "shop" ? type : "all";
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function search(request: SearchRequest, options?: { now?: number }): SearchResult {
  const started = nowMs();
  const now = options?.now ?? Date.now();
  const index = getIndex();

  const query = (request.q ?? "").trim();
  const normalizedQuery = normalizeText(query);
  const type = normalizeType(request.type);
  const sort = normalizeSort(request.sort);

  const pageSize = clampInt(request.pageSize, 1, MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE);
  const shopPageSize = clampInt(request.shopPageSize, 1, MAX_SHOP_PAGE_SIZE, DEFAULT_SHOP_PAGE_SIZE);
  const productPage = clampInt(request.page, 1, Number.MAX_SAFE_INTEGER, 1);
  const shopPage = clampInt(request.shopPage, 1, Number.MAX_SAFE_INTEGER, 1);

  const filters: Filters = {
    category: request.category || undefined,
    shop: request.shop || undefined,
    stock: request.stock === "in" ? "in" : undefined,
    delivery: request.delivery || undefined,
    priceMin: Number.isFinite(request.priceMin) ? request.priceMin : undefined,
    priceMax: Number.isFinite(request.priceMax) ? request.priceMax : undefined,
  };
  if (filters.priceMin !== undefined && filters.priceMin < 0) filters.priceMin = undefined;
  if (filters.priceMax !== undefined && filters.priceMax < 0) filters.priceMax = undefined;
  if (filters.priceMin !== undefined && filters.priceMax !== undefined && filters.priceMin > filters.priceMax) {
    [filters.priceMin, filters.priceMax] = [filters.priceMax, filters.priceMin];
  }

  const queryTokens = buildQueryTokens(query, index);
  const hasQuery = queryTokens.length > 0;

  // 1) 查询级打分（不做筛选，用于 facets 与"这个查询总共能找到什么"）
  const scored: ScoredOffer[] = [];
  if (!hasQuery) {
    for (const doc of index.offerDocs) scored.push({ doc, score: 0, coverage: 0 });
  } else {
    for (const doc of index.offerDocs) {
      const result = scoreDocument(
        doc.tf,
        doc.length,
        index.avgOfferLen,
        index.offerDocs.length,
        index.offerPostings,
        queryTokens,
      );
      if (!result.matched) continue;
      scored.push({ doc, score: boostOfferScore(result.score, doc, normalizedQuery, now), coverage: result.coverage });
    }
  }

  // 2) facets 基于查询级结果（不受当前筛选影响），便于用户看到"放宽筛选后还有多少"
  const facets = buildFacets(scored.map((s) => s.doc.offer));

  // 3) 应用筛选
  const filtered = scored.filter((s) => matchesFilters(s.doc.offer, s.doc.product, filters));

  // 4) 商品聚合
  const allProducts = sortProductHits(buildProductHits(filtered), sort);
  const totalProducts = allProducts.length;
  const productsPage = allProducts.slice((productPage - 1) * pageSize, productPage * pageSize);

  // 5) 卡网聚合
  const allShops = sortShopHits(
    buildShopHits({ scored: filtered, index, queryTokens, normalizedQuery, filters, hasQuery, now }),
    sort,
  );
  const totalShops = allShops.length;
  const shopsPage = allShops.slice((shopPage - 1) * shopPageSize, shopPage * shopPageSize);

  // 6) 查询词扩展信息（调试 / 透明展示用）
  const expandedMap = new Map<string, number>();
  for (const qt of queryTokens) {
    for (const expansion of qt.expansions) {
      expandedMap.set(expansion.term, Math.max(expandedMap.get(expansion.term) ?? 0, expansion.weight));
    }
  }

  const noResults = hasQuery && totalProducts === 0 && totalShops === 0;
  const suggestions = !hasQuery ? aliases.hotKeywords : noResults ? aliases.hotKeywords.slice(0, 6) : [];

  return {
    query,
    normalizedQuery,
    tokens: queryTokens.map((t) => t.token),
    expandedTerms: [...expandedMap.entries()].map(([term, weight]) => ({ term, weight })),
    type,
    sort,
    products: type === "shop" ? [] : productsPage,
    shops: type === "product" ? [] : shopsPage,
    totalProducts: type === "shop" ? 0 : totalProducts,
    totalShops: type === "product" ? 0 : totalShops,
    counts: { products: totalProducts, shops: totalShops },
    productPage,
    shopPage,
    pageSize,
    shopPageSize,
    facets,
    tookMs: Number((nowMs() - started).toFixed(2)),
    isDemo: Boolean(meta.demo),
    suggestions,
    appliedFilters: {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.shop ? { shop: filters.shop } : {}),
      ...(filters.stock ? { stock: filters.stock } : {}),
      ...(filters.delivery ? { delivery: filters.delivery } : {}),
      ...(filters.priceMin !== undefined ? { priceMin: filters.priceMin } : {}),
      ...(filters.priceMax !== undefined ? { priceMax: filters.priceMax } : {}),
    },
  };
}

/** 搜索框自动补全：商品名 / 别名 / 店铺名 / 品类名 / 热门词。 */
function suggest(query: string, limit = 8): string[] {
  const q = normalizeText(query);
  if (!q) return aliases.hotKeywords.slice(0, limit);

  const scored: { text: string; score: number }[] = [];
  const seen = new Set<string>();
  const consider = (text: string, score: number) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    scored.push({ text, score });
  };

  for (const product of products) {
    let best = 0;
    for (const candidate of [product.name, ...product.aliases]) {
      const n = normalizeText(candidate);
      if (!n) continue;
      if (n === q) best = Math.max(best, 100);
      else if (n.startsWith(q)) best = Math.max(best, 85 - Math.min(20, n.length - q.length));
      else if (n.includes(q)) best = Math.max(best, 65 - Math.min(20, n.indexOf(q)));
      else if (q.length >= 2 && tokenize(n).some((t) => t.startsWith(q))) best = Math.max(best, 45);
    }
    if (best > 0) consider(product.name, best);
  }
  for (const keyword of aliases.hotKeywords) {
    const n = normalizeText(keyword);
    if (n.startsWith(q)) consider(keyword, 75);
    else if (n.includes(q)) consider(keyword, 55);
  }
  for (const shop of shops) {
    const n = normalizeText(shop.name);
    if (n.startsWith(q)) consider(shop.name, 58);
    else if (n.includes(q)) consider(shop.name, 42);
  }
  for (const category of categories) {
    const n = normalizeText(category.name);
    if (n.startsWith(q)) consider(category.name, 48);
    else if (n.includes(q)) consider(category.name, 36);
  }

  return scored
    .sort((a, b) => b.score - a.score || a.text.length - b.text.length)
    .slice(0, limit)
    .map((s) => s.text);
}

  return { search, suggest };
}

// ---------------------------------------------------------------------------
// 默认引擎：使用仓库数据集 src/data（进程内单例，首次调用时构建索引）
// ---------------------------------------------------------------------------

let defaultEngine: SearchEngine | null = null;

export function getDefaultEngine(): SearchEngine {
  if (!defaultEngine) defaultEngine = createSearchEngine(dataset);
  return defaultEngine;
}

export function search(request: SearchRequest, options?: { now?: number }): SearchResult {
  return getDefaultEngine().search(request, options);
}

export function suggest(query: string, limit = 8): string[] {
  return getDefaultEngine().suggest(query, limit);
}
