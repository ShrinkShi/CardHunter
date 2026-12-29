# 开发时间线

## 2026-12-29 16:49 - 项目启动：调研参考项目并搭建 CardHunter

### 用户目标
- 仿照 dimthink/PriceAI 的产品形态，在 ShrinkShi/CardHunter 仓库中制作一个卡网搜索引擎：通过搜索框搜索商品与卡网信息。

### 本轮处理
- 调研 PriceAI（Next.js App Router + JSON 数据集 + 商品聚合/比价页面；Source Available License 限制商业托管，决定不复制其源码，只参考产品形态与信息架构）；
- 确认 CardHunter 仓库初始只有一行 README；
- 搭建 Next.js 16 + React 19 + TypeScript + Tailwind CSS 4 工程；
- 设计数据模型（品类 / 店铺 / 标准商品 / 报价 / 别名）并编写确定性演示数据生成器（12 家虚构店铺、51 款商品、167 条报价，全部 `.example` 域名 + `isDemo`）；
- 独立实现检索引擎：中文 bigram + 英文分词、同义词扩展、意图词、锚点 + 覆盖率门槛、BM25、商品聚合、有货最低价口径、分面、排序、分页、suggest；
- 实现页面：首页、搜索页（SSR + 客户端输入即搜 + URL 同步 + 筛选/排序/加载更多）、商品页、卡网大全、卡网页、使用指南、404 / 错误页；
- 实现 API：`/api/search`、`/api/suggest`、`/api/overview`；
- 实现工具：数据校验、统计、Feed 导入、演示数据生成、浏览器交互冒烟测试；
- 编写 README、docs/（PROJECT_STRUCTURE、DEVELOPMENT、DATA、API）、.env.example；
- 验证：33 个单元测试、ESLint、tsc、`next build`（71 个静态页面）、12 个路由 HTTP 200、Chrome headless 截图（首页/搜索页/商品页/移动端）、`smoke:ui` 20/20。

### 关键结论
- PriceAI 的许可证不允许直接复用其代码或做竞争性托管，CardHunter 采用独立实现；
- 中文查询用 bigram + 锚点/覆盖率比 Intl.Segmenter 更可靠（Segmenter 会把「百度网盘」切成单字）；
- 品类关键词里混入品牌名会导致跨品类误召回，已收紧为品类通用词；
- 搜索页输入框必须同时更新 `state.q` 才能触发输入即搜（冒烟测试发现）。

### 影响文件
- `package.json`、`tsconfig.json`、`next.config.ts`、`postcss.config.mjs`、`eslint.config.mjs`、`.gitignore`、`.env.example`
- `src/lib/types.ts`、`src/lib/data.ts`、`src/lib/labels.ts`、`src/lib/format.ts`
- `src/lib/search/text.ts`、`types.ts`、`engine.ts`、`params.ts`
- `src/data/*.json`（6 个文件）
- `src/app/layout.tsx`、`globals.css`、`page.tsx`、`search/page.tsx`、`products/[id]/page.tsx`、`shops/page.tsx`、`shops/[id]/page.tsx`、`guide/page.tsx`、`error.tsx`、`not-found.tsx`、`sitemap.ts`、`robots.ts`、`icon.svg`
- `src/app/api/search/route.ts`、`suggest/route.ts`、`overview/route.ts`
- `src/components/*`（18 个组件）
- `scripts/seed-demo-data.mjs`、`validate-data.ts`、`data-stats.ts`、`import-feed.ts`、`smoke-ui.mjs`
- `tests/text.test.ts`、`search.test.ts`、`data.test.ts`
- `README.md`、`docs/PROJECT_STRUCTURE.md`、`docs/DEVELOPMENT.md`、`docs/DATA.md`、`docs/API.md`
- `assets/screenshots/*.png`

### 后续事项
- 接入真实卡网数据（需要用户提供目标卡网 / 采集来源）；
- 采集器、价格历史、用户提交、数据库迁移、部署示例（见 backlog.md）。
