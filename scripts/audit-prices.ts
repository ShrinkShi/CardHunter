/**
 * 标准商品最低价抽查（扩源 / 调整规则后运行，快速发现误归类与异常低价）。
 *
 * 用法：
 *   npm run audit:prices                 # 每个标准商品列出最便宜的 3 条有货报价
 *   npm run audit:prices -- --limit 5
 *   npm run audit:prices -- --strict     # 发现"疑似非该商品"的报价时以非零状态退出
 *
 * 标记：
 *   [疑似] 标题含 号池 / 加量包 / 额度包 / 流量包 / 一次性 / 试用 / 体验 / Free 普号 —— 很可能不是该标准商品本身
 *   [条件] 标题含 半价 / 资格 / 无质保 / 无售后 / 拼车 / 共享 / 新号 / bug —— 是低价但附带条件的报价
 */
import { offers, products, shopById, isInStock } from "../src/lib/data";

const args = process.argv.slice(2);
const value = (name: string, fallback: string) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const limit = Math.max(1, Number.parseInt(value("--limit", "3"), 10) || 3);
const strict = args.includes("--strict");

const SUSPICIOUS_RE =
  /号池|號池|加量包|额度包|額度包|流量包|一次性|试用|試用|体验|體驗|免费|免費|free|补差价|補差價|补差|定金|訂金|订金|补款|三合一|二合一|四合一|多合一|合集|组合套餐|捆绑|捆綁/i;
const CONDITIONAL_RE =
  /半价|半價|资格|資格|无质保|無質保|无售后|無售後|拼车|拼車|共享|新号|新號|bug|Bug|接码|接碼|三人车|三人車|车位|車位|旧版|舊版/i;

interface Row {
  price: number;
  title: string;
  shop: string;
  delivery: string;
  suspicious: boolean;
  conditional: boolean;
}

const rowsByProduct = new Map<string, Row[]>();
for (const offer of offers) {
  if (!isInStock(offer.stockStatus)) continue;
  const list = rowsByProduct.get(offer.productId) ?? [];
  list.push({
    price: offer.price,
    title: offer.title,
    shop: shopById.get(offer.shopId)?.name ?? offer.shopId,
    delivery: offer.delivery,
    suspicious: SUSPICIOUS_RE.test(offer.title),
    conditional: CONDITIONAL_RE.test(offer.title),
  });
  rowsByProduct.set(offer.productId, list);
}

const standard = products.filter((product) => !product.id.startsWith("x-"));
let suspiciousCount = 0;

for (const product of standard) {
  const rows = (rowsByProduct.get(product.id) ?? []).sort((a, b) => a.price - b.price).slice(0, limit);
  if (rows.length === 0) {
    console.log(`- ${product.id.padEnd(24)} ${product.name}（暂无有货报价）`);
    continue;
  }
  console.log(`\n${product.id}  ${product.name}  —— 有货最低 ${rows[0].price} 元（${rows[0].shop}）`);
  for (const row of rows) {
    const flag = row.suspicious ? "[疑似]" : row.conditional ? "[条件]" : "      ";
    if (row.suspicious) suspiciousCount += 1;
    console.log(`   ${flag} ¥${String(row.price).padStart(8)}  ${row.shop.padEnd(14)} ${row.title.slice(0, 60)}`);
  }
}

console.log(`\n共检查 ${standard.length} 个标准商品，疑似误归类报价 ${suspiciousCount} 条。`);
if (strict && suspiciousCount > 0) {
  console.error("✗ 存在疑似误归类的最低价报价，请检查采集规则（resolve-product.ts）或补充排除词。");
  process.exit(1);
}
