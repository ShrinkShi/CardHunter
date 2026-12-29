/**
 * 把采集时自动生成的自定义商品（x- 开头）合并到标准商品。
 *
 * 用法：
 *   npm run merge:product -- --list                                   # 查看自定义商品与报价数
 *   npm run merge:product -- --from x-gpt-5x-pro --to chatgpt-pro     # 合并（--dry-run 只预览）
 *
 * 行为：
 * 1. 把 --from 商品的全部报价 productId 改为 --to；
 * 2. 从 src/data/products.json 移除 --from；
 * 3. 把映射写入 config/product-overrides.json（byCustomId + byTitle），后续采集时同一标题自动归入目标商品。
 *
 * 注意：合并后建议运行 npm run data:validate && npm test；重新采集时该商品会直接归入标准商品。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = resolve(ROOT, "src/data");
const OVERRIDES_FILE = resolve(ROOT, "config/product-overrides.json");
const OVERRIDES_NOTE =
  "把采集时自动生成的自定义商品（x- 开头）合并到标准商品的映射。byTitle 以清洗后的商品标题（小写）为键；byCustomId 以自定义商品 id 为键。由 npm run merge:product 维护，也可手工编辑。";

interface Product {
  id: string;
  name: string;
  category: string;
  [key: string]: unknown;
}
interface Offer {
  id: string;
  productId: string;
  title: string;
  [key: string]: unknown;
}
interface Overrides {
  note?: string;
  byTitle: Record<string, string>;
  byCustomId: Record<string, string>;
}

const args = process.argv.slice(2);
const value = (name: string) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const dryRun = args.includes("--dry-run");

const products = JSON.parse(readFileSync(resolve(DATA_DIR, "products.json"), "utf8")) as Product[];
const offers = JSON.parse(readFileSync(resolve(DATA_DIR, "offers.json"), "utf8")) as Offer[];

let overrides: Overrides = { note: OVERRIDES_NOTE, byTitle: {}, byCustomId: {} };
if (existsSync(OVERRIDES_FILE)) {
  try {
    const raw = JSON.parse(readFileSync(OVERRIDES_FILE, "utf8")) as Partial<Overrides>;
    overrides = {
      note: typeof raw.note === "string" ? raw.note : OVERRIDES_NOTE,
      byTitle: raw.byTitle && typeof raw.byTitle === "object" ? raw.byTitle : {},
      byCustomId: raw.byCustomId && typeof raw.byCustomId === "object" ? raw.byCustomId : {},
    };
  } catch {
    // 配置文件损坏时用空映射覆盖
  }
}

if (args.includes("--list")) {
  const counts = new Map<string, number>();
  for (const offer of offers) counts.set(offer.productId, (counts.get(offer.productId) ?? 0) + 1);
  const custom = products
    .filter((product) => product.id.startsWith("x-"))
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.id.localeCompare(b.id));
  console.log(`自定义商品（x- 开头）共 ${custom.length} 个，按报价数排序：\n`);
  for (const product of custom) {
    console.log(
      `  ${product.id.padEnd(42)} ${String(counts.get(product.id) ?? 0).padStart(3)} 条  [${product.category.padEnd(15)}]  ${product.name.slice(0, 46)}`,
    );
  }
  console.log("\n合并用法：npm run merge:product -- --from <自定义商品id> --to <标准商品id> [--dry-run]");
  process.exit(0);
}

const fromId = value("--from");
const toId = value("--to");
if (!fromId || !toId) {
  console.error("用法：npm run merge:product -- --from <x-...> --to <标准商品id> [--dry-run]  |  --list");
  process.exit(1);
}

const from = products.find((product) => product.id === fromId);
const to = products.find((product) => product.id === toId);
if (!from) {
  console.error(`找不到商品 ${fromId}（可先运行 npm run merge:product -- --list 查看自定义商品）`);
  process.exit(1);
}
if (!fromId.startsWith("x-")) {
  console.error(`--from 必须是自定义商品（x- 开头）：${fromId}`);
  process.exit(1);
}
if (!to) {
  console.error(`找不到目标商品 ${toId}`);
  process.exit(1);
}
if (toId.startsWith("x-")) {
  console.error("--to 必须是标准商品（非 x- 开头）");
  process.exit(1);
}

const affected = offers.filter((offer) => offer.productId === fromId);
if (dryRun) {
  console.log(
    `（dry-run）将把 ${affected.length} 条报价从「${from.name}」(${fromId}) 合并到「${to.name}」(${toId})，并删除自定义商品、写入 config/product-overrides.json。`,
  );
  process.exit(0);
}

for (const offer of affected) offer.productId = toId;
const remainingProducts = products.filter((product) => product.id !== fromId);

overrides.byCustomId[fromId] = toId;
overrides.byTitle[from.name.toLowerCase()] = toId;
for (const offer of affected) {
  const key = String(offer.title).toLowerCase();
  if (key && key !== from.name.toLowerCase()) overrides.byTitle[key] = toId;
}

writeFileSync(resolve(DATA_DIR, "products.json"), `${JSON.stringify(remainingProducts, null, 2)}\n`, "utf8");
writeFileSync(resolve(DATA_DIR, "offers.json"), `${JSON.stringify(offers, null, 2)}\n`, "utf8");
writeFileSync(OVERRIDES_FILE, `${JSON.stringify(overrides, null, 2)}\n`, "utf8");

console.log(
  `✓ 已把 ${affected.length} 条报价从「${from.name}」(${fromId}) 合并到「${to.name}」(${toId})，删除自定义商品并写入 config/product-overrides.json。`,
);
console.log("建议运行 npm run data:validate && npm test；下次采集时该标题会自动归入目标商品。");
