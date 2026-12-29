/** 展示文案常量（不依赖数据集 JSON，客户端组件可安全引用）。 */
import type { DeliveryType, ShopPlatform, ShopStatus, StockStatus } from "./types";

export const DELIVERY_LABELS: Record<DeliveryType, string> = {
  auto: "自动发货",
  recharge: "代充 / 直充",
  account: "成品号",
  cdkey: "卡密 / CDK",
  invite: "邀请 / 席位",
  manual: "人工发货",
  unknown: "其他方式",
};

export const DELIVERY_SHORT_LABELS: Record<DeliveryType, string> = {
  auto: "自动发货",
  recharge: "代充",
  account: "成品号",
  cdkey: "卡密",
  invite: "邀请",
  manual: "人工发货",
  unknown: "其他",
};

export const STOCK_LABELS: Record<StockStatus, string> = {
  in_stock: "有货",
  low_stock: "库存紧张",
  out_of_stock: "缺货",
  unknown: "库存未知",
};

export const PLATFORM_LABELS: Record<ShopPlatform, string> = {
  dujiaoka: "独角数卡",
  ldxp: "链动小铺",
  kami: "Kami 卡密",
  "self-hosted": "自建站",
  "public-api": "公开 API 自建站",
  other: "其他系统",
};

export const SHOP_STATUS_LABELS: Record<ShopStatus, string> = {
  active: "正常营业",
  unstable: "稳定性一般",
  offline: "已离线",
  unknown: "状态未知",
};

/** 可展示的交付方式筛选顺序。 */
export const DELIVERY_FILTER_ORDER: DeliveryType[] = ["auto", "recharge", "account", "cdkey", "invite", "manual"];
