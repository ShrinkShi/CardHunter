import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cleanTitle,
  inferCategory,
  inferDelivery,
  matchAllStandardProducts,
  matchStandardProduct,
  specImpliesDifferentTier,
  stripHtml,
  slugifyAscii,
  hash8,
} from "../scripts/collect/taxonomy";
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

const STANDARD_PRODUCTS: Record<string, string> = {
  "chatgpt-plus": "ai-subscription",
  "chatgpt-go": "ai-subscription",
  "chatgpt-pro": "ai-subscription",
  "claude-pro": "ai-subscription",
  "claude-api-key": "ai-api",
  netflix: "streaming",
  "microsoft-365": "software",
  "windows-11-key": "software",
  "baidu-netdisk-svip": "cloud",
};

function makeCtx(): DatasetContext {
  return {
    existingProductIds: new Set(Object.keys(STANDARD_PRODUCTS)),
    existingProductNames: new Map(),
    productCategoryById: new Map(Object.entries(STANDARD_PRODUCTS)),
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
  assert.deepEqual(matchAllStandardProducts(title), ["chatgpt-plus"]);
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
  const others = offers.filter((offer) => offer.productId !== "chatgpt-plus");
  assert.equal(others.length, 2);
  assert.notEqual(others[0]!.productId, others[1]!.productId, "不同档位规格应生成不同的自定义商品");
  assert.equal(products.length, 2);
  assert.ok(products.every((product) => product.id.startsWith("x-")));
  assert.ok(products.some((product) => product.name.includes("PRO5X")), "档位型规格的自定义商品名应包含规格");
});

test("offerCaveat：识别需资格号 / 无质保 / 下单前看说明", () => {
  assert.equal(offerCaveat("gpt plus半价号官方充值(菲律宾区)"), "需资格/搭配");
  assert.equal(offerCaveat("GPT PLUS 菲区半价代充 账号必须有单月半价资格"), "需资格/搭配");
  assert.equal(offerCaveat("Plus 成品号 印尼老哥2号牌(无质保)"), "无质保");
  assert.equal(offerCaveat("GPT 普号 未接码 | 账密带2fa 包首登其他不管"), "无质保");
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
