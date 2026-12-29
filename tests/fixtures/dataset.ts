import type { Dataset, DeliveryType, Offer, Product, Shop } from "../../src/lib/types";

/**
 * 检索引擎测试夹具：小型、确定性的数据集。
 * 不依赖 src/data 里的实际数据，接入真实卡网后测试依然稳定。
 */

const BASE_TIME = "2026-12-29T10:00:00+08:00";

const shop = (
  id: string,
  name: string,
  categories: string[],
  overrides: Partial<Shop> = {},
): Shop => ({
  id,
  name,
  domain: `${id}.example`,
  url: `https://${id}.example`,
  platform: "dujiaoka",
  status: "active",
  categories,
  description: `${name} 的演示店铺简介。`,
  tags: ["综合"],
  deliveryTypes: ["cdkey", "recharge", "account"],
  paymentMethods: ["支付宝"],
  riskNotes: [],
  lastCheckedAt: BASE_TIME,
  isDemo: true,
  ...overrides,
});

const product = (id: string, name: string, category: string, aliases: string[], tags: string[] = []): Product => ({
  id,
  name,
  category,
  aliases,
  description: `${name} 的演示描述。`,
  tags,
  isDemo: true,
});

const offer = (
  id: string,
  productId: string,
  shopId: string,
  title: string,
  price: number,
  stockStatus: Offer["stockStatus"],
  stock: number | null,
  delivery: DeliveryType,
): Offer => ({
  id,
  productId,
  shopId,
  title,
  price,
  currency: "CNY",
  stock,
  stockStatus,
  delivery,
  url: `https://${shopId}.example/buy/${id}`,
  tags: [],
  updatedAt: BASE_TIME,
  isDemo: true,
});

export const fixtureDataset: Dataset = {
  categories: [
    {
      id: "ai-subscription",
      name: "AI 订阅会员",
      shortName: "AI 订阅",
      description: "AI 产品会员订阅",
      keywords: ["AI", "订阅", "会员"],
    },
    { id: "streaming", name: "影音会员", shortName: "影音", description: "流媒体会员", keywords: ["影音", "音乐", "视频"] },
    { id: "cloud", name: "网盘与云服务", shortName: "网盘", description: "网盘会员", keywords: ["网盘", "云盘", "云存储"] },
    { id: "software", name: "软件授权", shortName: "软件", description: "软件订阅", keywords: ["软件", "授权", "办公"] },
  ],
  shops: [
    shop("shop-a", "星河发卡", ["ai-subscription", "streaming"], { featured: true }),
    shop("shop-b", "云杉小铺", ["ai-subscription", "cloud", "software"], { platform: "ldxp" }),
    shop("shop-c", "北岸卡网", ["streaming"], { status: "unstable" }),
  ],
  products: [
    product("chatgpt-plus", "ChatGPT Plus", "ai-subscription", ["GPT Plus", "ChatGPT 会员"], ["AI", "订阅", "热门"]),
    product("chatgpt-pro", "ChatGPT Pro", "ai-subscription", ["GPT Pro", "ChatGPT Pro 会员"], ["AI", "订阅"]),
    product("claude-pro", "Claude Pro", "ai-subscription", ["Claude 会员", "Claude Pro 会员"], ["AI", "订阅"]),
    product("cursor-pro", "Cursor Pro", "ai-subscription", ["Cursor 会员", "Cursor 专业版"], ["AI", "订阅"]),
    product("netflix", "Netflix 会员", "streaming", ["奈飞", "Netflix 订阅", "奈飞会员"], ["影音", "热门"]),
    product("spotify", "Spotify Premium", "streaming", ["Spotify 会员", "声田会员"], ["影音", "音乐"]),
    product("baidu-netdisk-svip", "百度网盘 SVIP", "cloud", ["百度网盘会员", "百度云超级会员"], ["网盘"]),
    product("quark-netdisk-svip", "夸克网盘 SVIP", "cloud", ["夸克网盘会员", "夸克 SVIP"], ["网盘"]),
    product("microsoft-365", "Microsoft 365", "software", ["Office 365", "微软 365"], ["软件", "办公"]),
  ],
  offers: [
    offer("o1", "chatgpt-plus", "shop-a", "【自动发货】ChatGPT Plus 卡密 月卡", 120, "in_stock", 10, "cdkey"),
    offer("o2", "chatgpt-plus", "shop-b", "ChatGPT Plus 代充 月卡 自己账号", 100, "out_of_stock", 0, "recharge"),
    offer("o3", "chatgpt-plus", "shop-b", "ChatGPT Plus 成品号 独享 月卡", 130, "low_stock", 2, "account"),
    offer("o4", "chatgpt-pro", "shop-a", "ChatGPT Pro 代充 月卡", 900, "in_stock", 3, "recharge"),
    offer("o5", "claude-pro", "shop-a", "Claude Pro 卡密 月卡", 130, "in_stock", 8, "cdkey"),
    offer("o6", "claude-pro", "shop-b", "Claude Pro 代充 月卡", 140, "unknown", null, "recharge"),
    offer("o7", "cursor-pro", "shop-a", "Cursor Pro 成品号 月卡", 110, "in_stock", 5, "account"),
    offer("o8", "netflix", "shop-a", "Netflix 会员 成品号 月卡", 45, "in_stock", 20, "account"),
    offer("o9", "netflix", "shop-c", "奈飞会员 卡密 月卡", 30, "in_stock", 12, "cdkey"),
    offer("o10", "netflix", "shop-c", "Netflix 拼车车位 月卡", 25, "out_of_stock", 0, "account"),
    offer("o11", "spotify", "shop-a", "Spotify Premium 卡密 月卡", 25, "in_stock", 30, "cdkey"),
    offer("o12", "baidu-netdisk-svip", "shop-b", "百度网盘 SVIP 代充 月卡", 20, "in_stock", 15, "recharge"),
    offer("o13", "quark-netdisk-svip", "shop-b", "夸克网盘 SVIP 卡密 月卡", 15, "low_stock", 3, "cdkey"),
    offer("o14", "microsoft-365", "shop-b", "Microsoft 365 家庭版 年卡 密钥", 99, "in_stock", 6, "cdkey"),
  ],
  aliases: {
    groups: [
      { canonical: "chatgpt", terms: ["chatgpt", "gpt"] },
      { canonical: "netflix", terms: ["netflix", "奈飞"] },
      { canonical: "member", terms: ["会员", "订阅"] },
    ],
    intentTerms: ["会员", "订阅", "哪家", "便宜"],
    hotKeywords: ["ChatGPT Plus", "Netflix 会员", "百度网盘 SVIP"],
  },
  meta: {
    name: "CardHunter fixture",
    version: 1,
    generatedAt: BASE_TIME,
    demo: true,
    note: "测试夹具，非真实数据",
  },
};
