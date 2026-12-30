import type { Metadata } from "next";
import { Link } from "@/components/AppLink";
import {
  ArrowRight,
  CircleDollarSign,
  Clock3,
  ExternalLink,
  ListFilter,
  Search,
  ShieldCheck,
} from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { HomeSearch } from "@/components/HomeSearch";
import { JsonLd } from "@/components/JsonLd";
import { ProductCard } from "@/components/ProductCard";
import { SectionHeading } from "@/components/SectionHeading";
import { ShopCard } from "@/components/ShopCard";
import { aliases, getDatasetStats, getHotProductSummaries, getShopSummary, shops } from "@/lib/data";
import { formatPrice, formatShortDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "CardHunter | 卡网搜索引擎 — 搜商品，也搜卡网",
  description:
    "一个搜索框，搜遍卡网商品与店铺：有货最低价、交付方式、库存、更新时间与店铺信息，按品类和价格筛选比价。",
  alternates: { canonical: "/" },
};

const steps = [
  {
    title: "输入关键词",
    body: "商品名、品牌、别名或卡网名都可以，例如 ChatGPT Plus、奈飞、API 中转、星河发卡。支持中英文混搜与常见别名。",
    icon: Search,
  },
  {
    title: "筛选与比价",
    body: "按品类、卡网、有货状态、交付方式（代充 / 成品号 / 卡密 / 邀请）和价格区间筛选，按相关度、价格或更新时间排序。",
    icon: ListFilter,
  },
  {
    title: "回原站核验下单",
    body: "每条报价都保留原站商品标题、更新时间与链接。CardHunter 不参与交易，付款、交付与售后都以原站为准。",
    icon: ExternalLink,
  },
];

const boundaries = [
  {
    title: "价格有基准",
    body: "列表默认展示有货最低价；缺货、库存未知的报价会明确标注，不混进最低价判断。",
    icon: CircleDollarSign,
  },
  {
    title: "来源可回看",
    body: "保留原站商品标题、所属卡网、交付方式与更新时间，方便你回到原站逐项核对。",
    icon: ShieldCheck,
  },
  {
    title: "信息有时效",
    body: "每条报价都带更新时间。长期未更新的低价，可能只是过期的历史价格。",
    icon: Clock3,
  },
];

const faqs = [
  {
    question: "CardHunter 是卖卡网商品或代充的吗？",
    answer:
      "不是。CardHunter 只做信息聚合与检索，不卖货、不收款、不参与交易，也不为任何卡网担保。购买、交付与售后都以原站规则为准。",
  },
  {
    question: "搜索结果是按什么排序的？",
    answer:
      "默认按相关度排序：综合商品名、别名、原站标题、标签、品类与卡网名打分，并参考库存与更新时间。也可以切换为价格从低到高、价格从高到低、报价最多或最近更新。",
  },
  {
    question: "为什么搜同一个商品，不同卡网价格差很多？",
    answer:
      "交付方式（代充 / 成品号 / 卡密 / 邀请）、账号是否独享、质保时长和卡网自身的定价策略都会造成差异。低价不一定更划算，请先看清商品描述和售后规则。",
  },
  {
    question: "现在的数据是真实的吗？",
    answer:
      "当前仓库内置的是演示数据集：店铺为虚构名称，域名使用 .example 保留后缀，价格与库存不代表任何真实卡网。接入真实数据的方式见《使用指南》。",
  },
];

export default function HomePage() {
  const stats = getDatasetStats();
  const hotProducts = getHotProductSummaries(6);
  const featuredShops = [...shops]
    .sort(
      (a, b) =>
        Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
        Number(b.status === "active") - Number(a.status === "active") ||
        a.name.localeCompare(b.name, "zh-CN"),
    )
    .slice(0, 4);

  const heroStats = [
    { label: "收录卡网", value: stats.shopCount, unit: "家" },
    { label: "标准商品", value: stats.productCount, unit: "款" },
    { label: "聚合报价", value: stats.offerCount, unit: "条" },
    { label: "有货报价", value: stats.inStockOfferCount, unit: "条" },
  ];

  return (
    <main>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "CardHunter",
          alternateName: ["CardHunter 卡网搜索", "卡网搜索引擎"],
          url: "/",
          inLanguage: "zh-CN",
          description: "聚合发卡网商品报价、库存与店铺信息的卡网搜索引擎。",
          potentialAction: {
            "@type": "SearchAction",
            target: "/search?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="ch-hero-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="ch-shell relative pb-12 pt-12 sm:pt-16 md:pb-16">
          <div className="mx-auto max-w-3xl text-center">
            <p className="ch-kicker">CardHunter · 卡网搜索引擎</p>
            <h1 className="ch-display mt-5 text-balance text-4xl text-ink sm:text-5xl md:text-[3.35rem] md:leading-[1.18]">
              一个搜索框，搜遍<span className="text-brand">卡网商品</span>与<span className="text-brand">店铺</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-8 text-muted">
              输入商品名、品牌或卡网名，CardHunter 会在聚合的发卡网报价里找出匹配的商品：看有货最低价、交付方式、库存与更新时间，再回到原站核验下单。
            </p>

            <div className="mx-auto mt-8 max-w-2xl">
              <HomeSearch hotKeywords={aliases.hotKeywords} />
            </div>

            <dl className="mx-auto mt-9 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {heroStats.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-line bg-panel/80 px-3 py-3 backdrop-blur-sm"
                >
                  <dt className="text-xs text-muted">{item.label}</dt>
                  <dd className="ch-mono mt-1 text-2xl font-bold leading-none text-ink">
                    {item.value}
                    <span className="ml-1 text-xs font-normal text-faint">{item.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>

            {stats.isDemo ? (
              <p className="mt-4 text-xs text-amber">
                演示数据集：店铺为虚构名称，域名使用 .example 后缀，价格与库存不代表任何真实卡网。
              </p>
            ) : (
              <p className="mt-4 text-xs text-faint">
                数据快照：{shops.filter((shop) => !shop.isDemo).length} 家卡网经公开商品接口采集，最近更新{" "}
                {formatShortDate(stats.lastUpdatedAt)}（北京时间）；价格与库存可能已变化，请以原站为准。
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 品类 */}
      <section className="ch-shell py-12">
        <SectionHeading
          kicker="按品类逛"
          title="你想找哪一类数字商品？"
          description="不确定搜什么时，可以先从品类进入，再在结果里按卡网、价格和交付方式继续筛选。"
        />
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {stats.categories.map((item) => (
            <Link
              key={item.category.id}
              href={`/search?category=${item.category.id}`}
              className="ch-card ch-card-hover group flex flex-col p-4"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <CategoryIcon id={item.category.id} />
                </span>
                <ArrowRight
                  size={15}
                  className="text-faint transition group-hover:translate-x-0.5 group-hover:text-brand"
                  aria-hidden="true"
                />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-ink">{item.category.name}</h3>
              <p className="mt-1 text-xs text-muted">
                {item.productCount} 款商品 · {item.offerCount} 条报价
              </p>
              <p className="mt-2 text-xs text-faint">
                {item.minPrice ? `有货最低 ${formatPrice(item.minPrice)} 起` : "暂无有货报价"}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* 热门商品 + 卡网 */}
      <section className="border-y border-line bg-panel/50">
        <div className="ch-shell grid gap-10 py-12 lg:grid-cols-[1.55fr_1fr]">
          <div>
            <SectionHeading
              kicker="热门商品"
              title="有货低价，一眼看完"
              description="热门商品的当前有货最低价与报价概况，点击进入商品页查看全部卡网报价。"
              action={
                <Link href="/search?sort=price_asc" className="hidden text-sm text-brand hover:underline sm:inline">
                  全部商品 →
                </Link>
              }
            />
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {hotProducts.map((item) => (
                <ProductCard key={item.product.id} item={item} />
              ))}
            </div>
          </div>

          <div>
            <SectionHeading
              kicker="卡网大全"
              title="收录的卡网"
              description="按收录顺序展示，店铺状态、报价数量与最近核验时间一目了然。"
            />
            <div className="mt-5 grid gap-3">
              {featuredShops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} summary={getShopSummary(shop.id)} compact />
              ))}
            </div>
            <Link href="/shops" className="ch-btn ch-btn-ghost mt-4 w-full">
              查看全部 {stats.shopCount} 家卡网
            </Link>
          </div>
        </div>
      </section>

      {/* 怎么用 */}
      <section className="ch-shell py-12">
        <SectionHeading
          kicker="怎么用"
          title="三步，从想买到下单"
          description="CardHunter 负责帮你找到候选商品与报价；是否购买、在哪购买，由你回到原站判断。"
        />
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="ch-card p-5">
                <div className="flex items-center justify-between">
                  <span className="ch-mono text-xs font-semibold text-brand">STEP 0{index + 1}</span>
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="ch-display mt-3 text-lg text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 核验边界 */}
      <section className="border-y border-line bg-panel/50">
        <div className="ch-shell py-12">
          <SectionHeading
            kicker="核验边界"
            title="CardHunter 提供信息，不替任何卡网背书"
            description="我们保留能被回看的事实，最终交易仍然发生在原站。"
            align="center"
          />
          <div className="mx-auto mt-7 grid max-w-5xl gap-3 md:grid-cols-3">
            {boundaries.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="ch-card p-5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-ink">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-muted">{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="ch-shell py-12">
        <SectionHeading kicker="常见问题" title="买之前，先看这几条" align="center" />
        <div className="mx-auto mt-7 max-w-3xl divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {faqs.map((item) => (
            <article key={item.question} className="px-5 py-4">
              <h3 className="text-[0.95rem] font-semibold text-ink">{item.question}</h3>
              <p className="mt-1.5 text-sm leading-7 text-muted">{item.answer}</p>
            </article>
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-muted">
          想了解数据怎么接入、搜索怎么排序？<Link href="/guide" className="ch-link">阅读使用指南</Link>
        </p>
      </section>
    </main>
  );
}
