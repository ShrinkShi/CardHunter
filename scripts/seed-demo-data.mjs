/**
 * CardHunter 演示数据生成器
 *
 * 运行：node scripts/seed-demo-data.mjs
 *
 * 生成 src/data/{categories,shops,products,offers,aliases,dataset-meta}.json
 *
 * 注意：
 * - 所有演示店铺均为虚构，域名统一使用 RFC 2606 保留的 .example 后缀；
 * - 所有记录都带 isDemo: true，UI 会显示"演示数据"标记；
 * - 生成过程是确定性的（固定随机种子），重复运行结果一致。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = resolve(ROOT, "src/data");

// ---------------------------------------------------------------------------
// 确定性随机数（mulberry32）
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261229);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const randInt = (min, max) => min + Math.floor(rand() * (max - min + 1));
const chance = (p) => rand() < p;

// ---------------------------------------------------------------------------
// 品类
// ---------------------------------------------------------------------------
const CATEGORIES = [
  {
    id: "ai-subscription",
    name: "AI 订阅会员",
    shortName: "AI 订阅",
    description: "ChatGPT、Claude、Gemini、Grok、Cursor 等 AI 产品的会员订阅、代充与成品账号。",
    keywords: ["AI", "订阅", "会员", "人工智能"],
  },
  {
    id: "ai-api",
    name: "AI API 与额度",
    shortName: "AI API",
    description: "OpenAI、Claude、Gemini 等 API Key、中转额度与开发额度包。",
    keywords: ["API", "Key", "额度", "接口"],
  },
  {
    id: "streaming",
    name: "影音会员",
    shortName: "影音",
    description: "Netflix、Spotify、YouTube Premium、Disney+ 与国内视频音乐会员。",
    keywords: ["影音", "流媒体", "音乐", "视频", "会员"],
  },
  {
    id: "software",
    name: "软件授权",
    shortName: "软件",
    description: "Microsoft 365、Adobe、JetBrains、Windows 等软件授权与订阅。",
    keywords: ["软件", "授权", "激活", "正版", "办公"],
  },
  {
    id: "cloud",
    name: "网盘与云服务",
    shortName: "网盘",
    description: "百度网盘、夸克、阿里云盘、Google One、iCloud 等扩容与会员。",
    keywords: ["网盘", "云盘", "云存储", "扩容", "会员"],
  },
  {
    id: "network",
    name: "网络与加速",
    shortName: "网络",
    description: "机场订阅、Clash 节点、VPN 与网络加速服务。",
    keywords: ["网络", "代理", "加速"],
  },
  {
    id: "game",
    name: "游戏与点卡",
    shortName: "游戏",
    description: "Steam、PSN、Xbox、Nintendo 点卡与游戏 CDK。",
    keywords: ["游戏", "点卡", "CDK", "充值卡", "礼品卡"],
  },
  {
    id: "account",
    name: "成品账号与邮箱",
    shortName: "账号",
    description: "Gmail、Outlook 等邮箱账号与各类平台成品号、老号。",
    keywords: ["账号", "成品号", "邮箱", "账户"],
  },
  {
    id: "learning",
    name: "学习与效率",
    shortName: "学习",
    description: "Notion、Grammarly、Coursera、百度文库等学习与效率工具会员。",
    keywords: ["学习", "效率", "课程", "文档"],
  },
  {
    id: "design",
    name: "设计与创作",
    shortName: "设计",
    description: "Canva、Figma、Midjourney、剪映等设计与创作工具会员。",
    keywords: ["设计", "创作", "模板", "视频"],
  },
  {
    id: "other",
    name: "其他数字商品",
    shortName: "其他",
    description: "无法归入以上品类的数字商品与服务（自动归类兜底）。",
    keywords: ["其他", "杂项", "服务"],
  },
];

// ---------------------------------------------------------------------------
// 店铺（虚构演示数据）
// ---------------------------------------------------------------------------
const SHOPS = [
  {
    id: "xinghe-faka",
    name: "星河发卡",
    domain: "xinghe-faka.example",
    platform: "dujiaoka",
    status: "active",
    categories: ["ai-subscription", "ai-api", "streaming", "software", "cloud"],
    description: "综合型数字商品发卡站，覆盖 AI 订阅、影音会员、软件授权与网盘会员，主打自动发货和库存实时更新。",
    tags: ["综合", "自动发货", "老牌"],
    deliveryTypes: ["auto", "recharge", "account", "cdkey", "invite"],
    paymentMethods: ["支付宝", "微信支付", "USDT"],
    contact: { qq: "10000-0001", telegram: "@xinghe_demo", group: "星河发卡售后群（演示）" },
    riskNotes: ["部分低价商品为共享账号，下单前请确认是否独享", "大额订单建议先小额试单"],
    foundedAt: "2024-03-18",
    lastCheckedAt: "2026-12-29T08:40:00+08:00",
    featured: true,
    priceFactor: 1.0,
    salesWeight: 1.2,
  },
  {
    id: "yunshan-shop",
    name: "云杉小铺",
    domain: "yunshan-shop.example",
    platform: "ldxp",
    status: "active",
    categories: ["ai-subscription", "ai-api", "learning", "design"],
    description: "专注 AI 订阅与效率工具，提供代充、成品号与团队席位，客服响应较快，支持续费提醒。",
    tags: ["AI 订阅", "链动小铺", "人工售后"],
    deliveryTypes: ["recharge", "account", "invite", "cdkey"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0002", group: "云杉小铺售后群（演示）" },
    riskNotes: ["官方风控期可能延迟发货", "代充类商品需提供账号，请勿使用主账号密码"],
    foundedAt: "2024-09-02",
    lastCheckedAt: "2026-12-29T10:15:00+08:00",
    featured: true,
    priceFactor: 1.08,
    salesWeight: 1.0,
  },
  {
    id: "beian-card",
    name: "北岸卡网",
    domain: "beian-card.example",
    platform: "dujiaoka",
    status: "active",
    categories: ["streaming", "software", "cloud", "design"],
    description: "影音会员与软件授权为主，商品描述较完整，支持卡密自动发货与代充两种交付方式。",
    tags: ["影音会员", "软件授权", "自动发货"],
    deliveryTypes: ["auto", "recharge", "cdkey", "account"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0003", telegram: "@beian_demo" },
    riskNotes: ["影音拼车类商品存在车主跑路风险，建议按月购买"],
    foundedAt: "2024-06-11",
    lastCheckedAt: "2026-12-29T09:05:00+08:00",
    priceFactor: 0.98,
    salesWeight: 0.9,
  },
  {
    id: "moyu-digital",
    name: "墨鱼数字",
    domain: "moyu-digital.example",
    platform: "self-hosted",
    status: "active",
    categories: ["ai-api", "account", "ai-subscription", "network"],
    description: "自建站，主打 AI API 额度、成品账号与网络服务，商品按额度分档，支持批量采购。",
    tags: ["API 额度", "成品账号", "自建站"],
    deliveryTypes: ["cdkey", "account", "recharge"],
    paymentMethods: ["支付宝", "USDT"],
    contact: { telegram: "@moyu_demo", qq: "10000-0004" },
    riskNotes: ["API 额度类商品存在上游封禁风险，建议按需小额购买", "成品账号不保证长期可用"],
    foundedAt: "2024-11-20",
    lastCheckedAt: "2026-12-29T07:30:00+08:00",
    priceFactor: 0.95,
    salesWeight: 0.8,
  },
  {
    id: "qingning-vip",
    name: "青柠会员",
    domain: "qingning-vip.example",
    platform: "kami",
    status: "active",
    categories: ["streaming", "cloud", "learning"],
    description: "卡密自动发货为主，覆盖影音会员、网盘扩容与学习会员，下单后即时出码。",
    tags: ["影音", "网盘", "卡密自动发货"],
    deliveryTypes: ["auto", "cdkey", "recharge"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0005" },
    riskNotes: ["卡密一经发出不支持无理由退款", "到账时间以官方为准，通常 5 分钟内"],
    foundedAt: "2025-01-08",
    lastCheckedAt: "2026-12-29T11:00:00+08:00",
    priceFactor: 0.92,
    salesWeight: 0.85,
  },
  {
    id: "dengta-faka",
    name: "灯塔发卡",
    domain: "dengta-faka.example",
    platform: "dujiaoka",
    status: "unstable",
    categories: ["ai-subscription", "streaming", "cloud", "game", "software"],
    description: "低价综合发卡站，品类多、价格低，但库存同步和发货稳定性一般，近期有缺货未及时更新的反馈。",
    tags: ["低价", "综合", "库存波动"],
    deliveryTypes: ["auto", "recharge", "cdkey", "account"],
    paymentMethods: ["支付宝"],
    contact: { qq: "10000-0006" },
    riskNotes: ["部分商品更新不及时，下单前请先确认库存", "近期有缺货未同步的反馈，建议小额试单"],
    foundedAt: "2025-03-27",
    lastCheckedAt: "2026-12-27T18:20:00+08:00",
    featured: false,
    priceFactor: 0.84,
    salesWeight: 0.7,
  },
  {
    id: "shiguang-shop",
    name: "拾光小铺",
    domain: "shiguang-shop.example",
    platform: "ldxp",
    status: "active",
    categories: ["learning", "design", "software", "ai-subscription"],
    description: "学习与设计类工具会员为主，支持团队版邀请与年卡，适合学生和设计从业者。",
    tags: ["学习", "设计", "团队版"],
    deliveryTypes: ["invite", "account", "cdkey", "recharge"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0007", group: "拾光小铺交流群（演示）" },
    riskNotes: ["团队版邀请需使用指定邮箱", "年卡类商品请确认有效期与续费方式"],
    foundedAt: "2025-02-14",
    lastCheckedAt: "2026-12-28T21:10:00+08:00",
    priceFactor: 1.03,
    salesWeight: 0.8,
  },
  {
    id: "tiean-digital",
    name: "铁锚数字",
    domain: "tiean-digital.example",
    platform: "self-hosted",
    status: "active",
    categories: ["game", "software", "streaming"],
    description: "游戏点卡、CDK 与软件授权专营，卡密类商品为主，支持批量采购与对公结算。",
    tags: ["游戏点卡", "CDK", "批量采购"],
    deliveryTypes: ["cdkey", "auto", "recharge"],
    paymentMethods: ["支付宝", "微信支付", "USDT"],
    contact: { qq: "10000-0008", telegram: "@tiean_demo" },
    riskNotes: ["点卡类商品请确认区服与面值", "跨区商品可能受平台风控影响"],
    foundedAt: "2024-08-05",
    lastCheckedAt: "2026-12-29T06:50:00+08:00",
    priceFactor: 0.99,
    salesWeight: 0.75,
  },
  {
    id: "yuelun-card",
    name: "月轮卡网",
    domain: "yuelun-card.example",
    platform: "dujiaoka",
    status: "active",
    categories: ["cloud", "network", "streaming"],
    description: "网盘会员、机场订阅与网络服务为主，商品更新频率较高，支持自动发货。",
    tags: ["网盘", "机场订阅", "自动发货"],
    deliveryTypes: ["auto", "cdkey", "account", "recharge"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0009", telegram: "@yuelun_demo" },
    riskNotes: ["机场类服务存在跑路风险，建议月付", "网盘代充需提供手机号或账号"],
    foundedAt: "2025-04-16",
    lastCheckedAt: "2026-12-29T09:40:00+08:00",
    priceFactor: 0.94,
    salesWeight: 0.8,
  },
  {
    id: "songguo-faka",
    name: "松果发卡",
    domain: "songguo-faka.example",
    platform: "kami",
    status: "active",
    categories: ["ai-subscription", "ai-api", "learning"],
    description: "AI 订阅与 API 卡密自动发货，界面简洁，支持订单查询与自动补发。",
    tags: ["AI 订阅", "卡密", "自动发货"],
    deliveryTypes: ["cdkey", "auto", "recharge", "account"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0010" },
    riskNotes: ["卡密类商品请及时验证并保存订单号", "共享类账号请勿存放重要资料"],
    foundedAt: "2025-05-03",
    lastCheckedAt: "2026-12-29T10:55:00+08:00",
    priceFactor: 0.97,
    salesWeight: 0.85,
  },
  {
    id: "jizhou-shop",
    name: "极昼小铺",
    domain: "jizhou-shop.example",
    platform: "ldxp",
    status: "active",
    categories: ["software", "design", "learning", "ai-subscription"],
    description: "软件授权与设计工具为主，提供官方激活密钥和团队席位，支持开具电子发票（演示）。",
    tags: ["软件授权", "设计工具", "团队席位"],
    deliveryTypes: ["cdkey", "invite", "account", "recharge"],
    paymentMethods: ["支付宝", "微信支付"],
    contact: { qq: "10000-0011", group: "极昼小铺售后群（演示）" },
    riskNotes: ["密钥类商品请当场验证，过期不支持补发", "团队席位需提供邀请邮箱"],
    foundedAt: "2025-06-21",
    lastCheckedAt: "2026-12-28T20:05:00+08:00",
    priceFactor: 1.02,
    salesWeight: 0.75,
  },
  {
    id: "wudao-digital",
    name: "雾岛数字",
    domain: "wudao-digital.example",
    platform: "self-hosted",
    status: "unstable",
    categories: ["account", "ai-api", "network", "streaming"],
    description: "成品账号与 API 额度为主的自建站，商品种类较杂，近期在线率和发货速度有波动。",
    tags: ["成品账号", "API 额度", "自建站"],
    deliveryTypes: ["account", "cdkey", "recharge"],
    paymentMethods: ["支付宝", "USDT"],
    contact: { telegram: "@wudao_demo" },
    riskNotes: ["成品账号存在找回风险，建议购买后立即修改绑定信息", "近期发货速度有波动"],
    foundedAt: "2025-07-09",
    lastCheckedAt: "2026-12-26T14:30:00+08:00",
    priceFactor: 0.9,
    salesWeight: 0.6,
  },
];

// ---------------------------------------------------------------------------
// 标准商品
// demo: 仅用于生成演示报价，不会写入 products.json
// ---------------------------------------------------------------------------
const PRODUCTS = [
  // ---------------- AI 订阅会员 ----------------
  {
    id: "chatgpt-plus", name: "ChatGPT Plus", category: "ai-subscription", brand: "OpenAI",
    aliases: ["GPT Plus", "ChatGPT 会员", "Plus 会员", "chatgpt plus 订阅"],
    description: "OpenAI 的 ChatGPT Plus 订阅，支持 GPT 系列模型、联网与高级工具。",
    tags: ["AI", "订阅", "热门"],
    demo: { price: [108, 168], delivery: ["account", "recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "chatgpt-pro", name: "ChatGPT Pro", category: "ai-subscription", brand: "OpenAI",
    aliases: ["GPT Pro", "ChatGPT Pro 会员", "ChatGPT Pro 订阅"],
    description: "OpenAI 的高阶 ChatGPT Pro 订阅，包含更高额度的模型与工具使用。",
    tags: ["AI", "订阅", "高阶"],
    demo: { price: [680, 980], delivery: ["account", "recharge"], units: ["月卡"] },
  },
  {
    id: "chatgpt-team", name: "ChatGPT Team 席位", category: "ai-subscription", brand: "OpenAI",
    aliases: ["ChatGPT Team", "Team 席位", "GPT Team 会员", "ChatGPT 团队版"],
    description: "ChatGPT Team 团队版席位，通过邀请链接加入团队工作区。",
    tags: ["AI", "团队版", "席位"],
    demo: { price: [98, 158], delivery: ["invite", "recharge"], units: ["月卡"] },
  },
  {
    id: "chatgpt-go", name: "ChatGPT Go", category: "ai-subscription", brand: "OpenAI",
    aliases: ["GPT Go", "ChatGPT Go 会员", "ChatGPT 轻量版"],
    description: "ChatGPT 的轻量订阅档位，适合日常问答与轻度使用。",
    tags: ["AI", "订阅", "入门"],
    demo: { price: [38, 68], delivery: ["recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "claude-pro", name: "Claude Pro", category: "ai-subscription", brand: "Anthropic",
    aliases: ["Claude 会员", "Claude Pro 会员", "克劳德 Pro"],
    description: "Anthropic 的 Claude Pro 订阅，提供更高用量与优先访问。",
    tags: ["AI", "订阅", "热门"],
    demo: { price: [108, 168], delivery: ["account", "recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "claude-max", name: "Claude Max", category: "ai-subscription", brand: "Anthropic",
    aliases: ["Claude Max 会员", "Claude Max 订阅"],
    description: "Anthropic 的高阶 Claude Max 订阅，面向重度使用者。",
    tags: ["AI", "订阅", "高阶"],
    demo: { price: [680, 1080], delivery: ["account", "recharge"], units: ["月卡"] },
  },
  {
    id: "gemini-advanced", name: "Google AI Pro", category: "ai-subscription", brand: "Google",
    aliases: ["Gemini Advanced", "Gemini Pro", "谷歌 AI 会员", "Google AI Pro 会员"],
    description: "Google AI Pro（原 Gemini Advanced）订阅，包含 Gemini 高级模型与 Google 生态权益。",
    tags: ["AI", "订阅", "Google"],
    demo: { price: [78, 138], delivery: ["invite", "recharge", "account"], units: ["月卡"] },
  },
  {
    id: "grok-supergrok", name: "Grok SuperGrok", category: "ai-subscription", brand: "xAI",
    aliases: ["Grok 会员", "SuperGrok", "Grok Pro", "Grok 订阅"],
    description: "xAI 的 Grok 高级订阅，提供更高额度与高级功能。",
    tags: ["AI", "订阅", "xAI"],
    demo: { price: [88, 148], delivery: ["recharge", "account"], units: ["月卡"] },
  },
  {
    id: "cursor-pro", name: "Cursor Pro", category: "ai-subscription", brand: "Anysphere",
    aliases: ["Cursor 会员", "Cursor 专业版", "Cursor 订阅"],
    description: "AI 代码编辑器 Cursor 的 Pro 订阅，包含高级模型与更高补全额度。",
    tags: ["AI", "编程", "订阅"],
    demo: { price: [98, 148], delivery: ["account", "recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "perplexity-pro", name: "Perplexity Pro", category: "ai-subscription", brand: "Perplexity",
    aliases: ["Perplexity 会员", "困惑度 Pro", "Perplexity 订阅"],
    description: "AI 搜索产品 Perplexity 的 Pro 订阅，包含高级模型与无限检索。",
    tags: ["AI", "搜索", "订阅"],
    demo: { price: [68, 128], delivery: ["recharge", "account", "cdkey"], units: ["月卡"] },
  },
  {
    id: "github-copilot-pro", name: "GitHub Copilot Pro", category: "ai-subscription", brand: "GitHub",
    aliases: ["Copilot Pro", "GitHub Copilot 会员", "Copilot 订阅"],
    description: "GitHub Copilot 的 Pro 订阅，提供更高代码补全与对话额度。",
    tags: ["AI", "编程", "订阅"],
    demo: { price: [58, 98], delivery: ["recharge", "account"], units: ["月卡"] },
  },
  {
    id: "midjourney", name: "Midjourney 会员", category: "design", brand: "Midjourney",
    aliases: ["MJ 会员", "Midjourney 订阅", "Midjourney 标准版"],
    description: "AI 绘画工具 Midjourney 的会员订阅，按月提供生成额度。",
    tags: ["AI", "绘画", "设计"],
    demo: { price: [168, 268], delivery: ["account", "recharge", "invite"], units: ["月卡"] },
  },

  // ---------------- AI API 与额度 ----------------
  {
    id: "openai-api-key", name: "OpenAI API Key", category: "ai-api", brand: "OpenAI",
    aliases: ["OpenAI Key", "GPT API Key", "OpenAI 额度", "GPT API"],
    description: "OpenAI API 额度 Key，适合开发调试与轻量调用。",
    tags: ["API", "Key", "额度"],
    demo: { price: [38, 68], delivery: ["cdkey", "account"], units: ["$10 额度"] },
  },
  {
    id: "claude-api-key", name: "Claude API Key", category: "ai-api", brand: "Anthropic",
    aliases: ["Claude Key", "Claude API 额度", "Anthropic API"],
    description: "Anthropic Claude API 额度 Key，支持 Messages 接口调用。",
    tags: ["API", "Key", "额度"],
    demo: { price: [42, 75], delivery: ["cdkey", "account"], units: ["$10 额度"] },
  },
  {
    id: "gemini-api-key", name: "Gemini API Key", category: "ai-api", brand: "Google",
    aliases: ["Gemini Key", "Google AI API", "Gemini API 额度"],
    description: "Google Gemini API 额度 Key，适合多模态与文本调用。",
    tags: ["API", "Key", "额度"],
    demo: { price: [25, 55], delivery: ["cdkey", "account"], units: ["$10 额度"] },
  },
  {
    id: "deepseek-api", name: "DeepSeek API 额度", category: "ai-api", brand: "DeepSeek",
    aliases: ["DeepSeek API", "深度求索 API", "DeepSeek 余额"],
    description: "DeepSeek 官方 API 额度充值，适合国内开发者使用。",
    tags: ["API", "国产模型", "额度"],
    demo: { price: [35, 55], delivery: ["cdkey", "recharge"], units: ["¥50 额度"] },
  },
  {
    id: "api-relay-credit", name: "AI API 中转额度", category: "ai-api", brand: "多家",
    aliases: ["API 中转", "中转站额度", "API 余额", "中转 API", "API 中转站"],
    description: "第三方 AI API 中转站额度，可调用 GPT、Claude、Gemini 等模型，倍率因站而异。",
    tags: ["API", "中转", "额度"],
    demo: { price: [80, 120], delivery: ["cdkey", "account"], units: ["¥100 额度"] },
  },
  {
    id: "openrouter-credit", name: "OpenRouter 额度", category: "ai-api", brand: "OpenRouter",
    aliases: ["OpenRouter API", "OpenRouter Credit", "OpenRouter Key"],
    description: "OpenRouter 聚合 API 额度，一个 Key 调用多家模型。",
    tags: ["API", "聚合", "额度"],
    demo: { price: [55, 80], delivery: ["cdkey", "account"], units: ["$10 额度"] },
  },

  // ---------------- 影音会员 ----------------
  {
    id: "netflix", name: "Netflix 会员", category: "streaming", brand: "Netflix",
    aliases: ["奈飞", "Netflix 订阅", "奈飞会员", "Netflix 拼车"],
    description: "Netflix 流媒体会员，常见交付方式为成品号、拼车车位或代充。",
    tags: ["影音", "流媒体", "热门"],
    demo: { price: [28, 68], delivery: ["account", "recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "spotify", name: "Spotify Premium", category: "streaming", brand: "Spotify",
    aliases: ["Spotify 会员", "声田会员", "Spotify 音乐会员"],
    description: "Spotify 音乐会员，支持个人或家庭组代充与成品号。",
    tags: ["影音", "音乐", "订阅"],
    demo: { price: [18, 45], delivery: ["account", "recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "youtube-premium", name: "YouTube Premium", category: "streaming", brand: "YouTube",
    aliases: ["油管会员", "YouTube 会员", "油管 Premium", "YouTube 去广告"],
    description: "YouTube Premium 会员，包含去广告、后台播放与音乐服务。",
    tags: ["影音", "流媒体", "订阅"],
    demo: { price: [25, 55], delivery: ["account", "recharge", "invite"], units: ["月卡"] },
  },
  {
    id: "disney-plus", name: "Disney+ 会员", category: "streaming", brand: "Disney",
    aliases: ["Disney+", "迪士尼会员", "Disney Plus"],
    description: "Disney+ 流媒体会员，提供迪士尼、漫威、星战等内容。",
    tags: ["影音", "流媒体", "订阅"],
    demo: { price: [25, 55], delivery: ["account", "recharge"], units: ["月卡"] },
  },
  {
    id: "iqiyi", name: "爱奇艺 VIP", category: "streaming", brand: "爱奇艺",
    aliases: ["爱奇艺会员", "iQIYI 会员", "爱奇艺黄金会员"],
    description: "爱奇艺黄金 VIP 会员，支持手机、平板与电脑端。",
    tags: ["影音", "国内视频", "会员"],
    demo: { price: [15, 35], delivery: ["recharge", "cdkey", "account"], units: ["月卡"] },
  },
  {
    id: "tencent-video", name: "腾讯视频 VIP", category: "streaming", brand: "腾讯视频",
    aliases: ["腾讯视频会员", "腾讯 VIP", "腾讯视频超级会员"],
    description: "腾讯视频 VIP 会员，支持多端使用与热剧抢先看。",
    tags: ["影音", "国内视频", "会员"],
    demo: { price: [15, 35], delivery: ["recharge", "cdkey", "account"], units: ["月卡"] },
  },

  // ---------------- 软件授权 ----------------
  {
    id: "microsoft-365", name: "Microsoft 365", category: "software", brand: "Microsoft",
    aliases: ["Office 365", "微软 365", "M365", "Office 365 家庭版"],
    description: "Microsoft 365 订阅，包含 Word、Excel、PowerPoint 与 OneDrive 空间。",
    tags: ["软件", "办公", "订阅"],
    demo: { price: [58, 128], delivery: ["cdkey", "account", "invite"], units: ["年卡"] },
  },
  {
    id: "office-2021", name: "Office 2021 永久版", category: "software", brand: "Microsoft",
    aliases: ["Office 2021", "Office 永久版", "Office 密钥", "Office 2021 激活码"],
    description: "Office 2021 买断制授权密钥，一次激活长期使用。",
    tags: ["软件", "办公", "买断"],
    demo: { price: [28, 68], delivery: ["cdkey"], units: ["永久版"] },
  },
  {
    id: "adobe-creative-cloud", name: "Adobe Creative Cloud", category: "software", brand: "Adobe",
    aliases: ["Adobe 全家桶", "Adobe CC", "PS 全家桶", "Adobe 订阅"],
    description: "Adobe Creative Cloud 全家桶订阅，包含 Photoshop、Illustrator、Premiere 等应用。",
    tags: ["软件", "设计", "订阅"],
    demo: { price: [88, 168], delivery: ["account", "cdkey", "recharge"], units: ["月卡"] },
  },
  {
    id: "jetbrains-all-products", name: "JetBrains 全家桶", category: "software", brand: "JetBrains",
    aliases: ["JetBrains 全产品包", "IDEA 会员", "JetBrains 授权", "IntelliJ IDEA 会员"],
    description: "JetBrains All Products Pack 授权，包含 IDEA、PyCharm、WebStorm 等 IDE。",
    tags: ["软件", "开发工具", "授权"],
    demo: { price: [68, 148], delivery: ["account", "cdkey"], units: ["年卡"] },
  },
  {
    id: "windows-11-key", name: "Windows 11 激活密钥", category: "software", brand: "Microsoft",
    aliases: ["Windows 11 密钥", "Win11 Key", "Windows 激活码", "Win11 激活码"],
    description: "Windows 11 专业版/家庭版激活密钥，一机一码。",
    tags: ["软件", "系统", "密钥"],
    demo: { price: [8, 29], delivery: ["cdkey"], units: ["永久版"] },
  },

  // ---------------- 网盘与云服务 ----------------
  {
    id: "baidu-netdisk-svip", name: "百度网盘 SVIP", category: "cloud", brand: "百度",
    aliases: ["百度网盘会员", "百度云超级会员", "网盘 SVIP", "百度网盘超级会员"],
    description: "百度网盘超级会员，提供下载加速与大空间。",
    tags: ["网盘", "会员", "热门"],
    demo: { price: [18, 38], delivery: ["recharge", "cdkey", "account"], units: ["月卡"] },
  },
  {
    id: "quark-netdisk-svip", name: "夸克网盘 SVIP", category: "cloud", brand: "夸克",
    aliases: ["夸克网盘会员", "夸克 SVIP", "夸克会员"],
    description: "夸克网盘超级会员，支持高速下载与大容量存储。",
    tags: ["网盘", "会员", "订阅"],
    demo: { price: [12, 28], delivery: ["recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "aliyun-drive-vip", name: "阿里云盘 VIP", category: "cloud", brand: "阿里云盘",
    aliases: ["阿里云盘会员", "阿里云盘 SVIP", "阿里云盘超级会员"],
    description: "阿里云盘会员，提供更大空间与高速传输。",
    tags: ["网盘", "会员", "订阅"],
    demo: { price: [15, 35], delivery: ["recharge", "cdkey"], units: ["月卡"] },
  },
  {
    id: "google-one", name: "Google One", category: "cloud", brand: "Google",
    aliases: ["Google One 会员", "谷歌云盘", "Google 云存储", "谷歌 One"],
    description: "Google One 云存储订阅，包含更大 Google 云端空间。",
    tags: ["云存储", "Google", "订阅"],
    demo: { price: [18, 45], delivery: ["account", "invite", "cdkey"], units: ["月卡"] },
  },
  {
    id: "icloud-plus", name: "iCloud+", category: "cloud", brand: "Apple",
    aliases: ["iCloud 会员", "iCloud 储存空间", "苹果云盘", "iCloud 空间"],
    description: "iCloud+ 存储空间订阅，适合 Apple 生态用户扩容。",
    tags: ["云存储", "Apple", "订阅"],
    demo: { price: [15, 38], delivery: ["invite", "account", "cdkey"], units: ["月卡"] },
  },

  // ---------------- 网络与加速 ----------------
  {
    id: "airport-subscription", name: "机场订阅", category: "network", brand: "多家",
    aliases: ["机场推荐", "SS 订阅", "V2Ray 订阅", "科学上网", "机场节点"],
    description: "网络代理机场订阅，按流量或时长计费，支持 Clash、v2rayN 等客户端。",
    tags: ["网络", "机场", "订阅"],
    demo: { price: [10, 45], delivery: ["cdkey", "account"], units: ["月付"] },
  },
  {
    id: "clash-node", name: "Clash 节点套餐", category: "network", brand: "多家",
    aliases: ["Clash 节点", "Clash 订阅", "节点套餐", "Clash 配置"],
    description: "Clash 节点订阅套餐，提供多地区节点与流量套餐。",
    tags: ["网络", "Clash", "节点"],
    demo: { price: [12, 48], delivery: ["cdkey", "account"], units: ["月付"] },
  },
  {
    id: "vpn-account", name: "VPN 账号", category: "network", brand: "多家",
    aliases: ["VPN 会员", "加速器账号", "VPN 订阅", "网络加速会员"],
    description: "VPN 或网络加速器账号，按账号时长计费。",
    tags: ["网络", "VPN", "账号"],
    demo: { price: [15, 45], delivery: ["account", "cdkey"], units: ["月卡"] },
  },

  // ---------------- 游戏与点卡 ----------------
  {
    id: "steam-gift-card", name: "Steam 充值卡", category: "game", brand: "Steam",
    aliases: ["Steam 点卡", "Steam 充值", "Steam 钱包码", "Steam 礼品卡"],
    description: "Steam 钱包充值卡密，按面值充值到 Steam 账号。",
    tags: ["游戏", "点卡", "Steam"],
    demo: { price: [45, 56], delivery: ["cdkey"], units: ["¥50 面值"] },
  },
  {
    id: "psn-gift-card", name: "PSN 点卡", category: "game", brand: "PlayStation",
    aliases: ["PSN 充值卡", "PlayStation 点卡", "PSN 礼品卡"],
    description: "PlayStation Network 点卡，按面值充值到 PSN 账号。",
    tags: ["游戏", "点卡", "PSN"],
    demo: { price: [65, 78], delivery: ["cdkey"], units: ["$10 面值"] },
  },
  {
    id: "xbox-gift-card", name: "Xbox 礼品卡", category: "game", brand: "Xbox",
    aliases: ["Xbox 充值卡", "Xbox 点卡", "Xbox 礼品码"],
    description: "Xbox 礼品卡，按面值充值到微软账号。",
    tags: ["游戏", "点卡", "Xbox"],
    demo: { price: [65, 80], delivery: ["cdkey"], units: ["$10 面值"] },
  },
  {
    id: "nintendo-eshop-card", name: "Nintendo eShop 点卡", category: "game", brand: "Nintendo",
    aliases: ["Switch 点卡", "任天堂点卡", "eShop 卡", "任天堂 eShop"],
    description: "Nintendo eShop 点卡，按面值充值到任天堂账号。",
    tags: ["游戏", "点卡", "Switch"],
    demo: { price: [62, 78], delivery: ["cdkey"], units: ["$10 面值"] },
  },

  // ---------------- 成品账号与邮箱 ----------------
  {
    id: "gmail-account", name: "Gmail 账号", category: "account", brand: "Google",
    aliases: ["谷歌邮箱", "Gmail 邮箱", "Google 账号", "Gmail 成品号"],
    description: "Gmail 邮箱成品账号，可用于注册与验证各类海外服务。",
    tags: ["账号", "邮箱", "Google"],
    demo: { price: [5, 25], delivery: ["account"], units: ["成品号"] },
  },
  {
    id: "outlook-account", name: "Outlook 账号", category: "account", brand: "Microsoft",
    aliases: ["Outlook 邮箱", "微软邮箱", "Hotmail 账号", "Outlook 成品号"],
    description: "Outlook / Hotmail 邮箱成品账号，部分带辅助邮箱。",
    tags: ["账号", "邮箱", "Microsoft"],
    demo: { price: [4, 18], delivery: ["account"], units: ["成品号"] },
  },
  {
    id: "apple-id", name: "Apple ID", category: "account", brand: "Apple",
    aliases: ["美区 Apple ID", "苹果账号", "Apple 账号", "美区苹果 ID"],
    description: "Apple ID 成品账号，常见为美区或港区，用于下载应用与订阅。",
    tags: ["账号", "Apple", "成品号"],
    demo: { price: [12, 38], delivery: ["account"], units: ["成品号"] },
  },

  // ---------------- 学习与效率 ----------------
  {
    id: "notion-plus", name: "Notion Plus", category: "learning", brand: "Notion",
    aliases: ["Notion 会员", "Notion 订阅", "Notion AI", "Notion 团队版"],
    description: "Notion Plus 订阅，提供无限文件块、访客与版本历史。",
    tags: ["效率", "笔记", "订阅"],
    demo: { price: [48, 98], delivery: ["account", "invite", "recharge"], units: ["月卡"] },
  },
  {
    id: "grammarly-premium", name: "Grammarly Premium", category: "learning", brand: "Grammarly",
    aliases: ["Grammarly 会员", "语法检查会员", "Grammarly 订阅"],
    description: "Grammarly Premium 英文写作助手会员，提供高级语法与改写建议。",
    tags: ["效率", "写作", "订阅"],
    demo: { price: [28, 68], delivery: ["account", "invite", "cdkey"], units: ["月卡"] },
  },
  {
    id: "coursera-plus", name: "Coursera Plus", category: "learning", brand: "Coursera",
    aliases: ["Coursera 会员", "Coursera 年卡", "Coursera 订阅"],
    description: "Coursera Plus 年卡，可访问大部分课程与专业证书项目。",
    tags: ["学习", "课程", "年卡"],
    demo: { price: [168, 298], delivery: ["account", "invite"], units: ["年卡"] },
  },
  {
    id: "baidu-wenku-vip", name: "百度文库 VIP", category: "learning", brand: "百度",
    aliases: ["百度文库会员", "文库 VIP", "百度文库会员"],
    description: "百度文库 VIP 会员，提供文档下载与专享内容。",
    tags: ["学习", "文档", "会员"],
    demo: { price: [15, 35], delivery: ["recharge", "cdkey"], units: ["月卡"] },
  },

  // ---------------- 设计与创作 ----------------
  {
    id: "canva-pro", name: "Canva Pro", category: "design", brand: "Canva",
    aliases: ["Canva 会员", "可画会员", "Canva 团队版", "Canva 订阅"],
    description: "Canva Pro 会员，解锁高级模板、素材与品牌工具。",
    tags: ["设计", "模板", "订阅"],
    demo: { price: [28, 68], delivery: ["account", "invite", "cdkey"], units: ["月卡"] },
  },
  {
    id: "figma-professional", name: "Figma Professional", category: "design", brand: "Figma",
    aliases: ["Figma 会员", "Figma 专业版", "Figma 订阅"],
    description: "Figma Professional 席位，提供无限文件历史与团队组件库。",
    tags: ["设计", "协作", "订阅"],
    demo: { price: [48, 98], delivery: ["invite", "account"], units: ["月卡"] },
  },
  {
    id: "capcut-pro", name: "剪映专业版", category: "design", brand: "字节跳动",
    aliases: ["剪映会员", "CapCut Pro", "剪映 VIP", "剪映专业版会员"],
    description: "剪映专业版会员，提供高级素材、特效与云空间。",
    tags: ["设计", "视频", "会员"],
    demo: { price: [18, 48], delivery: ["recharge", "cdkey", "account"], units: ["月卡"] },
  },
];

// ---------------------------------------------------------------------------
// 别名 / 意图词
// ---------------------------------------------------------------------------
const ALIAS_GROUPS = [
  { canonical: "chatgpt", terms: ["chatgpt", "gpt", "openai"] },
  { canonical: "claude", terms: ["claude", "anthropic", "克劳德", "kelaode"] },
  { canonical: "gemini", terms: ["gemini", "谷歌ai"] },
  { canonical: "grok", terms: ["grok", "xai", "supergrok"] },
  { canonical: "netflix", terms: ["netflix", "奈飞", "网飞", "naifei"] },
  { canonical: "youtube", terms: ["youtube", "油管", "youguan"] },
  { canonical: "spotify", terms: ["spotify", "声田"] },
  { canonical: "microsoft", terms: ["microsoft", "微软", "m365", "weiruan"] },
  { canonical: "google", terms: ["google", "谷歌", "guge"] },
  { canonical: "apple", terms: ["apple", "苹果", "pingguo"] },
  { canonical: "adobe", terms: ["adobe", "全家桶"] },
  { canonical: "jetbrains", terms: ["jetbrains", "idea", "pycharm", "webstorm"] },
  { canonical: "baidu", terms: ["baidu", "百度"] },
  { canonical: "netdisk", terms: ["网盘", "云盘", "云存储", "wangpan", "yunpan"] },
  { canonical: "airport", terms: ["机场", "节点", "clash", "v2ray", "ss", "科学上网", "梯子", "jichang", "jiedian"] },
  { canonical: "vpn", terms: ["vpn", "加速器", "jiasuqi"] },
  { canonical: "api", terms: ["api", "token", "jiekou"] },
  { canonical: "key", terms: ["key", "密钥", "激活码"] },
  { canonical: "relay", terms: ["中转", "中转站", "relay"] },
  { canonical: "credit", terms: ["额度", "余额"] },
  { canonical: "account", terms: ["账号", "成品号", "账户", "帐号", "zhanghao", "chengpinhao"] },
  { canonical: "email", terms: ["邮箱", "email", "mail", "youxiang"] },
  { canonical: "member", terms: ["会员", "订阅", "vip", "huiyuan", "dingyue"] },
  { canonical: "recharge", terms: ["代充", "直充", "充值", "续费", "daichong", "chongzhi"] },
  { canonical: "cdkey", terms: ["卡密", "cdk", "兑换码", "kami"] },
  { canonical: "giftcard", terms: ["礼品卡", "点卡", "充值卡"] },
  { canonical: "team", terms: ["团队版", "team", "席位", "邀请", "拼车", "tuandui"] },
  { canonical: "steam", terms: ["steam", "蒸汽"] },
  { canonical: "design", terms: ["设计", "作图", "美工", "sheji"] },
  { canonical: "writing", terms: ["写作", "grammarly"] },
  { canonical: "learn", terms: ["学习", "课程", "coursera", "xuexi", "kecheng"] },
  { canonical: "video", terms: ["视频", "剪辑", "jianji"] },
  { canonical: "music", terms: ["yinyue", "音乐"] },
  { canonical: "game", terms: ["youxi", "游戏"] },
];

// 搜索意图词：不参与"必须命中"的覆盖度计算，权重较低
const INTENT_TERMS = [
  "会员", "订阅", "价格", "多少钱", "便宜", "推荐", "哪家", "靠谱", "购买", "商品", "卡网", "店铺", "有没有", "求", "哪个", "好用", "正规", "安全", "最低价", "低价", "现货", "自动发货",
];

const HOT_KEYWORDS = [
  "ChatGPT Plus",
  "Claude Pro",
  "Netflix 会员",
  "Office 365",
  "百度网盘 SVIP",
  "API 中转",
  "Steam 充值卡",
  "Gmail 账号",
  "Canva Pro",
  "机场订阅",
  "Cursor Pro",
  "夸克网盘",
];

// ---------------------------------------------------------------------------
// 生成报价
// ---------------------------------------------------------------------------
const BASE_TIME = new Date("2026-12-29T12:00:00+08:00").getTime();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function iso(ms) {
  // 输出北京时间 ISO 字符串（+08:00）
  const d = new Date(ms + 8 * HOUR);
  return d.toISOString().replace("Z", "+08:00").replace(/\.\d{3}\+/, "+");
}

function roundPrice(value) {
  const whole = Math.floor(value);
  const endings = [0, 0, 0.9, 0.8, 0.5];
  const ending = pick(endings);
  return Math.max(1, Number((whole + ending).toFixed(2)));
}

function buildTitle(product, delivery, unit) {
  const prefix = pick(["【自动发货】", "【现货】", "【秒发】", "【质保】", ""]);
  const name = product.name;
  switch (delivery) {
    case "account":
      return `${prefix}${name} ${unit} 成品号 独享`;
    case "recharge":
      return `${prefix}${name} 代充 ${unit} 自己账号 无需密码`;
    case "cdkey":
      return `${prefix}${name} 卡密 ${unit} CDK 即买即用`;
    case "invite":
      return `${prefix}${name} 邀请 ${unit} 团队席位 快速开通`;
    case "manual":
      return `${prefix}${name} ${unit} 人工发货 联系客服`;
    default:
      return `${prefix}${name} ${unit}`;
  }
}

const DELIVERY_TAGS = {
  account: ["成品号", "独享"],
  recharge: ["代充", "可续费"],
  cdkey: ["卡密", "自动发货"],
  invite: ["邀请", "席位"],
  manual: ["人工发货"],
};

const offers = [];
let offerSeq = 0;

for (const product of PRODUCTS) {
  const eligible = SHOPS.filter((shop) => shop.categories.includes(product.category));
  if (eligible.length < 2) {
    throw new Error(`商品 ${product.id} 可售店铺不足 2 家`);
  }

  // 按店铺权重排序后取前 k 家，保证热门店铺覆盖更广
  const weighted = [...eligible].sort((a, b) => {
    const scoreA = a.salesWeight * (0.6 + rand() * 0.8);
    const scoreB = b.salesWeight * (0.6 + rand() * 0.8);
    return scoreB - scoreA;
  });
  const count = Math.min(eligible.length, randInt(2, Math.min(5, eligible.length)));
  const chosen = weighted.slice(0, count);

  for (const shop of chosen) {
    offerSeq += 1;
    const { price: [lo, hi], delivery: deliveries, units } = product.demo;
    const delivery = pick(deliveries);
    const unit = pick(units);

    const base = lo + rand() * (hi - lo);
    const price = roundPrice(base * shop.priceFactor * (0.94 + rand() * 0.12));

    // 库存状态：70% 有货 / 10% 低库存 / 12% 缺货 / 8% 未知
    const roll = rand();
    let stock;
    let stockStatus;
    if (roll < 0.7) {
      stock = randInt(6, 300);
      stockStatus = "in_stock";
    } else if (roll < 0.8) {
      stock = randInt(1, 5);
      stockStatus = "low_stock";
    } else if (roll < 0.92) {
      stock = 0;
      stockStatus = "out_of_stock";
    } else {
      stock = null;
      stockStatus = "unknown";
    }

    // 更新时间：60% 近 2 天，其余 14 天内
    const ageMs = chance(0.6) ? rand() * 2 * DAY : 2 * DAY + rand() * 12 * DAY;
    const updatedAt = iso(BASE_TIME - ageMs);
    const firstSeenAt = iso(BASE_TIME - ageMs - randInt(10, 90) * DAY);

    const tagSet = [...DELIVERY_TAGS[delivery]];
    if (chance(0.35)) tagSet.push("质保");
    if (chance(0.25)) tagSet.push("秒发");
    if (chance(0.2)) tagSet.push("可续费");
    if (chance(0.15)) tagSet.push("热门");
    const tags = [...new Set(tagSet)];

    const originalPrice = chance(0.25) ? Number((price * (1.15 + rand() * 0.35)).toFixed(2)) : undefined;

    offers.push({
      id: `offer-${String(offerSeq).padStart(4, "0")}`,
      productId: product.id,
      shopId: shop.id,
      title: buildTitle(product, delivery, unit),
      price,
      ...(originalPrice ? { originalPrice } : {}),
      currency: "CNY",
      stock,
      stockStatus,
      delivery,
      minQuantity: 1,
      url: `https://${shop.domain}/buy/${product.id}`,
      tags,
      ...(tags.includes("质保") ? { warranty: pick(["7天质保", "30天质保", "质保期内换新"]) } : {}),
      updatedAt,
      firstSeenAt,
      isDemo: true,
    });
  }
}

// ---------------------------------------------------------------------------
// 输出
// ---------------------------------------------------------------------------
const products = PRODUCTS.map(({ demo: _demo, ...rest }) => ({ ...rest, isDemo: true }));
const shops = SHOPS.map(({ priceFactor: _p, salesWeight: _s, ...rest }) => ({
  ...rest,
  url: `https://${rest.domain}`,
  isDemo: true,
}));

const aliases = {
  groups: ALIAS_GROUPS,
  intentTerms: INTENT_TERMS,
  hotKeywords: HOT_KEYWORDS,
};

const datasetMeta = {
  name: "CardHunter",
  version: 1,
  generatedAt: "2026-12-29T12:00:00+08:00",
  demo: true,
  note: "当前数据集为演示数据：店铺为虚构名称，域名使用 .example 保留后缀，价格与库存不代表任何真实卡网。",
};

mkdirSync(DATA_DIR, { recursive: true });
const writeJson = (name, data) =>
  writeFileSync(resolve(DATA_DIR, name), `${JSON.stringify(data, null, 2)}\n`, "utf8");

writeJson("categories.json", CATEGORIES);
writeJson("shops.json", shops);
writeJson("products.json", products);
writeJson("offers.json", offers);
writeJson("aliases.json", aliases);
writeJson("dataset-meta.json", datasetMeta);

console.log(
  `已生成演示数据：${CATEGORIES.length} 个品类 / ${shops.length} 家店铺 / ${products.length} 款商品 / ${offers.length} 条报价`,
);
