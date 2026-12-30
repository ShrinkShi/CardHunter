import { NextResponse } from "next/server";
import { suggest } from "@/lib/search/default-engine";

export const dynamic = "force-dynamic";

/** GET /api/suggest?q= 搜索框自动补全。 */
export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").slice(0, 120);
  return NextResponse.json(
    { query: q, suggestions: suggest(q, 8) },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600" } },
  );
}
