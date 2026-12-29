import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { DELIVERY_SHORT_LABELS } from "@/lib/labels";
import type { OfferHit } from "@/lib/search/types";
import { StockBadge } from "./badges";

/** 搜索结果里的一条报价行：卡网名 + 交付方式 + 价格 + 库存。 */
export function OfferLine({ hit, showShop = true }: { hit: OfferHit; showShop?: boolean }) {
  const { offer, shop } = hit;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-line/70 bg-panel-2 px-3 py-2 text-sm">
      {showShop ? (
        <Link href={`/shops/${shop.id}`} className="font-medium text-ink transition hover:text-brand">
          {shop.name}
        </Link>
      ) : null}
      <span className="ch-badge ch-badge-muted">{DELIVERY_SHORT_LABELS[offer.delivery]}</span>
      <span className="ch-mono ml-auto font-semibold text-ink">{formatPrice(offer.price)}</span>
      {offer.originalPrice ? (
        <span className="ch-mono text-xs text-faint line-through">{formatPrice(offer.originalPrice)}</span>
      ) : null}
      <StockBadge status={offer.stockStatus} stock={offer.stock} />
    </div>
  );
}
