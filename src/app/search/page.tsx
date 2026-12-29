import type { Metadata } from "next";
import { SearchExperience } from "@/components/SearchExperience";
import { aliases, categories, shops } from "@/lib/data";
import { search } from "@/lib/search/engine";
import { parseSearchState, toSearchRequest } from "@/lib/search/params";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const state = parseSearchState(await searchParams);
  const title = state.q ? `“${state.q}” 的搜索结果` : "搜索卡网商品与店铺";
  const description = state.q
    ? `在 CardHunter 搜索“${state.q}”：查看相关卡网商品报价、有货最低价、库存、交付方式与店铺信息。`
    : "搜索卡网商品与店铺：按品类、价格、交付方式和有货状态筛选比价。";
  return {
    title,
    description,
    alternates: { canonical: state.q ? `/search?q=${encodeURIComponent(state.q)}` : "/search" },
    robots: { index: Boolean(state.q), follow: true },
  };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const state = parseSearchState(await searchParams);
  const result = search(toSearchRequest(state));

  return (
    <SearchExperience
      initialState={state}
      initialResult={result}
      hotKeywords={aliases.hotKeywords}
      shopOptions={shops.map((shop) => ({ id: shop.id, name: shop.name }))}
      categoryOptions={categories.map((category) => ({
        id: category.id,
        name: category.name,
        shortName: category.shortName,
      }))}
    />
  );
}
