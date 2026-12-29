/**
 * 文本归一化与分词。
 *
 * 设计目标：
 * - 中文：按连续汉字段切成 bigram（"成品号" → 成品 / 品号），单字成段时保留单字；
 * - 拉丁字母与数字：按连续字母数字段切词并转小写（"ChatGPT-Plus" → chatgpt / plus）；
 * - 全角字符经 NFKC 归一化，标点统一视为分隔符。
 *
 * bigram 方案不依赖词典，召回稳定，适合商品标题、品牌名和中英文混排的搜索场景。
 * 同时提供带位置的分词结果，供查询期识别"意图短语"（如"哪家便宜"）使用。
 */

const CJK_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const ALNUM_RE = /[a-z0-9]/;

/** 标点与空白统一替换为空格（NFKC 之后全角标点已变为半角）。 */
const SEPARATOR_RE = /[^a-z0-9\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/g;

export interface TokenSpan {
  token: string;
  start: number;
  end: number;
}

export function normalizeText(input: string): string {
  return input.normalize("NFKC").toLowerCase().replace(SEPARATOR_RE, " ").replace(/\s+/g, " ").trim();
}

export function containsCjk(input: string): boolean {
  return CJK_RE.test(input);
}

/** 将文本切成带位置信息的 token（位置基于 normalizeText 之后的文本）。 */
export function tokenizeWithSpans(input: string): TokenSpan[] {
  const text = normalizeText(input);
  if (!text) return [];

  const tokens: TokenSpan[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (CJK_RE.test(ch)) {
      let j = i;
      while (j < text.length && CJK_RE.test(text[j])) j += 1;
      if (j - i === 1) {
        tokens.push({ token: text.slice(i, j), start: i, end: j });
      } else {
        for (let k = i; k < j - 1; k += 1) {
          tokens.push({ token: text.slice(k, k + 2), start: k, end: k + 2 });
        }
      }
      i = j;
    } else if (ALNUM_RE.test(ch)) {
      let j = i;
      while (j < text.length && ALNUM_RE.test(text[j])) j += 1;
      tokens.push({ token: text.slice(i, j), start: i, end: j });
      i = j;
    } else {
      i += 1;
    }
  }
  return tokens;
}

/** 将文本切成索引/查询 token。 */
export function tokenize(input: string): string[] {
  return tokenizeWithSpans(input).map((span) => span.token);
}

/** 去重并保持顺序。 */
export function uniqueTokens(tokens: string[]): string[] {
  return [...new Set(tokens)];
}
