import type { Metadata } from "next";
import { Link } from "@/components/AppLink";
import { notFound } from "next/navigation";
import { ExternalLink, ShieldAlert } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { JsonLd } from "@/components/JsonLd";
import { DeliveryBadge, DemoBadge, ShopStatusBadge, StockBadge } from "@/components/badges";
import {
  getCategory,
  getOffersForShop,
  getProduct,
  getShop,
  getShopSummary,
  shops,
  summarizePrices,
} from "@/lib/data";
import { formatDate, formatPrice, formatShortDate, latestIso, timeValue } from "@/lib/format";
import { DELIVERY_LABELS, PLATFORM_LABELS } from "@/lib/labels";

export function generateStaticParams() {
  return shops.map((shop) => ({ id: shop.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const shop = getShop(id);
  if (!shop) return { title: "卡网不存在" };
  const summary = getShopSummary(id);
  return {
    title: `${shop.name}（${shop.domain}）店铺信息`,
    description: `${shop.name}：${shop.description} 收录 ${summary.productCount} 款商品、${summary.offerCount} 条报价。`,
    alternates: { canonical: `/shops/${shop.id}` },
  };
}

export default async function ShopPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const shop = getShop(id);
  if (!shop) notFound();

  const summary = getShopSummary(shop.id);
  const list = getOffersForShop(shop.id);

  const groups = new Map<string, typeof list>();
  for (const offer of list) {
    const bucket = groups.get(offer.productId);
    if (bucket) bucket.push(offer);
    else groups.set(offer.productId, [offer]);
  }
  const productRows = [...groups.entries()]
    .map(([productId, groupOffers]) => {
      const product = getProduct(productId);
      if (!product) return null;
      return {
        product,
        categoryName: getCategory(product.category)?.name ?? product.category,
        summary: summarizePrices(groupOffers),
        updatedAt: latestIso(groupOffers.map((offer) => offer.updatedAt)),
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort(
      (a, b) =>
        a.product.category.localeCompare(b.product.category) ||
        (a.summary.displayMin ?? Number.POSITIVE_INFINITY) - (b.summary.displayMin ?? Number.POSITIVE_INFINITY),
    );

  const recentOffers = [...list].sort((a, b) => timeValue(b.updatedAt) - timeValue(a.updatedAt)).slice(0, 8);

  return (
    <main className="ch-shell pb-16 pt-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "OnlineStore",
          name: shop.name,
          url: shop.url,
          description: shop.description,
          ...(shop.foundedAt ? { foundingDate: shop.foundedAt } : {}),
        }}
      />

      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1.5 text-xs text-faint">
        <Link href="/" className="hover:text-brand">
          首页
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/shops" className="hover:text-brand">
          卡网大全
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-muted">{shop.name}</span>
      </nav>

      <header className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[shop.platform]}</span>
            <ShopStatusBadge status={shop.status} />
            {shop.featured ? <span className="ch-badge ch-badge-ok">重点收录</span> : null}
            {shop.isDemo ? <DemoBadge /> : null}
          </div>
          <h1 className="ch-display mt-3 text-3xl text-ink sm:text-4xl">{shop.name}</h1>
          <p className="ch-mono mt-1 text-sm text-faint">{shop.domain}</p>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{shop.description}</p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {summary.categories.map((category) => (
              <Link
                key={category.id}
                href={`/shops?category=${category.id}`}
                className="ch-chip"
              >
                <CategoryIcon id={category.id} size={12} />
                {category.name}
              </Link>
            ))}
            {shop.tags.map((tag) => (
              <span key={tag} className="ch-badge ch-badge-muted">
                {tag}
              </span>
            ))}
          </div>

          <dl className="mt-5 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="shrink-0 text-faint">支持交付</dt>
              <dd className="text-ink-2">{shop.deliveryTypes.map((type) => DELIVERY_LABELS[type]).join(" / ")}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-faint">支付方式</dt>
              <dd className="text-ink-2">{shop.paymentMethods.join(" / ") || "未披露"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-faint">联系方式</dt>
              <dd className="text-ink-2">
                {[shop.contact?.qq ? `QQ：${shop.contact.qq}` : "", shop.contact?.telegram ? `Telegram：${shop.contact.telegram}` : "", shop.contact?.group ?? ""]
                  .filter(Boolean)
                  .join(" · ") || "未披露"}
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 text-faint">收录时间</dt>
              <dd className="text-ink-2">{shop.foundedAt ? formatDate(shop.foundedAt) : "未披露"}</dd>
            </div>
          </dl>
        </div>

        <div className="ch-card p-5">
          <p className="ch-kicker">店铺概况</p>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-faint">在售商品</dt>
              <dd className="ch-mono mt-0.5 text-2xl font-bold leading-none text-ink">{summary.productCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-faint">报价条数</dt>
              <dd className="ch-mono mt-0.5 text-2xl font-bold leading-none text-ink">{summary.offerCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-faint">有货报价</dt>
              <dd className="ch-mono mt-0.5 text-2xl font-bold leading-none text-ink">{summary.inStockCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-faint">有货最低</dt>
              <dd className="ch-mono mt-0.5 text-2xl font-bold leading-none text-ink">{formatPrice(summary.minPrice)}</dd>
            </div>
          </dl>
          <hr className="ch-rule my-4" />
          <p className="text-xs leading-5 text-faint">
            最近核验：{formatShortDate(shop.lastCheckedAt)}
            <br />
            最近报价更新：{formatShortDate(summary.lastUpdatedAt)}
          </p>
          {shop.isDemo ? (
            <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-xs leading-5 text-amber">
              演示店铺：域名为 .example 保留后缀，无真实外链，价格与库存均为示例。
            </p>
          ) : (
            <a
              href={shop.url}
              target="_blank"
              rel="nofollow noopener noreferrer"
              className="ch-btn ch-btn-primary mt-4 w-full"
            >
              访问原站
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </header>

      {shop.riskNotes.length > 0 ? (
        <section className="mt-6 rounded-xl border border-amber/40 bg-amber-soft/60 p-4" aria-label="风险提示">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-amber">
            <ShieldAlert size={15} aria-hidden="true" />
            购买前请注意
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-ink-2">
            {shop.riskNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-9" aria-labelledby="shop-products-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ch-kicker">在售商品</p>
            <h2 id="shop-products-heading" className="ch-display mt-1 text-2xl text-ink">
              {productRows.length} 款商品
            </h2>
          </div>
          <Link href={`/search?shop=${shop.id}`} className="ch-btn ch-btn-ghost h-9 min-h-0 px-4 text-xs">
            在搜索中查看这家卡网 →
          </Link>
        </div>

        <div className="ch-card mt-4 overflow-hidden">
          <div className="hidden grid-cols-[1.6fr_0.8fr_0.6fr_0.6fr_0.7fr] gap-3 border-b border-line bg-panel-2 px-4 py-2.5 text-xs text-faint md:grid">
            <span>商品</span>
            <span>品类</span>
            <span>报价 / 有货</span>
            <span>最低价</span>
            <span>最高价</span>
          </div>
          <ul className="divide-y divide-line">
            {productRows.map(({ product, categoryName, summary: ps, updatedAt }) => (
              <li
                key={product.id}
                className="grid gap-1.5 px-4 py-3 md:grid-cols-[1.6fr_0.8fr_0.6fr_0.6fr_0.7fr] md:items-center md:gap-3"
              >
                <div className="min-w-0">
                  <Link
                    href={`/products/${product.id}`}
                    className="text-sm font-semibold text-ink transition hover:text-brand"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-faint">更新于 {formatShortDate(updatedAt)}</p>
                </div>
                <span className="text-xs text-muted">{categoryName}</span>
                <span className="ch-mono text-sm text-ink-2">
                  {ps.offerCount} / {ps.inStockCount}
                </span>
                <span className="ch-mono text-sm font-semibold text-ink">{formatPrice(ps.displayMin)}</span>
                <span className="ch-mono text-sm text-muted">{formatPrice(ps.anyMax)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-9" aria-labelledby="recent-offers-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ch-kicker">最近更新</p>
            <h2 id="recent-offers-heading" className="ch-display mt-1 text-2xl text-ink">
              最近更新的 {recentOffers.length} 条报价
            </h2>
          </div>
          <p className="text-xs text-faint">展示原始标题，方便回原站核对</p>
        </div>
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {recentOffers.map((offer) => (
            <li
              key={offer.id}
              className="ch-card flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm"
            >
              <div className="min-w-0 flex-1 basis-56">
                <Link
                  href={`/products/${offer.productId}`}
                  className="block truncate font-medium text-ink transition hover:text-brand"
                >
                  {offer.title}
                </Link>
                <p className="mt-0.5 text-xs text-faint">
                  更新于 {formatShortDate(offer.updatedAt)}
                  {offer.warranty ? ` · ${offer.warranty}` : ""}
                </p>
              </div>
              <DeliveryBadge delivery={offer.delivery} />
              <span className="ch-mono font-semibold text-ink">{formatPrice(offer.price)}</span>
              <StockBadge status={offer.stockStatus} stock={offer.stock} />
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-8 text-xs leading-5 text-faint">
        排序说明：商品列表按品类与有货最低价排序；有货最低价只统计“有货”和“库存紧张”的报价，缺货报价仅作参考。店铺信息与风险提示由收录时人工整理，不构成任何担保。
      </p>
    </main>
  );
}
