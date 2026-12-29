import { NextResponse } from "next/server";
import { aliases, getDatasetStats, meta } from "@/lib/data";

export const dynamic = "force-dynamic";

/** GET /api/overview 数据集概览、热门搜索词与品类统计。 */
export function GET() {
  const stats = getDatasetStats();
  return NextResponse.json(
    {
      name: meta.name,
      version: meta.version,
      generatedAt: meta.generatedAt,
      demo: meta.demo,
      note: meta.note,
      stats,
      hotKeywords: aliases.hotKeywords,
    },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600" } },
  );
}
