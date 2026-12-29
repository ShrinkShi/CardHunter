/**
 * 采集器共用：把一条原始商品标题（+ SKU 规格）解析为 CardHunter 的商品 id。
 *
 * 证据优先级：SKU 规格 > 商品标题；标题有歧义（命中多个标准商品）时只信规格；
 * 规格暗示"另一个档位"（PRO / MAX / ULTRA / TEAM / 5X / 新帐号…）但未命中标准商品时，
 * 不回退标题匹配；其余情况生成 / 复用自定义商品（x- 开头）。
 */
import {
  cleanTitle,
  hasTierMultiplier,
  hash8,
  inferCategory,
  matchAllStandardProducts,
  slugifyAscii,
  specImpliesDifferentTier,
} from "./taxonomy";
import type { DatasetContext, FeedProduct } from "./dujiao";

export interface ResolveState {
  /** 本次采集需要随 feed 输出 / 更新的商品条目（新建的自定义商品 + 品类被修正的已有自定义商品）。 */
  products: FeedProduct[];
  emittedProductIds: Set<string>;
  /** 本次采集内：小写商品名 → 自定义商品 id。 */
  customIdByTitle: Map<string, string>;
  /** 已被占用的商品 id（含已有数据集 + 本次新建）。 */
  takenIds: Set<string>;
}

export function createResolveState(ctx: DatasetContext): ResolveState {
  return {
    products: [],
    emittedProductIds: new Set(),
    customIdByTitle: new Map(),
    takenIds: new Set(ctx.existingProductIds),
  };
}

/** 档位型 SKU 的自定义商品名：保留规格后缀，标题过长时压缩主体而不是截掉规格。 */
export function composeTierTitle(rawTitle: string, spec: string): string {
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

function emitProduct(state: ResolveState, product: FeedProduct): void {
  if (state.emittedProductIds.has(product.id)) return;
  state.emittedProductIds.add(product.id);
  state.products.push(product);
}

/** 品牌词不参与"规格是否提到档位词"的判断（避免 "ChatGPT Plus" 的 chatgpt 命中任意规格）。 */
const BRAND_WORDS = new Set([
  "chatgpt", "claude", "gemini", "google", "ai", "microsoft", "apple", "openai", "anthropic", "grok", "xai",
  "cursor", "perplexity", "github", "copilot", "midjourney", "netflix", "spotify", "youtube", "disney", "office",
  "adobe", "jetbrains", "windows", "icloud", "notion", "canva", "figma", "capcut", "coursera", "grammarly", "baidu",
  "steam", "psn", "xbox", "nintendo", "google ai",
]);

/** 规格是否提到了该标准商品的档位词（如 "正价PLUS" 提到 "plus"、"team 定制" 提到 "team"）。 */
function specMentionsTierWord(spec: string, productId: string, ctx: DatasetContext): boolean {
  let productName = "";
  for (const [name, id] of ctx.existingProductNames) {
    if (id === productId) {
      productName = name;
      break;
    }
  }
  if (!productName) return false;
  const words = productName
    .toLowerCase()
    .split(/[\s/]+/)
    .filter((word) => word.length >= 2 && !BRAND_WORDS.has(word));
  const lower = spec.toLowerCase();
  return words.some((word) => lower.includes(word));
}

/**
 * 解析一条报价应归属的商品 id；必要时把新建 / 需修正品类的自定义商品写入 state.products。
 * 纯函数（不访问网络 / 文件）。
 */
export function resolveProductForOffer(params: {
  rawTitle: string;
  spec: string;
  rawFullTitle: string;
  categoryName: string;
  description: string;
  shopName: string;
  ctx: DatasetContext;
  state: ResolveState;
}): string {
  const { rawTitle, spec, rawFullTitle, categoryName, description, shopName, ctx, state } = params;

  // 0) 人工合并映射（config/product-overrides.json）：按清洗后的标题直接归入指定标准商品
  const overrides = ctx.productOverrides;
  if (overrides) {
    const titleKey = cleanTitle(rawTitle).toLowerCase();
    const fullKey = cleanTitle(rawFullTitle).toLowerCase();
    const mapped = overrides.byTitle[titleKey] ?? overrides.byTitle[fullKey];
    if (mapped && ctx.existingProductIds.has(mapped)) return mapped;
  }

  // 1) 规格能唯一确定标准商品 → 直接采用（规格是最具体的证据）
  if (spec) {
    const specMatches = matchAllStandardProducts(spec).filter((id) => ctx.existingProductIds.has(id));
    if (specMatches.length === 1) return specMatches[0];
  }

  // 2) 标题匹配：多倍档位（5X / 20X / 50X…）不归入基础档位的标准商品（如 "Gemini Ultra 5x"、"ChatGPT Pro 20x"）
  const multiplierTier = hasTierMultiplier(rawTitle) || hasTierMultiplier(spec);
  const titleMatches = matchAllStandardProducts(rawTitle).filter((id) => ctx.existingProductIds.has(id));
  if (spec) {
    // 规格暗示另一个档位（PRO / MAX / TEAM / 5X / 新帐号…）时，不回退到标题匹配
    if (!specImpliesDifferentTier(spec) && titleMatches.length === 1) {
      // 标题本身是多倍档位时，只有当规格明确提到该标准商品的档位词（如 "正价PLUS"）才归入
      if (!multiplierTier || specMentionsTierWord(spec, titleMatches[0], ctx)) return titleMatches[0];
    }
  } else if (!multiplierTier && titleMatches.length === 1) {
    return titleMatches[0];
  }

  // 3) 未匹配：生成 / 复用自定义商品（档位型商品用「标题 / 规格」作名称）
  const useFullTitle = multiplierTier || Boolean(spec && specImpliesDifferentTier(spec));
  const baseTitle =
    (useFullTitle ? composeTierTitle(rawTitle, spec) : cleanTitle(rawTitle)) || cleanTitle(rawFullTitle) || rawFullTitle;
  const key = baseTitle.toLowerCase();
  const knownId = state.customIdByTitle.get(key) ?? ctx.existingProductNames.get(key);
  // 只用标题推断品类：店铺自定义分类名（如 "gpt"）容易把无关商品带偏
  const inferred = inferCategory(rawTitle);
  const targetCategory = ctx.categoryIds.has(inferred) ? inferred : "other";
  const productEntry: FeedProduct = {
    id: "",
    name: baseTitle,
    category: targetCategory,
    aliases: [...new Set([baseTitle, rawTitle.trim()].filter(Boolean))].slice(0, 4),
    description: description || `${categoryName || "数字商品"} · 自动采集自 ${shopName}`,
    tags: ["自动采集"],
  };

  if (knownId) {
    // 人工合并映射：已存在的自定义商品被指定归入标准商品
    const mapped = ctx.productOverrides?.byCustomId[knownId];
    if (mapped && ctx.existingProductIds.has(mapped)) return mapped;
    // 已存在的自定义商品：品类与推断不一致时，随 feed 一并更新
    const currentCategory = ctx.productCategoryById.get(knownId);
    if (currentCategory && currentCategory !== targetCategory) {
      emitProduct(state, { ...productEntry, id: knownId });
    }
    return knownId;
  }

  const newId = makeCustomProductId(baseTitle, state.takenIds);
  state.customIdByTitle.set(key, newId);
  emitProduct(state, { ...productEntry, id: newId });
  return newId;
}
