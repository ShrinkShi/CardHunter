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

## 2026-12-29 - 第二轮：采集器与真实数据接入

### 变更范围
- 检索引擎工厂化；新增采集器与来源登记表；接入 3 家真实卡网；测试体系升级；文档与截图更新。

### 具体改动
- `src/lib/search/engine.ts`：`createSearchEngine(data)` 工厂 + `getDefaultEngine()`，索引与辅助函数收进闭包；
- 测试：`tests/fixtures/dataset.ts`、`tests/engine.test.ts`（19）、`tests/collector.test.ts`（11）；`tests/search.test.ts` 的 15 个演示断言标记 `demoSkip`（`meta.demo=false` 时跳过）；
- 采集器：`scripts/collect/taxonomy.ts`（cleanTitle / inferCategory / inferDelivery / matchStandardProduct / hash8 / slugifyAscii）、`dujiao.ts`（fetch + mapDujiaoProducts + resolveStock / resolveStockStatus + CLI）、`run-collectors.ts`；`config/collector-sources.json` 登记 ac-card / mfttai / kapay；
- 数据：`data/feeds/{ac-card,mfttai,kapay}.json`；`src/data/*` 更新为 15 店铺 / 65 商品 / 225 报价；categories 新增 `other`；
- 模型：`stock: null` 表示商家未公开数量，`stockStatus` 独立生效；`format.ts` 新增 `timeValue` / `latestIso`，替换全部时间戳字符串比较；
- 页面：首页 hero 增加"数据快照"提示，指南页改为真实/演示数据并存的动态描述；
- 文档：新增 `docs/COLLECTORS.md`，README / DEVELOPMENT / DATA / PROJECT_STRUCTURE / API 更新；截图更新（新增 shop.png）。

### 验证情况
- `npm test`：63 个（48 pass / 15 skipped demo-only / 0 fail）；
- lint、tsc 通过；`npm run build` 成功（88 个静态页面）；
- `npm run smoke:ui` 20/20；
- 采集 3/3 成功；导入幂等（复跑 0 新增 / 58 更新）；`data:validate` 通过；
- API 复核：`ChatGPT Plus` → 5 家卡网 13 条报价，有货最低 ¥56（MFTT 小铺）；`kapay` → 店铺直接命中。

### 风险
- 采集数据是快照，会过期；标准商品匹配基于标题正则可能误判；仅适配独角数卡新版前台。
