/**
 * 生成浏览器端检索数据集：public/search-dataset.json（由 src/data/*.json 汇总）。
 *
 * - predev / prebuild 自动运行（npm 生命周期）；
 * - GitHub Pages 静态导出时由 scripts/build-pages.mjs 调用；
 * - 输出文件已加入 .gitignore（构建产物）。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = resolve(ROOT, "src/data");
const OUT = resolve(ROOT, "public/search-dataset.json");

const read = (name) => JSON.parse(readFileSync(resolve(DATA_DIR, name), "utf8"));
const dataset = {
  categories: read("categories.json"),
  shops: read("shops.json"),
  products: read("products.json"),
  offers: read("offers.json"),
  aliases: read("aliases.json"),
  meta: read("dataset-meta.json"),
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(dataset), "utf8");
console.log(
  `✓ public/search-dataset.json：${dataset.shops.length} 店铺 / ${dataset.products.length} 商品 / ${dataset.offers.length} 报价`,
);
