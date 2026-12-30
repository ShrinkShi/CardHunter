import { Link } from "@/components/AppLink";
import { ArrowUpRight } from "lucide-react";
import type { ShopSummary } from "@/lib/data";
import { formatPrice, formatShortDate } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/labels";
import type { Shop } from "@/lib/types";
import { ShopStatusBadge } from "./badges";

/** 卡网卡片：目录页与首页共用。 */
export function ShopCard({
  shop,
  summary,
  compact = false,
}: {
  shop: Shop;
  summary: ShopSummary;
  compact?: boolean;
}) {
  return (
    <article className="ch-card ch-card-hover flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="ch-display text-lg leading-snug text-ink">
            <Link href={`/shops/${shop.id}`} className="transition hover:text-brand">
              {shop.name}
            </Link>
          </h3>
          <p className="ch-mono mt-0.5 truncate text-xs text-faint">{shop.domain}</p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          <ShopStatusBadge status={shop.status} />
        </div>
      </div>

      {!compact ? (
        <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">{shop.description}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[shop.platform]}</span>
        {summary.categories.slice(0, 3).map((category) => (
          <span key={category.id} className="ch-badge ch-badge-muted">
            {category.shortName}
          </span>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-4 gap-2 rounded-lg border border-line/70 bg-panel-2 px-3 py-2.5 text-center">
        <div>
          <dt className="text-[11px] text-faint">商品</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{summary.productCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">报价</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{summary.offerCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">有货</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{summary.inStockCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">最低</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{formatPrice(summary.minPrice)}</dd>
        </div>
      </dl>

      {!compact ? (
        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-faint">
          <span>最近核验 {formatShortDate(shop.lastCheckedAt)}</span>
          <Link
            href={`/shops/${shop.id}`}
            className="inline-flex items-center gap-1 font-semibold text-brand transition hover:text-brand-2"
          >
            查看店铺
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </article>
  );
}
