import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeText, tokenize, tokenizeWithSpans } from "../src/lib/search/text";

test("normalizeText：全角转半角、大小写归一、标点变空格", () => {
  assert.equal(normalizeText("ＣｈａｔＧＰＴ　Ｐｌｕｓ！"), "chatgpt plus");
  assert.equal(normalizeText("  【自动发货】ChatGPT-Plus/月卡  "), "自动发货 chatgpt plus 月卡");
  assert.equal(normalizeText("---"), "");
});

test("tokenize：中文 bigram + 英文单词", () => {
  assert.deepEqual(tokenize("ChatGPT Plus 会员"), ["chatgpt", "plus", "会员"]);
  assert.deepEqual(tokenize("百度网盘"), ["百度", "度网", "网盘"]);
  assert.deepEqual(tokenize("成品号"), ["成品", "品号"]);
  assert.deepEqual(tokenize("ChatGPT会员"), ["chatgpt", "会员"]);
});

test("tokenize：单字成段时保留单字，混合串按字母数字切词", () => {
  assert.deepEqual(tokenize("猫"), ["猫"]);
  assert.deepEqual(tokenize("gpt4o mini"), ["gpt4o", "mini"]);
  assert.deepEqual(tokenize("A"), ["a"]);
  assert.deepEqual(tokenize(""), []);
});

test("tokenizeWithSpans：位置信息可定位到意图短语", () => {
  const text = normalizeText("ChatGPT 哪家便宜");
  const spans = tokenizeWithSpans(text);
  assert.deepEqual(
    spans.map((s) => s.token),
    ["chatgpt", "哪家", "家便", "便宜"],
  );
  // "哪家" 位于 "哪家便宜" 的起始位置
  const naJia = spans.find((s) => s.token === "哪家");
  assert.ok(naJia);
  assert.equal(text.slice(naJia!.start, naJia!.end), "哪家");
});
