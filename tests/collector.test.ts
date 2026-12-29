import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanTitle,
  hasTierMultiplier,
  inferCategory,
  inferDelivery,
  matchAllStandardProducts,
  matchStandardProduct,
  specImpliesDifferentTier,
  stripHtml,
  slugifyAscii,
  hash8,
} from "../scripts/collect/taxonomy";
import { collectPublicProductsApi, mapPublicApiProducts, type PublicApiProduct } from "../scripts/collect/public-products";
import { collectKami, mapKamiItems, parseKamiStock, resolveKamiStockStatus, type KamiItem } from "../scripts/collect/kami";
import { offerCaveat } from "../src/lib/caveats";
import {
  collectDujiao,
  mapDujiaoProducts,
  resolveStock,
  resolveStockStatus,
  type DatasetContext,
  type DujiaoProduct,
} from "../scripts/collect/dujiao";

const ALL_CATEGORIES = [
  "ai-subscription",
  "ai-api",
  "streaming",
  "software",
  "cloud",
  "network",
  "game",
  "account",
  "learning",
  "design",
  "other",
];

const STANDARD_PRODUCTS: Record<string, { name: string; category: string }> = {
  "chatgpt-plus": { name: "ChatGPT Plus", category: "ai-subscription" },
  "chatgpt-go": { name: "ChatGPT Go", category: "ai-subscription" },
  "chatgpt-pro": { name: "ChatGPT Pro", category: "ai-subscription" },
  "claude-pro": { name: "Claude Pro", category: "ai-subscription" },
  "claude-api-key": { name: "Claude API Key", category: "ai-api" },
  netflix: { name: "Netflix 会员", category: "streaming" },
  "microsoft-365": { name: "Microsoft 365", category: "software" },
  "windows-11-key": { name: "Windows 11 激活密钥", category: "software" },
  "baidu-netdisk-svip": { name: "百度网盘 SVIP", category: "cloud" },
  "api-relay-credit": { name: "AI API 中转额度", category: "ai-api" },
  "gemini-advanced": { name: "Google AI Pro", category: "ai-subscription" },
  "grok-supergrok": { name: "Grok SuperGrok", category: "ai-subscription" },
  "grok-plus": { name: "Grok Plus", category: "ai-subscription" },
  "grok-super": { name: "Grok Super", category: "ai-subscription" },
  "grok-ultra": { name: "Grok Ultra", category: "ai-subscription" },
  "grok-premium": { name: "Grok Premium", category: "ai-subscription" },
  "chatgpt-pro-5x": { name: "ChatGPT Pro 5X", category: "ai-subscription" },
  "chatgpt-pro-20x": { name: "ChatGPT Pro 20X", category: "ai-subscription" },
  "chatgpt-pro-50x": { name: "ChatGPT Pro 50X", category: "ai-subscription" },
  "chatgpt-codex-credits": { name: "ChatGPT Codex 额度", category: "ai-api" },
  "gemini-plus": { name: "Gemini Plus", category: "ai-subscription" },
  "gemini-ultra-5x": { name: "Gemini Ultra 5x", category: "ai-subscription" },
  "gemini-ultra-20x": { name: "Gemini Ultra 20x", category: "ai-subscription" },
  "claude-ultra": { name: "Claude Ultra", category: "ai-subscription" },
  "gmail-account": { name: "Gmail 账号", category: "account" },
  "github-copilot-pro": { name: "GitHub Copilot Pro", category: "ai-subscription" },
  "cursor-pro": { name: "Cursor Pro", category: "ai-subscription" },
};

function makeCtx(): DatasetContext {
  return {
    existingProductIds: new Set(Object.keys(STANDARD_PRODUCTS)),
    existingProductNames: new Map(Object.entries(STANDARD_PRODUCTS).map(([id, product]) => [product.name.toLowerCase(), id])),
    productCategoryById: new Map(Object.entries(STANDARD_PRODUCTS).map(([id, product]) => [id, product.category])),
    categoryIds: new Set(ALL_CATEGORIES),
  };
}

const NOW = "2026-12-29T10:00:00.000Z";

// ---------------------------------------------------------------------------
// 文本与规则
// ---------------------------------------------------------------------------

test("cleanTitle：去标签、去联系方式括号、去 emoji", () => {
  assert.equal(cleanTitle("【官方充值】 ChatGPT GO CDK"), "ChatGPT GO CDK");
  assert.equal(
    cleanTitle("GPT Plus 20美金💲纯手工代充 人工交付（有问题联系首页上方客服QQ）"),
    "GPT Plus 20美金纯手工代充 人工交付",
  );
  assert.equal(cleanTitle("  【现货】  Netflix   会员  "), "Netflix 会员");
  assert.equal(cleanTitle(""), "");
  // 尾部联系从句、尾部标签、账号说明括号
  assert.equal(cleanTitle("CLaude普号,已过KYC,(无订阅,微软邮箱)下单后联系首页上方客服QQ交付"), "CLaude普号,已过KYC");
  assert.equal(cleanTitle("GPT 5x pro 【一卡一付】"), "GPT 5x pro");
  assert.equal(cleanTitle("GPT Plus 20美金💲纯手工代充 人工交付（有问题联系首页上方客服QQ）"), "GPT Plus 20美金纯手工代充 人工交付");
  // 非营销标签（品牌 / 品类）保留文字，营销标签（官方充值 / 卡冲…）去掉
  assert.equal(cleanTitle("【Claude】过 KYC 服务（需自备链接）"), "Claude 过 KYC 服务(需自备链接)");
  assert.equal(cleanTitle("【中转站额度】"), "中转站额度");
  assert.equal(cleanTitle("【卡冲】美区 Grok Plus CDK · 1 个月"), "美区 Grok Plus CDK · 1 个月");
  assert.equal(cleanTitle("【卡冲官方充值】美区 Grok Plus CDK"), "美区 Grok Plus CDK");
  // 含价格说明（补差价）的括号保留
  assert.equal(
    cleanTitle("GPT Pro代充一个月 200$(正规冲整月质保 1150RMB 下单后补差价找客服发送订单正规卡冲)"),
    "GPT Pro代充一个月 200$(正规冲整月质保 1150RMB 下单后补差价找客服发送订单正规卡冲)",
  );
});

test("stripHtml：去标签与常见实体", () => {
  assert.equal(stripHtml("<h2>标题</h2><p>正文&nbsp;内容 &amp; 更多</p>"), "标题 正文 内容 & 更多");
  assert.equal(stripHtml("<script>alert(1)</script>安全"), "安全");
});

test("inferCategory：常见品类归类", () => {
  assert.equal(inferCategory("ChatGPT Plus 成品号"), "ai-subscription");
  assert.equal(inferCategory("Claude API Key 额度"), "ai-api");
  assert.equal(inferCategory("Netflix 会员 月卡"), "streaming");
  assert.equal(inferCategory("Office 365 家庭版"), "software");
  assert.equal(inferCategory("百度网盘 SVIP"), "cloud");
  assert.equal(inferCategory("机场订阅 月付"), "network");
  assert.equal(inferCategory("Steam 充值卡 ¥50"), "game");
  assert.equal(inferCategory("Gmail 成品号"), "account");
  assert.equal(inferCategory("Notion 会员 月卡"), "learning");
  assert.equal(inferCategory("Canva Pro 月卡"), "design");
  assert.equal(inferCategory("神秘服务 月卡"), "other");
});

test("inferDelivery：从标题推断交付方式，平台类型兜底", () => {
  assert.equal(inferDelivery("ChatGPT Plus 成品号 月卡"), "account");
  assert.equal(inferDelivery("ChatGPT Plus 代充 月卡 自己账号"), "recharge");
  assert.equal(inferDelivery("ChatGPT Plus 卡密 月卡"), "cdkey");
  assert.equal(inferDelivery("【官方充值】 ChatGPT GO CDK"), "cdkey");
  assert.equal(inferDelivery("ChatGPT Team 邀请 席位 月卡"), "invite");
  assert.equal(inferDelivery("普通商品", "auto"), "auto");
  assert.equal(inferDelivery("普通商品", "manual"), "manual");
  assert.equal(inferDelivery("普通商品", undefined), "unknown");
});

test("matchStandardProduct：高置信度匹配标准商品，无法判断时返回 null", () => {
  assert.equal(matchStandardProduct("GPT PLUS 一个月 成品号"), "chatgpt-plus");
  assert.equal(matchStandardProduct("【官方充值】 ChatGPT GO CDK"), "chatgpt-go");
  assert.equal(matchStandardProduct("GPT PRO 100美金纯手工代充"), "chatgpt-pro");
  assert.equal(matchStandardProduct("Claude Pro 代充 月卡"), "claude-pro");
  assert.equal(matchStandardProduct("Claude API Key 额度"), "claude-api-key");
  assert.equal(matchStandardProduct("Netflix 会员 成品号"), "netflix");
  assert.equal(matchStandardProduct("Office 365 家庭版"), "microsoft-365");
  assert.equal(matchStandardProduct("Windows 11 激活码"), "windows-11-key");
  assert.equal(matchStandardProduct("百度网盘 SVIP 代充"), "baidu-netdisk-svip");
  assert.equal(matchStandardProduct("神秘服务 月卡"), null);
});

test("多档位 SKU：规格暗示其它档位时不再回退到标题匹配", () => {
  const title = "ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X 一个月 正价直冲 CDK自助充值";
  assert.deepEqual(matchAllStandardProducts(title), [
    "chatgpt-pro-50x",
    "chatgpt-pro-20x",
    "chatgpt-pro-5x",
    "chatgpt-plus",
  ]);
  assert.equal(specImpliesDifferentTier("正价PRO5X"), true);
  assert.equal(specImpliesDifferentTier("新帳號(沒有帳號的可以搭配CDK一起拍)"), true);
  assert.equal(specImpliesDifferentTier("菲区"), false);
  assert.equal(specImpliesDifferentTier("开票买这个"), false);
  assert.equal(specImpliesDifferentTier("正价PLUS"), false);
});

test("mapDujiaoProducts：多档位商品按 SKU 拆到不同商品，Plus 不被 PRO 5X 拉低价格", () => {
  const ctx = makeCtx();
  const payload: DujiaoProduct[] = [
    {
      slug: "multi-tier",
      title: { "zh-CN": "ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X 一个月 正价直冲 CDK自助充值" },
      price_amount: "10",
      category: { name: { "zh-CN": "ChatGPT" } },
      fulfillment_type: "auto",
      stock_status: "in_stock",
      skus: [
        { spec_values: { "zh-CN": "新帳號(沒有帳號的可以搭配CDK一起拍)" }, price_amount: "10", auto_stock_available: 5, is_active: true },
        { spec_values: { "zh-CN": "正价PLUS" }, price_amount: "135", auto_stock_available: 5, is_active: true },
        { spec_values: { "zh-CN": "正价PRO5X" }, price_amount: "660", auto_stock_available: 5, is_active: true },
      ],
    },
  ];
  const { products, offers } = mapDujiaoProducts(payload, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });
  assert.equal(offers.length, 3);
  const plus = offers.find((offer) => offer.productId === "chatgpt-plus");
  assert.ok(plus, "正价PLUS 规格应归入 chatgpt-plus");
  assert.equal(plus!.price, 135);
  const pro5x = offers.find((offer) => offer.productId === "chatgpt-pro-5x");
  assert.ok(pro5x, "正价PRO5X 规格应归入 chatgpt-pro-5x");
  assert.equal(pro5x!.price, 660);
  const others = offers.filter((offer) => offer.productId !== "chatgpt-plus" && offer.productId !== "chatgpt-pro-5x");
  assert.equal(others.length, 1, "新帳號 SKU 应成为自定义商品");
  assert.ok(others[0]!.productId.startsWith("x-"));
  assert.equal(products.length, 1);
  assert.ok(products[0]!.name.includes("新帳號"), "档位型规格的自定义商品名应包含规格");
});

test("档位标准商品：Grok / GPT Pro 5X-20X-50X / Codex 额度 / Gemini Ultra / Claude Ultra 聚合到标准商品", () => {
  const ctx = makeCtx();
  const cases: Array<[string, string]> = [
    ["Grok Plus CDK", "grok-plus"],
    ["美区 Grok Super CDK", "grok-super"],
    ["Grok SuperGrok 月卡 成品号", "grok-supergrok"],
    ["Grok Ultra CDK", "grok-ultra"],
    ["Grok Premium CDK", "grok-premium"],
    ["GPT 5x pro", "chatgpt-pro-5x"],
    ["gpt 5x非黑冲cdk秒冲(智利区)", "chatgpt-pro-5x"],
    ["GPT 20x pro", "chatgpt-pro-20x"],
    ["ChatGPT Pro 20x 即買即用", "chatgpt-pro-20x"],
    ["GPT 50x", "chatgpt-pro-50x"],
    ["ChatGPT Codex 额度点 CDK", "chatgpt-codex-credits"],
    ["Codex 点数充值", "chatgpt-codex-credits"],
    ["Codex额度", "chatgpt-codex-credits"],
    ["Gemini Ultra 5x 20TB 一个月(质保订阅)", "gemini-ultra-5x"],
    ["Gemini Ultra 20x 30TB 一个月(质保订阅)", "gemini-ultra-20x"],
    ["Gemini Plus 正价代充一个月(质保订阅)", "gemini-plus"],
    ["Gemini Pro 正价代充一个月(质保订阅)", "gemini-advanced"],
    ["Claude 一个月Claude Ultra充值", "claude-ultra"],
  ];
  for (const [title, expected] of cases) {
    const { offers } = mapDujiaoProducts(
      [{ slug: "t", title: { "zh-CN": title }, price_amount: "99", stock_status: "in_stock", auto_stock_available: 1, fulfillment_type: "auto" }],
      { shopId: "shop-x", shopName: "测试卡网", baseUrl: "https://shop-x.com", nowIso: NOW, ctx },
    );
    assert.equal(offers[0]!.productId, expected, `标题「${title}」应归入 ${expected}`);
  }

  // 不误归：Codex 接码服务不是额度；BusinessTeam Pro5x 不是 ChatGPT Pro 5X；号池 / Free 普号 / Codex 授权不是订阅
  for (const title of [
    "短效接码 OpenAI Codex 接码",
    "BusinessTeam Pro5x支持CpaMC、Sub2api-Json",
    "codex-api 1刀/10刀/100刀不限时 PRO号池 非team free",
    "国内直连号池站 ChatGPT Plus 月会员($5/天·月享$150·在期赠Grok)兑换码",
    "ChatGPT Plus 一次性额度加量包($10总流量·用完即止·7天有效)兑换码",
    "Chatgpt Free 普号(hotmail 含快捷取件)",
    "free Codex 授權 RT & Json / outlook信箱 代RT Json 正常",
    "GPT Pro代充一个月 200$(正规冲整月质保 1150RMB 下单后补差价找客服发送订单正规卡冲)",
    "此链接为补差价专用",
    "Grok·X·Cursor 三合一订阅 Plus 月卡",
    "GitHub Copilot Max CDK",
  ]) {
    const { offers } = mapDujiaoProducts(
      [{ slug: "t", title: { "zh-CN": title }, price_amount: "9", stock_status: "in_stock", auto_stock_available: 1, fulfillment_type: "auto" }],
      { shopId: "shop-x", shopName: "测试卡网", baseUrl: "https://shop-x.com", nowIso: NOW, ctx },
    );
    assert.ok(offers[0]!.productId.startsWith("x-"), `「${title}」应保持自定义商品，实际 ${offers[0]!.productId}`);
  }
});

test("多倍档位（5X / 20X…）不归入基础档位标准商品", () => {
  assert.equal(hasTierMultiplier("正价PRO5X"), true);
  assert.equal(hasTierMultiplier("Gemini Ultra 20x"), true);
  assert.equal(hasTierMultiplier("ChatGPT Pro 100美金"), false);
  assert.equal(hasTierMultiplier("菲区"), false);

  const ctx = makeCtx();
  const payload: DujiaoProduct[] = [
    { slug: "pro20x", title: { "zh-CN": "ChatGPT Pro 20x 即買即用" }, price_amount: "1300", stock_status: "in_stock", auto_stock_available: 3, fulfillment_type: "auto" },
    { slug: "pro100", title: { "zh-CN": "ChatGPT Pro 100美金纯手工代充" }, price_amount: "780", stock_status: "in_stock", manual_stock_available: 9, fulfillment_type: "manual" },
    { slug: "gemini-ultra-5x", title: { "zh-CN": "【Gemini Ultra 5x】正价代充一个月（质保订阅）" }, price_amount: "260", stock_status: "in_stock", auto_stock_available: 4, fulfillment_type: "auto" },
    { slug: "gemini-pro", title: { "zh-CN": "【Gemini Pro】正价代充一个月（质保订阅）" }, price_amount: "180", stock_status: "in_stock", auto_stock_available: 4, fulfillment_type: "auto" },
  ];
  const { products, offers } = mapDujiaoProducts(payload, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });
  const bySlug = new Map(payload.map((product, index) => [String(product.slug), offers[index]]));
  assert.equal(bySlug.get("pro20x")!.productId, "chatgpt-pro-20x", "ChatGPT Pro 20x 应归入专属多倍档位商品，而不是 chatgpt-pro");
  assert.equal(bySlug.get("pro100")!.productId, "chatgpt-pro", "ChatGPT Pro 100美金 应归入 chatgpt-pro");
  assert.equal(bySlug.get("gemini-ultra-5x")!.productId, "gemini-ultra-5x", "Gemini Ultra 5x 应归入专属多倍档位商品，而不是 gemini-advanced");
  assert.equal(bySlug.get("gemini-pro")!.productId, "gemini-advanced", "Gemini Pro 应归入 gemini-advanced");
  assert.equal(products.length, 0, "四个标题都能归入标准商品，不应生成自定义商品");
});

test("mapPublicApiProducts：普通商品、规格组拆分、暂停/隐藏/免费商品处理", () => {
  const ctx = makeCtx();
  const payload: PublicApiProduct[] = [
    { id: 60, name: "【短效接码】OpenAI Codex 接码", price: 1.5, stock: 44, supply_paused: false, tags: [{ text: "GPT" }], warranty_info: "无售后", description: "<p>接码服务</p>" },
    { id: 61, name: "ChatGPT Plus 代充一个月·官方直充·质保订阅", price: 120, stock: 10, supply_paused: false },
    {
      id: 62,
      name: "【中转站额度】",
      price: 1,
      stock: 164,
      catalog_type: "spec_group",
      spec_group: {
        display_title: "【中转站额度】",
        specs: [
          { product_id: 63, spec_name: "1刀", price: 1, stock: 18, supply_paused: false },
          { product_id: 64, spec_name: "10刀", price: 10, stock: 0, supply_paused: true },
        ],
      },
    },
    { id: 65, name: "暂停商品", price: 9, stock: 50, supply_paused: true },
    { id: 66, name: "隐藏商品", price: 9, stock: 5, is_hidden: true },
    { id: 67, name: "免费商品", price: 0, stock: 1 },
  ];
  const { products, offers } = mapPublicApiProducts(payload, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });

  // 免费商品被跳过 → 6 条报价
  assert.equal(offers.length, 6);
  assert.deepEqual(
    offers.map((offer) => offer.title),
    [
      "短效接码 OpenAI Codex 接码",
      "ChatGPT Plus 代充一个月·官方直充·质保订阅",
      "中转站额度 / 1刀",
      "中转站额度 / 10刀",
      "暂停商品",
      "隐藏商品",
    ],
  );

  const codex = offers[0]!;
  assert.ok(codex.productId.startsWith("x-"));
  assert.equal(codex.delivery, "unknown");
  assert.equal(codex.stockStatus, "in_stock");
  assert.equal(codex.stock, 44);
  assert.equal(codex.url, "https://shop-x.com/products/60/");
  assert.ok(codex.tags.includes("GPT") && codex.tags.includes("无售后"));
  assert.ok(products.some((product) => product.id === codex.productId && product.category === "ai-subscription"));

  const plus = offers[1]!;
  assert.equal(plus.productId, "chatgpt-plus");
  assert.equal(plus.delivery, "recharge");
  assert.equal(plus.price, 120);

  // 规格组：每个规格一条报价，各自指向规格 product_id 的详情页
  const spec1 = offers[2]!;
  assert.equal(spec1.productId, "api-relay-credit");
  assert.equal(spec1.price, 1);
  assert.equal(spec1.stock, 18);
  assert.equal(spec1.url, "https://shop-x.com/products/63/");
  const spec2 = offers[3]!;
  assert.equal(spec2.productId, "api-relay-credit");
  assert.equal(spec2.stockStatus, "out_of_stock");
  assert.equal(spec2.stock, null);
  assert.ok(spec2.tags.includes("暂停供应"));

  // 暂停 / 隐藏商品：缺货且数量不可信
  for (const offer of offers.slice(4)) {
    assert.equal(offer.stockStatus, "out_of_stock");
    assert.equal(offer.stock, null);
  }
  assert.ok(offers[4]!.tags.includes("暂停供应"));
});

test("collectPublicProductsApi：解析数组 / { products } / { data: { products } } 三种响应", async () => {
  const body = JSON.stringify([{ id: 1, name: "ChatGPT Plus 代充 月卡", price: 99, stock: 5 }]);
  const fakeFetch = (async () => new Response(body, { status: 200, headers: { "content-type": "application/json" } })) as unknown as typeof fetch;

  const { feed, stats } = await collectPublicProductsApi(
    { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "public-products" },
    makeCtx(),
    { fetchImpl: fakeFetch, now: new Date(NOW) },
  );
  assert.equal(feed.full, true);
  assert.equal(feed.shop.platform, "public-api");
  assert.equal(feed.shop.domain, "shop-x.com");
  assert.equal(feed.shop.id, "shop-x");
  assert.equal(stats.offers, 1);
  assert.equal(stats.inStockOffers, 1);
  assert.equal(feed.offers[0]!.productId, "chatgpt-plus");

  for (const wrapped of [{ products: [{ id: 1, name: "ChatGPT Plus 代充 月卡", price: 99, stock: 5 }] }, { data: { products: [{ id: 1, name: "ChatGPT Plus 代充 月卡", price: 99, stock: 5 }] } }]) {
    const wrappedFetch = (async () => new Response(JSON.stringify(wrapped), { status: 200 })) as unknown as typeof fetch;
    const result = await collectPublicProductsApi(
      { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "public-products" },
      makeCtx(),
      { fetchImpl: wrappedFetch, now: new Date(NOW) },
    );
    assert.equal(result.stats.offers, 1);
  }

  const errorFetch = (async () => new Response("blocked", { status: 403 })) as unknown as typeof fetch;
  await assert.rejects(
    () =>
      collectPublicProductsApi(
        { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "public-products" },
        makeCtx(),
        { fetchImpl: errorFetch },
      ),
    /HTTP 403/,
  );
});

test("人工合并映射（productOverrides）：byTitle / byCustomId 优先于自动规则", () => {
  const ctx = makeCtx();
  ctx.productOverrides = { byTitle: { "gpt 5x pro": "chatgpt-pro" }, byCustomId: {} };
  const { offers } = mapDujiaoProducts(
    [{ slug: "x", title: { "zh-CN": "GPT 5x pro" }, price_amount: "650", stock_status: "in_stock", auto_stock_available: 1, fulfillment_type: "auto" }],
    { shopId: "shop-x", shopName: "测试卡网", baseUrl: "https://shop-x.com", nowIso: NOW, ctx },
  );
  assert.equal(offers[0]!.productId, "chatgpt-pro", "byTitle 映射应覆盖多倍档位规则");

  const ctx2 = makeCtx();
  ctx2.existingProductIds.add("x-mystery");
  ctx2.existingProductNames.set("神秘服务", "x-mystery");
  ctx2.productCategoryById.set("x-mystery", "other");
  ctx2.productOverrides = { byTitle: {}, byCustomId: { "x-mystery": "netflix" } };
  const { offers: second } = mapDujiaoProducts(
    [{ slug: "m", title: { "zh-CN": "神秘服务" }, price_amount: "10", stock_status: "in_stock", auto_stock_available: 1, fulfillment_type: "auto" }],
    { shopId: "shop-x", shopName: "测试卡网", baseUrl: "https://shop-x.com", nowIso: NOW, ctx: ctx2 },
  );
  assert.equal(second[0]!.productId, "netflix", "byCustomId 映射应覆盖已有自定义商品");
});

test("Kami 库存解析：数字 / 文字 / 隐藏数量 / 下架", () => {
  assert.equal(parseKamiStock(41, 0), 41);
  assert.equal(parseKamiStock("充足", 0), null);
  assert.equal(parseKamiStock("已售罄", 0), 0);
  assert.equal(parseKamiStock("12", 0), 12);
  assert.equal(parseKamiStock(41, 1), null);
  assert.equal(parseKamiStock(null, 0), null);

  assert.equal(resolveKamiStockStatus({ hide: 0, status: 1 }, 41), "in_stock");
  assert.equal(resolveKamiStockStatus({ hide: 0, status: 1 }, 3), "low_stock");
  assert.equal(resolveKamiStockStatus({ hide: 0, status: 1 }, 0), "out_of_stock");
  assert.equal(resolveKamiStockStatus({ hide: 0, status: 1 }, null), "in_stock");
  assert.equal(resolveKamiStockStatus({ hide: 1, status: 1 }, 41), "out_of_stock");
  assert.equal(resolveKamiStockStatus({ hide: 0, status: 0 }, 41), "out_of_stock");
});

test("mapKamiItems：字段映射、库存文字、隐藏/下架、自定义商品", () => {
  const ctx = makeCtx();
  const items: KamiItem[] = [
    { id: 2416, name: "ChatGPT Plus成品 1个月24小时质保", user_price: 45.6, price: 45.6, stock: 41, hide: 0, status: 1, delivery_way: 0, category: { name: "GPT成品号" } },
    { id: 29, name: "【美区】2026 Gmail 2FA 【渠道二稳定抗封】", user_price: 8.6, stock: 0, hide: 0, status: 1, delivery_way: 0, category: { name: "谷歌邮箱" } },
    { id: 30, name: "【卡充】ChatGPT Plus 单月自助卡密", user_price: 115, stock: "充足", hide: 0, status: 1, delivery_way: 0 },
    { id: 7, name: "隐藏商品", user_price: 9, stock: 5, hide: 1, status: 1 },
    { id: 8, name: "下架商品", user_price: 9, stock: 5, hide: 0, status: 0 },
    { id: 9, name: "免费商品", user_price: 0, stock: 1, status: 1 },
    { id: 10, name: "神秘服务", user_price: 12, stock: 3, hide: 0, status: 1, delivery_way: 0 },
  ];
  const { products, offers } = mapKamiItems(items, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });

  assert.equal(offers.length, 6, "免费商品应被跳过");
  assert.deepEqual(
    offers.map((offer) => offer.title),
    ["ChatGPT Plus成品 1个月24小时质保", "美区 2026 Gmail 2FA", "ChatGPT Plus 单月自助卡密", "隐藏商品", "下架商品", "神秘服务"],
  );

  const [plus, gmail, cdk, hidden, offline, mystery] = offers;
  assert.equal(plus!.productId, "chatgpt-plus");
  assert.equal(plus!.price, 45.6);
  assert.equal(plus!.stock, 41);
  assert.equal(plus!.stockStatus, "in_stock");
  assert.equal(plus!.url, "https://shop-x.com/item/2416");
  assert.ok(plus!.tags.includes("自动发货") && plus!.tags.includes("GPT成品号"));

  assert.equal(gmail!.productId, "gmail-account");
  assert.equal(gmail!.stockStatus, "out_of_stock");
  assert.equal(gmail!.stock, 0);

  // "充足" → 数量未知但状态有货；标题含"卡密" → cdkey
  assert.equal(cdk!.productId, "chatgpt-plus");
  assert.equal(cdk!.stock, null);
  assert.equal(cdk!.stockStatus, "in_stock");
  assert.equal(cdk!.delivery, "cdkey");

  for (const offer of [hidden!, offline!]) {
    assert.equal(offer.stockStatus, "out_of_stock");
    assert.equal(offer.stock, null);
  }
  assert.ok(hidden!.tags.includes("隐藏商品"));

  assert.ok(mystery!.productId.startsWith("x-"));
  assert.equal(mystery!.stockStatus, "low_stock");
  // 隐藏商品 / 下架商品 / 神秘服务 无法匹配标准商品 → 3 个自定义商品
  assert.equal(products.length, 3);
  assert.deepEqual(
    products.map((product) => product.name).sort(),
    ["下架商品", "神秘服务", "隐藏商品"].sort(),
  );
});

test("collectKami：分页抓取与 feed 生成（注入假 fetch）", async () => {
  const page1 = Array.from({ length: 100 }, (_, index) => ({
    id: index + 1,
    name: index === 0 ? "ChatGPT Plus 代充 月卡" : `神秘服务 ${index + 1}`,
    user_price: 10 + index,
    stock: 20,
    hide: 0,
    status: 1,
    delivery_way: 0,
  }));
  const page2 = [{ id: 200, name: "ChatGPT Go 月卡 CDK", user_price: 33, stock: "充足", hide: 0, status: 1, delivery_way: 0 }];
  let calls = 0;
  const fakeFetch = (async (input: RequestInfo | URL) => {
    calls += 1;
    const url = String(input);
    const body = url.includes("page=1") ? { code: 200, data: page1 } : { code: 200, data: page2 };
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;

  const { feed, stats } = await collectKami(
    { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "kami" },
    makeCtx(),
    { fetchImpl: fakeFetch, now: new Date(NOW) },
  );
  assert.equal(calls, 2, "第一页满 100 条时应继续抓第二页");
  assert.equal(stats.rawProducts, 101);
  assert.equal(stats.offers, 101);
  assert.equal(feed.full, true);
  assert.equal(feed.shop.platform, "kami");
  assert.equal(feed.shop.domain, "shop-x.com");
  assert.equal(feed.offers[0]!.productId, "chatgpt-plus");
  const go = feed.offers.find((offer) => offer.productId === "chatgpt-go");
  assert.ok(go);
  assert.equal(go!.stock, null);
  assert.equal(go!.stockStatus, "in_stock");
});

test("offerCaveat：识别需资格号 / 无质保 / 下单前看说明", () => {
  assert.equal(offerCaveat("gpt plus半价号官方充值(菲律宾区)"), "需资格/搭配");
  assert.equal(offerCaveat("GPT PLUS 菲区半价代充 账号必须有单月半价资格"), "需资格/搭配");
  assert.equal(offerCaveat("Plus 成品号 印尼老哥2号牌(无质保)"), "无质保");
  assert.equal(offerCaveat("GPT 普号 未接码 | 账密带2fa 包首登其他不管"), "无质保");
  assert.equal(offerCaveat("GPT Pro代充一个月 200$(正规冲整月质保 1150RMB 下单后补差价找客服发送订单)"), "需补差价");
  assert.equal(offerCaveat("此链接为补差价专用"), "需补差价");
  assert.equal(offerCaveat("请先阅读说明再下单"), "下单前看说明");
  assert.equal(offerCaveat("ChatGPT Plus 卡密 月卡"), null);
  assert.equal(offerCaveat(""), null);
});

test("slugifyAscii / hash8：稳定可复现", () => {
  assert.equal(slugifyAscii("ChatGPT Plus 成品号"), "chatgpt-plus");
  assert.equal(slugifyAscii("纯中文标题"), "");
  assert.equal(hash8("神秘服务"), hash8("神秘服务"));
  assert.equal(hash8("神秘服务").length, 8);
});

// ---------------------------------------------------------------------------
// 库存解析
// ---------------------------------------------------------------------------

test("resolveStock / resolveStockStatus：合并 SKU 与商品级库存，隐藏数量时以状态为准", () => {
  const product = { stock_quantity_hidden: false, stock_status: "in_stock", auto_stock_available: 10 };
  assert.equal(resolveStock({ auto_stock_available: 3, manual_stock_available: 2 }, product), 5);
  assert.equal(resolveStock({ auto_stock_available: 0 }, { ...product, manual_stock_available: 100 }), 100);
  assert.equal(resolveStock(undefined, product), 10);
  assert.equal(resolveStock(undefined, { ...product, stock_quantity_hidden: true }), null);

  assert.equal(resolveStockStatus(product, { auto_stock_available: 6 }, 6), "in_stock");
  assert.equal(resolveStockStatus(product, { auto_stock_available: 5 }, 5), "low_stock");
  assert.equal(resolveStockStatus(product, { auto_stock_available: 2 }, 2), "low_stock");
  assert.equal(resolveStockStatus(product, { auto_stock_available: 0 }, 0), "out_of_stock");
  assert.equal(resolveStockStatus(product, { is_sold_out: true }, 5), "out_of_stock");
  // 隐藏数量 + 商家状态 in_stock → 有货但数量未知
  assert.equal(resolveStockStatus({ ...product, stock_quantity_hidden: true }, undefined, null), "in_stock");
  assert.equal(resolveStockStatus({ ...product, stock_quantity_hidden: true, stock_status: "low_stock" }, undefined, null), "low_stock");
  assert.equal(resolveStockStatus({ ...product, stock_status: "" }, undefined, null), "unknown");
});

// ---------------------------------------------------------------------------
// 映射
// ---------------------------------------------------------------------------

const SAMPLE_PAYLOAD: DujiaoProduct[] = [
  {
    id: 1,
    slug: "GPT",
    title: { "zh-CN": "GPT PLUS 一个月 成品号", "en-US": "" },
    description: { "zh-CN": "非黑冲 非零元试用 正规账单实付 质保一个月" },
    price_amount: "90.00",
    category: { name: { "zh-CN": "gpt ", "en-US": "" } },
    fulfillment_type: "auto",
    auto_stock_available: 72,
    stock_status: "in_stock",
    is_sold_out: false,
    stock_quantity_hidden: false,
    skus: [{ price_amount: "90.00", auto_stock_available: 72, stock_status: "in_stock", is_sold_out: false, is_active: true }],
  },
  {
    id: 2,
    slug: "chatgpt-go-cdk",
    title: { "zh-CN": "【官方充值】 ChatGPT GO CDK" },
    price_amount: "28.00",
    category: { name: { "zh-CN": "ChatGPT" } },
    fulfillment_type: "auto",
    stock_status: "in_stock",
    stock_quantity_hidden: true,
    skus: [
      { spec_values: { "zh-CN": "埃及" }, price_amount: "28.00", auto_stock_available: 1, stock_status: "in_stock", is_active: true },
      { spec_values: { "zh-CN": "菲区" }, price_amount: "34.00", auto_stock_available: 1, stock_status: "in_stock", is_active: true },
      { spec_values: { "zh-CN": "停用规格" }, price_amount: "10.00", auto_stock_available: 1, is_active: false },
    ],
  },
  {
    id: 3,
    slug: "mystery",
    title: { "zh-CN": "神秘服务 月卡" },
    description: { "zh-CN": "<b>一个无法归类的服务</b>" },
    price_amount: "12.00",
    category: { name: { "zh-CN": "其他" } },
    fulfillment_type: "manual",
    stock_status: "out_of_stock",
    is_sold_out: true,
    stock_quantity_hidden: false,
    auto_stock_available: 0,
    manual_stock_available: 0,
  },
  {
    id: 4,
    slug: "zero-price",
    title: { "zh-CN": "免费领取" },
    price_amount: "0",
    category: { name: { "zh-CN": "其他" } },
    skus: [{ price_amount: "0", is_active: true }],
  },
];

test("mapDujiaoProducts：标准商品匹配、多 SKU 拆分、自定义商品兜底、跳过无效商品", () => {
  const ctx = makeCtx();
  const { products, offers } = mapDujiaoProducts(SAMPLE_PAYLOAD, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });

  // 报价：product1 一条 + product2 两个有效 SKU + product3 一条；product4 价格为 0 被跳过
  assert.equal(offers.length, 4);
  assert.deepEqual(
    offers.map((offer) => offer.title),
    ["GPT PLUS 一个月 成品号", "ChatGPT GO CDK / 埃及", "ChatGPT GO CDK / 菲区", "神秘服务 月卡"],
  );
  assert.deepEqual(
    offers.map((offer) => offer.productId).slice(0, 3),
    ["chatgpt-plus", "chatgpt-go", "chatgpt-go"],
  );

  const [first, second, third, fourth] = offers;
  assert.equal(first!.price, 90);
  assert.equal(first!.stock, 72);
  assert.equal(first!.stockStatus, "in_stock");
  assert.equal(first!.delivery, "account");
  assert.equal(first!.url, "https://shop-x.com/products/GPT");
  assert.deepEqual(first!.tags, ["gpt", "自动发货"]);
  assert.equal(first!.updatedAt, NOW);

  // 隐藏库存数量：stock 为 null，但状态仍为 in_stock
  assert.equal(second!.stock, null);
  assert.equal(second!.stockStatus, "in_stock");
  assert.equal(second!.delivery, "cdkey");
  assert.equal(second!.price, 28);
  assert.equal(third!.price, 34);

  // 自定义商品
  assert.equal(products.length, 1);
  const custom = products[0]!;
  assert.ok(custom.id.startsWith("x-"));
  assert.equal(custom.name, "神秘服务 月卡");
  assert.equal(custom.category, "other");
  assert.equal(custom.description, "一个无法归类的服务");
  assert.equal(fourth!.productId, custom.id);
  assert.equal(fourth!.stockStatus, "out_of_stock");
  assert.equal(fourth!.stock, 0);
  assert.equal(fourth!.delivery, "manual");

  // 报价 id 稳定且唯一
  const ids = offers.map((offer) => offer.id);
  assert.equal(new Set(ids).size, ids.length);
  const again = mapDujiaoProducts(SAMPLE_PAYLOAD, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: "2027-01-01T00:00:00.000Z",
    ctx: makeCtx(),
  });
  assert.deepEqual(
    again.offers.map((offer) => offer.id),
    ids,
  );
});

test("mapDujiaoProducts：相同自定义标题在同一轮中只生成一个商品", () => {
  const ctx = makeCtx();
  const payload: DujiaoProduct[] = [
    { slug: "a", title: { "zh-CN": "神秘服务 月卡" }, price_amount: "10", skus: [{ spec_values: { "zh-CN": "A" }, price_amount: "10", is_active: true }] },
    { slug: "b", title: { "zh-CN": "神秘服务 月卡" }, price_amount: "12", skus: [{ spec_values: { "zh-CN": "B" }, price_amount: "12", is_active: true }] },
  ];
  const { products, offers } = mapDujiaoProducts(payload, {
    shopId: "shop-x",
    shopName: "测试卡网",
    baseUrl: "https://shop-x.com",
    nowIso: NOW,
    ctx,
  });
  assert.equal(products.length, 1);
  assert.equal(offers.length, 2);
  assert.equal(offers[0]!.productId, offers[1]!.productId);
});

// ---------------------------------------------------------------------------
// collectDujiao（注入假 fetch，不访问网络）
// ---------------------------------------------------------------------------

test("collectDujiao：生成店铺元信息与统计", async () => {
  const fakeFetch = (async () =>
    new Response(JSON.stringify({ status_code: 0, msg: "success", data: SAMPLE_PAYLOAD }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })) as unknown as typeof fetch;

  const { feed, stats } = await collectDujiao(
    { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com/", platform: "dujiaoka" },
    makeCtx(),
    { fetchImpl: fakeFetch, now: new Date(NOW) },
  );

  assert.equal(feed.shop.id, "shop-x");
  assert.equal(feed.shop.domain, "shop-x.com");
  assert.equal(feed.shop.url, "https://shop-x.com");
  assert.equal(feed.shop.platform, "dujiaoka");
  assert.equal(feed.shop.status, "active");
  assert.deepEqual([...feed.shop.categories].sort(), ["ai-subscription", "other"]);
  assert.deepEqual(feed.shop.deliveryTypes, ["account", "cdkey", "manual"]);
  assert.equal(feed.shop.lastCheckedAt, NOW);
  assert.ok(feed.shop.riskNotes.length > 0);

  assert.equal(stats.rawProducts, 4);
  assert.equal(stats.offers, 4);
  assert.equal(stats.productEntries, 1);
  assert.equal(stats.inStockOffers, 3);
  assert.equal(stats.outOfStockOffers, 1);
  assert.equal(stats.unknownStockOffers, 0);
});

test("collectDujiao：接口异常时抛出可读错误", async () => {
  const fakeFetch = (async () => new Response("forbidden", { status: 403 })) as unknown as typeof fetch;
  await assert.rejects(
    () =>
      collectDujiao(
        { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "dujiaoka" },
        makeCtx(),
        { fetchImpl: fakeFetch },
      ),
    /HTTP 403/,
  );

  const htmlFetch = (async () =>
    new Response("<html>not json</html>", { status: 200 })) as unknown as typeof fetch;
  await assert.rejects(
    () =>
      collectDujiao(
        { id: "shop-x", name: "测试卡网", baseUrl: "https://shop-x.com", platform: "dujiaoka" },
        makeCtx(),
        { fetchImpl: htmlFetch },
      ),
  );
});
