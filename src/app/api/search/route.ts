import { NextResponse } from "next/server";
import { search } from "@/lib/search/default-engine";
import { parseSearchState, toSearchRequest } from "@/lib/search/params";

export const dynamic = "force-dynamic";

/**
 * GET /api/search?q=&type=all|product|shop&category=&shop=&stock=in&delivery=&priceMin=&priceMax=&sort=&page=&shopPage=
 *
 * 返回商品聚合结果、卡网结果、facets 与分页信息。
 */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = parseSearchState(searchParams);
  const result = search(toSearchRequest(state));
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
