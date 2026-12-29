/**
 * 依次运行 registry 中所有启用的采集来源（当前支持 platform=dujiaoka）。
 *
 * 用法：
 *   npm run collect:all              # 采集全部启用来源，写入 data/feeds/<id>.json
 *   npm run collect:all -- --dry-run # 只打印统计，不写文件
 *   npm run collect:all -- --only ac-card
 */
import { collectDujiao, feedOutputPath, loadDatasetContext, loadSources, writeFeed } from "./dujiao";
import { collectKami } from "./kami";
import { collectPublicProductsApi } from "./public-products";

const SUPPORTED_PLATFORMS = new Set(["dujiaoka", "public-products", "kami"]);

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;

  const sources = loadSources().filter(
    (source) =>
      source.enabled !== false && SUPPORTED_PLATFORMS.has(source.platform) && (!only || source.id === only),
  );
  if (sources.length === 0) {
    console.log("没有启用的采集来源（dujiaoka / public-products），请检查 config/collector-sources.json");
    return;
  }

  const ctx = loadDatasetContext();
  let succeeded = 0;

  for (const source of sources) {
    try {
      const { feed, stats } =
        source.platform === "public-products"
          ? await collectPublicProductsApi(source, ctx)
          : source.platform === "kami"
            ? await collectKami(source, ctx)
            : await collectDujiao(source, ctx);
      if (!dryRun) writeFeed(feed, feedOutputPath(source.id));
      // 同一轮里后续店铺可复用前面生成的自定义商品
      for (const product of feed.products) {
        ctx.existingProductIds.add(product.id);
        ctx.existingProductNames.set(product.name.toLowerCase(), product.id);
        ctx.productCategoryById.set(product.id, product.category);
      }
      succeeded += 1;
      console.log(
        `✓ ${source.name}（${source.id}）：报价 ${stats.offers} 条（有货 ${stats.inStockOffers} / 缺货 ${stats.outOfStockOffers} / 未知 ${stats.unknownStockOffers}），商品条目 ${stats.productEntries} 个` +
          (dryRun ? "（dry-run）" : ` → data/feeds/${source.id}.json`),
      );
    } catch (error) {
      console.error(`✗ ${source.name}（${source.id}）：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log(`\n完成：${succeeded}/${sources.length} 个来源采集成功。`);
  if (!dryRun && succeeded > 0) {
    console.log("下一步：npm run import:feed -- data/feeds/<id>.json（逐个导入），然后 npm run data:validate && npm test");
  }
  if (succeeded === 0) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(`采集失败：${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
