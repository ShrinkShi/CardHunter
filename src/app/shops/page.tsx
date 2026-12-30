import type { Metadata } from "next";
import { ShopsDirectory, type ShopItem } from "@/components/ShopsDirectory";
import { categories, getShopSummary, shops } from "@/lib/data";

export const metadata: Metadata = {
  title: "卡网大全",
  description:
    "CardHunter 收录的卡网（发卡站）目录：查看每家卡网的品类、商品数、报价数、有货情况、最近核验时间与风险提示。",
  alternates: { canonical: "/shops" },
};

/**
 * 卡网大全为静态页面；品类筛选由客户端组件 ShopsDirectory 完成（读取 ?category= 并在本地过滤），
 * 以兼容 GitHub Pages 静态导出（不使用服务端 searchParams）。
 */
export default function ShopsPage() {
  const items: ShopItem[] = shops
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

      <ShopsDirectory
        items={items}
        categories={categories.map((category) => ({
          id: category.id,
          name: category.name,
          shortName: category.shortName,
        }))}
      />

      <p className="mt-6 text-xs text-faint">
        当前为演示数据集：店铺为虚构名称，域名使用 .example 后缀，不代表任何真实卡网。
      </p>
    </main>
  );
}
