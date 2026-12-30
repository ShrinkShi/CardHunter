import type { Metadata } from "next";
import { Link } from "@/components/AppLink";
import { DatabaseZap, History, Radio, Store } from "lucide-react";
import { ShopStatusBadge } from "@/components/badges";
import { getDatasetStats, getShopSummary, meta, offers, shops } from "@/lib/data";
import { formatDateTime, formatShortDate, timeValue } from "@/lib/format";
import { loadHistories } from "@/lib/history";
import { PLATFORM_LABELS } from "@/lib/labels";
import { loadCollectorSources } from "@/lib/sources";

export const metadata: Metadata = {
  title: "数据看板",
  description:
    "CardHunter 数据看板：收录卡网与平台分布、报价与库存状态、价格历史快照、采集来源登记表与最近更新时间。",
  alternates: { canonical: "/status" },
};

const STOCK_ROWS: Array<{ key: "in_stock" | "low_stock" | "out_of_stock" | "unknown"; label: string }> = [
  { key: "in_stock", label: "有货" },
  { key: "low_stock", label: "库存紧张" },
  { key: "out_of_stock", label: "缺货" },
  { key: "unknown", label: "库存未知" },
];

export default function StatusPage() {
  const stats = getDatasetStats();
  const realShops = shops.filter((shop) => !shop.isDemo);
  const demoShops = shops.filter((shop) => shop.isDemo);
  const histories = loadHistories();
  const historyByShop = new Map(
    histories.map((history) => {
      const latest = history.snapshots.reduce((max, snapshot) => (timeValue(snapshot.at) > timeValue(max) ? snapshot.at : max), "");
      return [history.shopId, { snapshots: history.snapshots.length, latest }];
    }),
  );
  const totalSnapshots = histories.reduce((sum, history) => sum + history.snapshots.length, 0);
  const latestSnapshot = histories
    .flatMap((history) => history.snapshots.map((snapshot) => snapshot.at))
    .reduce((max, at) => (timeValue(at) > timeValue(max) ? at : max), "");

  const stockCounts = offers.reduce(
    (acc, offer) => {
      acc[offer.stockStatus] += 1;
      return acc;
    },
    { in_stock: 0, low_stock: 0, out_of_stock: 0, unknown: 0 } as Record<string, number>,
  );

  const sources = loadCollectorSources();
  const enabledSources = sources.filter((source) => source.enabled !== false);

  const shopRows = [...shops]
    .map((shop) => {
      const summary = getShopSummary(shop.id);
      return { shop, summary, history: historyByShop.get(shop.id) };
    })
    .sort(
      (a, b) =>
        Number(Boolean(a.shop.isDemo)) - Number(Boolean(b.shop.isDemo)) ||
        b.summary.offerCount - a.summary.offerCount ||
        a.shop.name.localeCompare(b.shop.name, "zh-CN"),
    );

  const statCards = [
    { label: "收录卡网", value: `${stats.shopCount}`, hint: `真实 ${realShops.length} · 演示 ${demoShops.length}`, icon: Store },
    { label: "标准商品 / 报价", value: `${stats.productCount} / ${stats.offerCount}`, hint: `有货报价 ${stats.inStockOfferCount} 条`, icon: DatabaseZap },
    { label: "价格历史快照", value: `${totalSnapshots}`, hint: `最近 ${latestSnapshot ? formatShortDate(latestSnapshot) : "—"}`, icon: History },
    { label: "采集来源", value: `${enabledSources.length} / ${sources.length}`, hint: "已启用 / 已登记", icon: Radio },
  ];

  return (
    <main className="ch-shell pb-16 pt-10">
      <header className="max-w-3xl">
        <p className="ch-kicker">数据看板</p>
        <h1 className="ch-display mt-2 text-3xl text-ink sm:text-4xl">数据来源与更新状态</h1>
        <p className="mt-3 text-sm leading-7 text-muted">
          这里展示 CardHunter 当前数据集的规模、每家卡网的报价与最近核验时间、价格历史快照数量，以及
          <code className="ch-mono text-xs">config/collector-sources.json</code> 中登记的采集来源。数据看板在构建时生成，重新采集 / 导入后需要重新构建。
        </p>
      </header>

      <section aria-label="数据集概览" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="ch-card p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">{card.label}</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Icon size={15} aria-hidden="true" />
                </span>
              </div>
              <div className="ch-mono mt-2 text-2xl font-bold leading-none text-ink">{card.value}</div>
              <p className="mt-1.5 text-[11px] text-faint">{card.hint}</p>
            </div>
          );
        })}
      </section>

      <section aria-label="库存状态分布" className="mt-4 ch-card flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
        <span className="text-xs text-faint">报价库存分布</span>
        {STOCK_ROWS.map((row) => (
          <span key={row.key} className="inline-flex items-center gap-1.5">
            <span className="text-muted">{row.label}</span>
            <span className="ch-mono font-semibold text-ink">{stockCounts[row.key]}</span>
          </span>
        ))}
        <span className="ml-auto text-xs text-faint">
          数据集版本 v{meta.version} · 生成于 {formatDateTime(meta.generatedAt)}
        </span>
      </section>

      <section aria-labelledby="shops-heading" className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ch-kicker">卡网与报价</p>
            <h2 id="shops-heading" className="ch-display mt-1 text-2xl text-ink">
              {shops.length} 家卡网 · {realShops.length} 家真实采集
            </h2>
          </div>
          <p className="text-xs text-faint">按报价数排序 · 真实来源在前，演示卡网在后</p>
        </div>

        <div className="ch-card mt-4 overflow-hidden">
          <div className="hidden grid-cols-[1.6fr_0.9fr_0.6fr_0.7fr_0.7fr_0.8fr_0.6fr] gap-3 border-b border-line bg-panel-2 px-4 py-2.5 text-xs text-faint md:grid">
            <span>卡网</span>
            <span>平台 / 状态</span>
            <span>报价</span>
            <span>有货</span>
            <span>最近核验</span>
            <span>历史快照</span>
            <span>类型</span>
          </div>
          <ul className="divide-y divide-line">
            {shopRows.map(({ shop, summary, history }) => (
              <li
                key={shop.id}
                className="grid gap-1.5 px-4 py-3 md:grid-cols-[1.6fr_0.9fr_0.6fr_0.7fr_0.7fr_0.8fr_0.6fr] md:items-center md:gap-3"
              >
                <div className="min-w-0">
                  <Link href={`/shops/${shop.id}`} className="text-sm font-semibold text-ink transition hover:text-brand">
                    {shop.name}
                  </Link>
                  <p className="ch-mono mt-0.5 truncate text-[11px] text-faint">{shop.domain}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[shop.platform]}</span>
                  <ShopStatusBadge status={shop.status} />
                </div>
                <span className="ch-mono text-sm text-ink-2">{summary.offerCount}</span>
                <span className="ch-mono text-sm text-ink-2">{summary.inStockCount}</span>
                <span className="ch-mono text-xs text-muted">{formatShortDate(shop.lastCheckedAt)}</span>
                <span className="ch-mono text-xs text-muted">
                  {history ? `${history.snapshots} 个 · ${formatShortDate(history.latest)}` : "—"}
                </span>
                <span>
                  {shop.isDemo ? (
                    <span className="ch-badge ch-badge-warn">演示</span>
                  ) : (
                    <span className="ch-badge ch-badge-ok">真实</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="sources-heading" className="mt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ch-kicker">采集来源登记表</p>
            <h2 id="sources-heading" className="ch-display mt-1 text-2xl text-ink">
              已登记 {sources.length} 个来源，启用 {enabledSources.length} 个
            </h2>
          </div>
          <p className="text-xs text-faint">来源：config/collector-sources.json</p>
        </div>

        {sources.length === 0 ? (
          <p className="ch-card mt-4 p-5 text-sm text-muted">没有找到来源登记表（config/collector-sources.json）。</p>
        ) : (
          <div className="ch-card mt-4 overflow-hidden">
            <div className="hidden grid-cols-[1.4fr_0.8fr_1.3fr_0.6fr_1.6fr] gap-3 border-b border-line bg-panel-2 px-4 py-2.5 text-xs text-faint md:grid">
              <span>名称 / id</span>
              <span>平台</span>
              <span>地址</span>
              <span>状态</span>
              <span>备注</span>
            </div>
            <ul className="divide-y divide-line">
              {sources.map((source) => (
                <li
                  key={source.id}
                  className="grid gap-1 px-4 py-3 md:grid-cols-[1.4fr_0.8fr_1.3fr_0.6fr_1.6fr] md:items-center md:gap-3"
                >
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-ink">{source.name}</span>
                    <span className="ch-mono ml-2 text-[11px] text-faint">{source.id}</span>
                  </div>
                  <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[source.platform as keyof typeof PLATFORM_LABELS] ?? source.platform}</span>
                  <span className="ch-mono truncate text-xs text-muted">{source.baseUrl}</span>
                  <span>
                    {source.enabled === false ? (
                      <span className="ch-badge ch-badge-muted">未启用</span>
                    ) : (
                      <span className="ch-badge ch-badge-ok">启用</span>
                    )}
                  </span>
                  <span className="line-clamp-1 text-xs text-faint">{source.note ?? "—"}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <p className="mt-8 text-xs leading-5 text-faint">
        数据看板为构建期静态页面。重新采集后请运行 <code className="ch-mono">npm run collect:all</code> →{" "}
        <code className="ch-mono">npm run import:feed -- data/feeds/&lt;id&gt;.json</code> →{" "}
        <code className="ch-mono">npm run build</code>。演示卡网（{demoShops.length} 家）为虚构数据，域名使用 .example 保留后缀。
      </p>
    </main>
  );
}
