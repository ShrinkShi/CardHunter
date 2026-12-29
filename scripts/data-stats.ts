/**
 * 打印数据集概览，方便核对当前数据规模与演示状态。
 * 用法：npm run data:stats
 */
import { getDatasetStats, aliases, meta } from "../src/lib/data";

const stats = getDatasetStats();

console.log(`CardHunter 数据集 v${meta.version}${meta.demo ? "（演示数据）" : ""}`);
console.log(`生成时间：${meta.generatedAt}`);
console.log(`店铺：${stats.shopCount}（正常营业 ${stats.activeShopCount}）`);
console.log(`商品：${stats.productCount} 款 / 报价：${stats.offerCount} 条（有货 ${stats.inStockOfferCount} 条）`);
console.log(`最近报价更新：${stats.lastUpdatedAt}`);
console.log("\n品类分布：");
for (const item of stats.categories) {
  console.log(
    `  - ${item.category.name.padEnd(10, " ")} 商品 ${String(item.productCount).padStart(2)} / 报价 ${String(item.offerCount).padStart(3)} / 有货 ${String(item.inStockOfferCount).padStart(3)} / 有货最低 ${item.minPrice ?? "—"}`,
  );
}
console.log(`\n热门搜索词：${aliases.hotKeywords.join("、")}`);
