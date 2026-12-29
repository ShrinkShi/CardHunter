import type { Metadata } from "next";
import Link from "next/link";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ShopCard } from "@/components/ShopCard";
import { categories, categoryById, getShopSummary, shops } from "@/lib/data";
import { cn } from "@/lib/format";

export const metadata: Metadata = {
  title: "卡网大全",
  description:
    "CardHunter 收录的卡网（发卡站）目录：查看每家卡网的品类、商品数、报价数、有货情况、最近核验时间与风险提示。",
  alternates: { canonical: "/shops" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ShopsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = Array.isArray(params.category) ? params.category[0] : params.category;
  const activeCategory = raw && categoryById.has(raw) ? raw : "";

  const list = shops
    .filter((shop) => !activeCategory || shop.categories.includes(activeCategory))
    .map((shop) => ({ shop, summary: getShopSummary(shop.id) }))
    .sort(
      (a, b) =>
        Number(Boolean(b.shop.featured)) - Number(Boolean(a.shop.featured)) ||
        Number(b.shop.status === "active") - Number(a.shop.status === "active") ||
        b.summary.offerCount - a.summary.offerCount ||
        a.shop.name.localeCompare(b.shop.name, "zh-CN"),
    );

  return (
    <main className="ch-shell pb-16 pt-10">
      <header className="max-w-3xl">
        <p className="ch-kicker">卡网大全</p>
        <h1 className="ch-display mt-2 text-3xl text-ink sm:text-4xl">收录的 {shops.length} 家卡网</h1>
        <p className="mt-3 text-sm leading-7 text-muted">
          按品类浏览收录的发卡网：看店铺系统类型、经营状态、商品与报价数量、有货情况和最近核验时间。点击任意卡网查看它的全部在售商品。
        </p>
      </header>

      <nav aria-label="按品类筛选卡网" className="mt-6 flex flex-wrap gap-2">
        <Link href="/shops" className={cn("ch-chip", !activeCategory && "ch-chip-active")}>
          全部品类
        </Link>
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/shops?category=${category.id}`}
            className={cn("ch-chip", activeCategory === category.id && "ch-chip-active")}
          >
            <CategoryIcon id={category.id} size={12} />
            {category.shortName}
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-xs text-faint">
        共 {list.length} 家{activeCategory ? `（${categoryById.get(activeCategory)?.name}）` : ""}
      </p>

      {list.length === 0 ? (
        <div className="ch-card mt-6 p-8 text-center text-sm text-muted">
          这个品类下暂时没有收录的卡网。
          <Link href="/shops" className="ch-link ml-1">
            查看全部
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ shop, summary }) => (
            <ShopCard key={shop.id} shop={shop} summary={summary} />
          ))}
        </div>
      )}

      <p className="mt-6 text-xs text-faint">
        当前为演示数据集：店铺为虚构名称，域名使用 .example 后缀，不代表任何真实卡网。
      </p>
    </main>
  );
}
