import type { Metadata } from "next";
import { Link } from "@/components/AppLink";
import { notFound } from "next/navigation";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { JsonLd } from "@/components/JsonLd";
import { PriceSparkline } from "@/components/PriceSparkline";
import { ProductCard } from "@/components/ProductCard";
import { DeliveryBadge, DemoBadge, StockBadge } from "@/components/badges";
import {
  getCategory,
  getOffersForProduct,
  getProduct,
  getProductSummaries,
  getShop,
  isInStock,
  products,
  summarizePrices,
} from "@/lib/data";
import { offerCaveat } from "@/lib/caveats";
import { cn, formatPrice, formatShortDate, latestIso, timeValue } from "@/lib/format";
import { getProductPriceHistory } from "@/lib/history";
import { PLATFORM_LABELS } from "@/lib/labels";

export function generateStaticParams() {
  return products.map((product) => ({ id: product.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const product = getProduct(id);
  if (!product) return { title: "商品不存在" };
  const summary = summarizePrices(getOffersForProduct(id));
  return {
    title: `${product.name} 报价与卡网比价`,
    description: `${product.name}：${product.description} 当前 ${summary.offerCount} 条报价、${summary.shopCount} 家卡网，有货最低 ${formatPrice(summary.inStockMin)}。`,
    alternates: { canonical: `/products/${product.id}` },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProduct(id);
  const category = product ? getCategory(product.category) : undefined;
  if (!product || !category) notFound();

  const offers = getOffersForProduct(product.id);
  const summary = summarizePrices(offers);
  const sortedOffers = [...offers].sort(
    (a, b) =>
      Number(isInStock(b.stockStatus)) - Number(isInStock(a.stockStatus)) ||
      a.price - b.price ||
      timeValue(b.updatedAt) - timeValue(a.updatedAt),
  );
  const latestUpdate = latestIso(offers.map((offer) => offer.updatedAt));
  const priceHistory = getProductPriceHistory(product.id, { days: 30 });

  const related = getProductSummaries((item) => item.category === product.category && item.id !== product.id)
    .sort(
      (a, b) =>
        Number(b.isHot) - Number(a.isHot) ||
        (a.summary.displayMin ?? Number.POSITIVE_INFINITY) - (b.summary.displayMin ?? Number.POSITIVE_INFINITY),
    )
    .slice(0, 4);

  return (
    <main className="ch-shell pb-16 pt-8">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          category: category.name,
          ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: "CNY",
            lowPrice: summary.displayMin,
            highPrice: summary.anyMax,
            offerCount: summary.offerCount,
          },
        }}
      />

      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-1.5 text-xs text-faint">
        <Link href="/" className="hover:text-brand">
          首页
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/search" className="hover:text-brand">
          搜索
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={`/search?category=${category.id}`} className="hover:text-brand">
          {category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-muted">{product.name}</span>
      </nav>

      <header className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ch-badge ch-badge-muted">
              <CategoryIcon id={category.id} size={12} />
              {category.name}
            </span>
            {product.brand ? <span className="text-xs text-faint">品牌：{product.brand}</span> : null}
            {product.tags.includes("热门") ? <span className="ch-badge ch-badge-warn">热门</span> : null}
            {product.isDemo ? <DemoBadge /> : null}
          </div>
          <h1 className="ch-display mt-3 text-3xl text-ink sm:text-4xl">{product.name}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{product.description}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-faint">常见叫法：</span>
            {product.aliases.map((alias) => (
              <span key={alias} className="ch-chip">
                {alias}
              </span>
            ))}
          </div>
        </div>

        <div className="ch-card w-full shrink-0 p-5 lg:w-[330px]">
          <p className="text-xs text-faint">
            {summary.priceBasis === "in_stock" ? "当前有货最低价" : "当前全部报价最低价（暂无有货报价）"}
          </p>
          <div className="ch-mono mt-1 text-3xl font-bold text-ink">{formatPrice(summary.displayMin)}</div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-faint">报价区间</dt>
              <dd className="ch-mono mt-0.5 font-semibold text-ink">
                {formatPrice(summary.anyMin)} – {formatPrice(summary.anyMax)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-faint">有货报价</dt>
              <dd className="ch-mono mt-0.5 font-semibold text-ink">
                {summary.inStockCount} / {summary.offerCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-faint">卡网家数</dt>
              <dd className="ch-mono mt-0.5 font-semibold text-ink">{summary.shopCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-faint">最近更新</dt>
              <dd className="ch-mono mt-0.5 font-semibold text-ink">{formatShortDate(latestUpdate)}</dd>
            </div>
          </dl>
          <p className="mt-4 flex gap-2 rounded-lg bg-panel-2 p-3 text-xs leading-5 text-muted">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
            价格与库存来自各卡网公开信息，可能随时变化。下单前请回到原站确认最终价格、交付方式与售后规则。
          </p>
        </div>
      </header>

      <section className="mt-9" aria-labelledby="offers-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ch-kicker">全部报价</p>
            <h2 id="offers-heading" className="ch-display mt-1 text-2xl text-ink">
              {offers.length} 条报价，来自 {summary.shopCount} 家卡网
            </h2>
          </div>
          <p className="text-xs text-faint">有货优先，其次按价格从低到高</p>
        </div>

        <div className="ch-card mt-4 overflow-hidden">
          <div className="hidden grid-cols-[1.8fr_0.7fr_0.55fr_0.75fr_0.8fr] gap-3 border-b border-line bg-panel-2 px-4 py-2.5 text-xs text-faint md:grid">
            <span>原站商品标题 / 卡网</span>
            <span>交付方式</span>
            <span>价格</span>
            <span>库存</span>
            <span>更新时间 / 链接</span>
          </div>
          <ul className="divide-y divide-line">
            {sortedOffers.map((offer) => {
              const shop = getShop(offer.shopId);
              const caveat = offerCaveat(offer.title);
              return (
                <li
                  key={offer.id}
                  className="grid gap-2 px-4 py-3.5 md:grid-cols-[1.8fr_0.7fr_0.55fr_0.75fr_0.8fr] md:items-center md:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-6 text-ink">{offer.title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-faint">
                      {shop ? (
                        <Link href={`/shops/${shop.id}`} className="font-medium text-muted transition hover:text-brand">
                          {shop.name}
                        </Link>
                      ) : null}
                      {shop ? <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[shop.platform]}</span> : null}
                      {offer.warranty ? <span className="ch-badge ch-badge-ok">{offer.warranty}</span> : null}
                      {caveat ? <span className="ch-badge ch-badge-warn">{caveat}</span> : null}
                      {offer.isDemo ? <span className="ch-badge ch-badge-warn">演示</span> : null}
                    </p>
                  </div>
                  <div>
                    <DeliveryBadge delivery={offer.delivery} />
                  </div>
                  <div className="ch-mono text-base font-bold text-ink">
                    {formatPrice(offer.price)}
                    {offer.originalPrice ? (
                      <span className="ml-1.5 block text-xs font-normal text-faint line-through">
                        {formatPrice(offer.originalPrice)}
                      </span>
                    ) : null}
                  </div>
                  <div>
                    <StockBadge status={offer.stockStatus} stock={offer.stock} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="ch-mono text-xs text-faint">{formatShortDate(offer.updatedAt)}</span>
                    {offer.isDemo ? (
                      <span className="text-[11px] text-faint">演示链接</span>
                    ) : (
                      <a
                        href={offer.url}
                        target="_blank"
                        rel="nofollow noopener noreferrer"
                        className="ch-btn ch-btn-primary h-8 min-h-0 px-3 text-xs"
                      >
                        去原站
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="mt-3 text-xs leading-5 text-faint">
          排序说明：有货（含有货与库存紧张）报价排在缺货/库存未知之前，同状态下按价格从低到高。缺货报价不会计入“有货最低价”。
        </p>
      </section>

      {priceHistory.shopCount > 0 ? (
        <section className="mt-9" aria-labelledby="history-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="ch-kicker">价格走势</p>
              <h2 id="history-heading" className="ch-display mt-1 text-2xl text-ink">
                近 30 天有货最低价
              </h2>
            </div>
            <p className="text-xs text-faint">
              来自 {priceHistory.shopCount} 家卡网的 {priceHistory.pointCount} 个采集日快照
            </p>
          </div>

          <div className="ch-card mt-4 p-5">
            {priceHistory.points.length >= 2 ? (
              <div className="grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-center">
                <PriceSparkline points={priceHistory.points} />
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-faint">历史最低</dt>
                    <dd className="ch-mono mt-0.5 text-xl font-bold text-ink">{formatPrice(priceHistory.lowest)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">最近最低</dt>
                    <dd className="ch-mono mt-0.5 text-xl font-bold text-ink">{formatPrice(priceHistory.latest)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">历史最高</dt>
                    <dd className="ch-mono mt-0.5 text-xl font-bold text-ink">{formatPrice(priceHistory.highest)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">较首次</dt>
                    <dd
                      className={cn(
                        "ch-mono mt-0.5 text-xl font-bold",
                        (priceHistory.changePct ?? 0) > 0
                          ? "text-amber"
                          : (priceHistory.changePct ?? 0) < 0
                            ? "text-brand"
                            : "text-ink",
                      )}
                    >
                      {priceHistory.changePct === null
                        ? "—"
                        : `${priceHistory.changePct > 0 ? "+" : ""}${priceHistory.changePct}%`}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div className="text-sm leading-7 text-muted">
                {priceHistory.points.length === 1 ? (
                  <>
                    已记录 {priceHistory.points[0].at} 的有货最低价{" "}
                    <span className="ch-mono font-semibold text-ink">{formatPrice(priceHistory.latest)}</span>（
                    {priceHistory.points[0].shopCount} 家卡网）。
                  </>
                ) : (
                  <>近 30 天内该商品没有可用的有货快照。</>
                )}
                <p className="mt-1 text-xs leading-5 text-faint">
                  价格历史来自每次导入（采集）时的快照；再次采集并导入后，这里会显示走势曲线与历史最低价。
                </p>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="mt-12" aria-labelledby="related-heading">
          <p className="ch-kicker">同类商品</p>
          <h2 id="related-heading" className="ch-display mt-1 text-2xl text-ink">
            大家也在看
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.product.id} item={item} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
