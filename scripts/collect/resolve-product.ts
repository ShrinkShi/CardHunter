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

/** 商品 id → 小写商品名（来自 ctx.existingProductNames 的反向索引）。 */
function buildNameIndex(ctx: DatasetContext): Map<string, string> {
  const index = new Map<string, string>();
  for (const [name, id] of ctx.existingProductNames) {
    if (!index.has(id)) index.set(id, name);
  }
  return index;
}

/** 标准商品名里的"档位词"（去掉品牌词与单字）：ChatGPT Plus → [plus]；ChatGPT Pro 5X → [pro, 5x]。 */
function tierWordsOf(productName: string): string[] {
  return productName
    .toLowerCase()
    .split(/[\s/]+/)
    .filter((word) => word.length >= 2 && !BRAND_WORDS.has(word));
}

/** 规格里出现了多少个该标准商品的档位词（用于在多档位标题 / 多倍档位候选中消歧）。 */
function scoreTierWords(spec: string, productName: string): number {
  const lower = spec.toLowerCase();
  return tierWordsOf(productName).filter((word) => lower.includes(word)).length;
}

function pickByTierWords(candidates: string[], spec: string, names: Map<string, string>): string | null {
  if (!spec) return null;
  let best: string | null = null;
  let bestScore = 0;
  let tie = false;
  for (const id of candidates) {
    const score = scoreTierWords(spec, names.get(id) ?? "");
    if (score > bestScore) {
      bestScore = score;
      best = id;
      tie = false;
    } else if (score === bestScore && score > 0) {
      tie = true;
    }
  }
  return bestScore > 0 && !tie ? best : null;
}

/**
 * 标题含这些词时，不归入任何标准商品（生成自定义商品）：
 * - 第三方号池 / 额度包 / 加量包 / 镜像站等"服务类"商品，不是官方订阅本身；
 * - ChatGPT Free 普号 / free plan 账号；
 * - Codex 授权（RT / JSON）类商品；
 * - 定金 / 补差价 / 补款链接（标价不是真实价格）；
 * - 三合一 / 二合一 / 合集 / 组合套餐等捆绑包。
 */
const NON_STANDARD_TITLE_RE =
  /号池|號池|加量包|额度包|額度包|流量包|一次性额度|镜像站|鏡像站|chatgpt\s*\(?\s*free|chatgpt\s*free|gpt\s*普号|chatgpt\s*普号|free\s*plan|codex.{0,8}(授權|授权|rt\b|json)|补差价|補差價|补差|補差|定金|訂金|订金|补拍|補拍|补款|補款|三合一|二合一|四合一|多合一|合集|组合套餐|捆綁|捆绑/i;

/**
 * 自动把（标题 + 规格）解析为标准商品 id；无法高置信度判断时返回 null（由调用方生成自定义商品）。
 * 证据优先级：规格唯一命中 > 专属多倍档位标准商品 > 标题唯一命中 > 规格档位词消歧。
 */
export function resolveStandardProduct(
  rawTitle: string,
  spec: string,
  ctx: DatasetContext,
  names: Map<string, string>,
): string | null {
  if (NON_STANDARD_TITLE_RE.test(rawTitle)) return null;
  const exists = (id: string) => ctx.existingProductIds.has(id);
  const titleMatches = matchAllStandardProducts(rawTitle).filter(exists);
  const nameOf = (id: string) => names.get(id) ?? "";

  // 1) 规格能唯一确定标准商品 → 直接采用（规格是最具体的证据）
  if (spec) {
    const specMatches = matchAllStandardProducts(spec).filter(exists);
    if (specMatches.length === 1) return specMatches[0];
  }

  const titleHasMultiplier = hasTierMultiplier(rawTitle);

  // 2) 标题含多倍档位（5X / 20X / 50X…）
  if (titleHasMultiplier) {
    const multMatches = titleMatches.filter((id) => hasTierMultiplier(nameOf(id)));
    if (multMatches.length === 1) return multMatches[0];
    if (multMatches.length > 1) {
      const picked = pickByTierWords(multMatches, spec, names);
      if (picked) return picked;
    }
    // 没有专属多倍档位商品（或无法消歧）：用规格里的档位词在全部标题命中里消歧
    if (spec) {
      const picked = pickByTierWords(titleMatches, spec, names);
      if (picked) return picked;
      if (specImpliesDifferentTier(spec)) return null;
    }
    if (titleMatches.length === 1 && spec && scoreTierWords(spec, nameOf(titleMatches[0])) > 0) {
      return titleMatches[0];
    }
    return null;
  }

  // 3) 标题不含多倍档位，但规格暗示另一个档位（PRO / MAX / TEAM / 新帐号…）：规格没提到该商品档位词时不采用
  if (titleMatches.length === 1) {
    const id = titleMatches[0];
    if (spec && specImpliesDifferentTier(spec) && scoreTierWords(spec, nameOf(id)) === 0) return null;
    return id;
  }

  // 4) 标题命中多个标准商品（多档位标题）：用规格里的档位词消歧
  if (titleMatches.length > 1 && spec) {
    const picked = pickByTierWords(titleMatches, spec, names);
    if (picked) return picked;
  }
  return null;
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

  // 1) 标准商品解析（规格优先、多倍档位、档位词消歧；规则见 resolveStandardProduct）
  const names = buildNameIndex(ctx);
  const standardId = resolveStandardProduct(rawTitle, spec, ctx, names);
  if (standardId) return standardId;

  // 2) 未匹配：生成 / 复用自定义商品（档位型商品用「标题 / 规格」作名称）
  const useFullTitle =
    hasTierMultiplier(rawTitle) || hasTierMultiplier(spec) || Boolean(spec && specImpliesDifferentTier(spec));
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
