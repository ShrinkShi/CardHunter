import { DELIVERY_SHORT_LABELS, SHOP_STATUS_LABELS, STOCK_LABELS } from "@/lib/labels";
import type { DeliveryType, ShopStatus, StockStatus } from "@/lib/types";
import { cn } from "@/lib/format";

/** 库存状态徽标：颜色 + 文案双重表达，不只依赖颜色。 */
export function StockBadge({ status, stock }: { status: StockStatus; stock?: number | null }) {
  const tone =
    status === "in_stock"
      ? "ch-badge-ok"
      : status === "low_stock"
        ? "ch-badge-warn"
        : status === "out_of_stock"
          ? "ch-badge-danger"
          : "ch-badge-muted";
  const label = status === "in_stock" && stock != null ? `有货 · ${stock}` : STOCK_LABELS[status];
  return <span className={cn("ch-badge", tone)}>{label}</span>;
}

export function DeliveryBadge({ delivery }: { delivery: DeliveryType }) {
  return <span className="ch-badge ch-badge-muted">{DELIVERY_SHORT_LABELS[delivery]}</span>;
}

export function ShopStatusBadge({ status }: { status: ShopStatus }) {
  const tone =
    status === "active"
      ? "ch-badge-ok"
      : status === "unstable"
        ? "ch-badge-warn"
        : status === "offline"
          ? "ch-badge-danger"
          : "ch-badge-muted";
  return <span className={cn("ch-badge", tone)}>{SHOP_STATUS_LABELS[status]}</span>;
}

export function DemoBadge() {
  return <span className="ch-badge ch-badge-warn">演示数据</span>;
}
