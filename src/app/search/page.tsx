import type { Metadata } from "next";
import { SearchExperience } from "@/components/SearchExperience";

export const metadata: Metadata = {
  title: "搜索卡网商品与店铺",
  description:
    "搜索卡网商品与店铺：按品类、价格、交付方式和有货状态筛选比价。支持中文、英文、别名与拼音搜索。",
  alternates: { canonical: "/search" },
};

/**
 * 搜索页为纯静态页面：数据以 /search-dataset.json 静态文件提供，
 * 由 SearchExperience 在浏览器端加载索引并完成全部检索（兼容 GitHub Pages 静态导出）。
 */
export default function SearchPage() {
  return <SearchExperience />;
}
