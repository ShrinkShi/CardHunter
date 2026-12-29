# 变更记录

## 2026-12-29 - 初始化 CardHunter 卡网搜索引擎（首轮）

### 变更范围
- 新建 Next.js 16 工程与全部页面、组件、API；
- 新建数据模型与演示数据集；
- 新建检索引擎、URL 状态、测试与数据脚本；
- 新建 README、docs、开发记录。

### 具体改动
- 工程：`package.json`（dev / build / start / lint / typecheck / test / data:* / import:feed / smoke:ui）、`tsconfig.json`、`next.config.ts`、`postcss.config.mjs`、`eslint.config.mjs`、`.gitignore`、`.env.example`；
- 数据：`src/data/{categories,shops,products,offers,aliases,dataset-meta}.json`，由 `scripts/seed-demo-data.mjs` 确定性生成（10 品类 / 12 店铺 / 51 商品 / 167 报价）；
- 检索：`src/lib/search/{text,types,engine,params}.ts` — bigram 分词、别名扩展、意图短语、锚点 + 覆盖率 0.6、BM25（k1=1.2, b=0.75）、库存/时效/热门加权、商品聚合、有货最低价、分面、排序、分页、suggest；
- 数据层：`src/lib/{types,data,labels,format}.ts` — 查找表、统计、`summarizePrices`、`getShopSummary`、`getHotProductSummaries`；
- 页面：`/`、`/search`、`/products/[id]`、`/shops`、`/shops/[id]`、`/guide`、`error.tsx`、`not-found.tsx`、`sitemap.ts`、`robots.ts`、`icon.svg`；
- API：`/api/search`、`/api/suggest`、`/api/overview`；
- 组件：`SiteHeader`、`SiteFooter`、`SearchInput`、`HomeSearch`、`SearchExperience`、`ProductCard`、`ShopCard`、`OfferLine`、`badges`、`CategoryIcon`、`SectionHeading`、`Logo`、`ThemeToggle`、`JsonLd`；
- 脚本：`validate-data.ts`、`data-stats.ts`、`import-feed.ts`、`smoke-ui.mjs`；
- 测试：`tests/text.test.ts`、`tests/search.test.ts`、`tests/data.test.ts`（33 个用例）；
- 文档：`README.md`、`docs/{PROJECT_STRUCTURE,DEVELOPMENT,DATA,API}.md`、`assets/screenshots/*.png`、`.dev-records/*`。

### 验证情况
- `npm test`：33/33 通过；
- `npm run lint`：0 error / 0 warning；
- `npx tsc --noEmit`：通过；
- `npm run build`：成功，71 个静态页面 + 3 个动态 API 路由；
- `next start -p 3100` 后 12 个路由/接口均返回 200；
- Chrome headless 截图检查首页、搜索页、商品页、移动端搜索页；
- `npm run smoke:ui`：20/20 通过（输入联想、跳转、输入即搜、筛选、排序、清除、加载更多、页签、主题、商品页、店铺页、空态、控制台无错误）；
- `npm run data:validate`：通过。

### 风险
- 数据为演示数据，不包含真实卡网；
- 尚未接入真实采集器；`import-feed` 已实现但未用真实 feed 验证；
- 未配置真实部署环境（Vercel / Docker 等）。
