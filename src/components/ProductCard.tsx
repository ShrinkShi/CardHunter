import { Link } from "@/components/AppLink";
import { ArrowUpRight } from "lucide-react";
import type { ProductSummary } from "@/lib/data";
import { formatPrice, formatShortDate } from "@/lib/format";
import { CategoryIcon } from "./CategoryIcon";

/** 首页/相关推荐用的商品卡：展示有货最低价与报价概况。 */
export function ProductCard({ item }: { item: ProductSummary }) {
  const { product, category, summary } = item;
  const inStock = summary.inStockCount > 0;
  return (
    <Link href={`/products/${product.id}`} className="ch-card ch-card-hover group flex h-full flex-col p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <CategoryIcon id={category.id} size={14} className="text-brand" />
          {category.shortName}
        </span>
        {item.isHot ? <span className="ch-badge ch-badge-warn">热门</span> : null}
      </div>

      <h3 className="ch-display mt-2.5 text-[1.05rem] leading-snug text-ink transition group-hover:text-brand">
        {product.name}
      </h3>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{product.description}</p>

      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
        <div>
          <div className="ch-mono text-xl font-bold leading-none text-ink">
            {formatPrice(summary.displayMin)}
            <span className="ml-1 text-[11px] font-normal text-muted">起</span>
          </div>
          <p className="mt-1.5 text-[11px] text-faint">
            {inStock ? "有货最低价" : "暂无有货报价"} · {summary.offerCount} 条报价 / {summary.shopCount} 家卡网
          </p>
        </div>
        <ArrowUpRight
          size={16}
          className="mb-0.5 shrink-0 text-faint transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand"
          aria-hidden="true"
        />
      </div>
      <p className="mt-2 text-[11px] text-faint">更新于 {formatShortDate(item.updatedAt)}</p>
    </Link>
  );
}
