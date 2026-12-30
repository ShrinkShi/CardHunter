# 开发文档

## 环境要求

- Node.js ≥ 20.9（开发与验证使用 Node 24.15）
- npm（仓库使用 `package-lock.json`）
- 可选：本机 Chrome / Edge（仅 `npm run smoke:ui` 需要）

## 安装与启动

```bash
npm install
npm run dev          # http://localhost:3000
```

生产模式：

```bash
npm run build
npm run start        # 默认 3000 端口，可用 -- -p 3100 指定
```

环境变量见 `.env.example`：`NEXT_PUBLIC_SITE_URL`（默认 `http://localhost:3000`）。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 开发服务（Turbopack） |
| `npm run build` / `npm run start` | 生产构建 / 启动 |
| `npm run lint` | ESLint 9（`eslint-config-next` 的 core-web-vitals + typescript 规则） |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | 单元测试：`node --import tsx --test tests/*.test.ts` |
| `npm run data:validate` | 数据集校验（失败时非零退出） |
| `npm run data:stats` | 数据集统计 |
| `npm run import:feed -- <feed.json> [--dry-run]` | 导入外部 Feed |
| `npm run collect:all` | 采集 registry 中启用的独角数卡来源，输出 `data/feeds/<id>.json` |
| `npm run collect:dujiao -- --source <id>` | 采集单个独角数卡来源（或 `--url <baseUrl> --id <id> --name <名称>`） |
| `npm run collect:public -- --source <id>` | 采集单个 public-products 来源（`/api/products`） |
| `npm run collect:kami -- --source <id>` | 采集单个 Kami 风格来源（`/user/api/index/commodity`） |
| `npm run merge:product -- --list` / `--from <x-...> --to <标准商品>` | 查看 / 合并自定义商品（写入 `config/product-overrides.json`） |
| `npm run audit:prices [-- --strict]` | 标准商品最低价审计（Top-N 有货报价 + 疑似误归类 / 条件标记） |
| `npm run smoke:ui` | 浏览器交互冒烟测试（需先启动服务） |
| `node scripts/seed-demo-data.mjs` | 重新生成演示数据 |

> Windows 上如果 `npx tsx` 报 `'D:\Program' is not recognized`，是因为 Node 安装路径含空格；npm 脚本（`npm test`、`npm run data:*`）与 `node node_modules/tsx/dist/cli.mjs` 不受影响。

## 测试

### 单元测试（83 个）

- `tests/text.test.ts`（4）：归一化、分词（中文 bigram / 英文单词 / 单字）、带位置分词；
- `tests/engine.test.ts`（19）：基于夹具数据集 `tests/fixtures/dataset.ts` 的引擎行为 —— 精确命中、有货最低价口径、仅看有货、中文别名与意图词、防误召回、无有货兜底、筛选、排序、分页、分面、店铺检索、`type` 过滤、浏览模式、无结果、价格区间容错、确定性、`suggest`、多实例隔离；
- `tests/search.test.ts`（18）：默认引擎 + 仓库数据集的行为（含拼音搜索 `weiruan / naifei / wangpan / youxi`）；其中 16 个依赖演示数据具体内容的断言，在数据集不是纯演示（`meta.demo=false`）时自动跳过；
- `tests/data.test.ts`（13）：ID 唯一、引用完整、字段合法、演示边界、别名配置（含拼音词）、`summarizePrices`、统计一致性、URL 状态解析与构建往返；
- `tests/collector.test.ts`（22）：`cleanTitle`（营销标签 / 品牌标签）/ `inferCategory` / `inferDelivery` / `matchStandardProduct` / `matchAllStandardProducts` / `specImpliesDifferentTier` / `hasTierMultiplier`、库存解析、`mapDujiaoProducts`（标准商品匹配、多 SKU、多档位 SKU 拆分、多倍档位、自定义商品、幂等 id）、`mapPublicApiProducts`（规格组、暂停/隐藏/免费商品）、`collectDujiao` / `collectPublicProductsApi`（注入假 fetch）、`offerCaveat` 提示识别、`productOverrides` 人工合并映射、档位标准商品（Grok / ChatGPT Pro 5X-20X-50X / Codex 额度 / Gemini Ultra / Claude Ultra）归并与不误归（含号池 / 额度包 / Free 普号 / Codex 授权的排除）、Kami 库存解析与 `mapKamiItems` / `collectKami`（分页）；
- `tests/history.test.ts`（7）：北京时间自然日分桶、每日有货最低价聚合（跨店铺取最低、缺货忽略、同日取最新快照）、时间窗口、历史最低/最高/首次对比、空序列、全缺货日不生成价格点。

> 接入真实卡网后，`npm test` 会自动跳过依赖演示数据内容的断言（`meta.demo=false` 时），引擎行为的回归由夹具测试保证。

### 浏览器冒烟（20 项）

`scripts/smoke-ui.mjs` 使用 `playwright-core` 驱动本机 Chrome/Edge（不下载浏览器），检查：首页联想 → 回车跳转 → 搜索页输入即搜 → 仅看有货 → 排序 → 清除筛选 → 浏览模式 12 条 → 加载更多 → 卡网页签 → 主题切换 → 商品页 / 店铺页 → 无结果空态 → 控制台无错误。

```bash
npm run build
npm run start -- -p 3100
# 另开终端
npm run smoke:ui
# 自定义地址 / 浏览器
SMOKE_BASE_URL=http://127.0.0.1:3000 CHROME_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe" npm run smoke:ui
```

## 搜索模块

目录 `src/lib/search/`：

| 文件 | 职责 |
| --- | --- |
| `text.ts` | `normalizeText`（NFKC、小写、标点转空格）、`tokenize`（中文 bigram + 英文数字词）、`tokenizeWithSpans`（带位置，用于识别意图片段） |
| `types.ts` | `SearchRequest`、`SearchResult`、`ProductHit`、`ShopHit`、`SearchFacets` 等类型 |
| `engine.ts` | 索引构建、BM25 打分、过滤、聚合、分面、排序、分页、`suggest`；导出 `createSearchEngine(dataset)` 工厂与默认引擎单例（`search` / `suggest` / `getDefaultEngine`） |
| `params.ts` | URL 状态 `SearchState` 的解析 / 校验 / 构建（`parseSearchState`、`toSearchRequest`、`buildSearchParams`、`buildSearchHref`） |

### 引擎工厂与浏览器端检索

```ts
// 浏览器端（src/lib/client/search-client.ts）：加载静态数据集后构建引擎
import { loadClientSearch, getClientEngine } from "@/lib/client/search-client";
const { dataset, engine } = await loadClientSearch();     // fetch /search-dataset.json
engine.search({ q: "ChatGPT Plus" });

// Node / 脚本：默认引擎（src/lib/search/default-engine.ts，读取 src/data）
import { search, suggest } from "@/lib/search/default-engine";
const result = search({ q: "ChatGPT Plus" });

// 任意数据集：测试 / 多数据集场景
import { createSearchEngine } from "@/lib/search/engine";
const engine = createSearchEngine(customDataset);
```

`engine.ts` 是纯函数实现（不依赖 Node API，不读取模块级全局数据），因此同一份代码既跑在 Node 也跑在浏览器；`default-engine.ts` 负责 Node 侧的默认引擎（读取 `src/data` 单例）。`tests/engine.test.ts` 使用 `tests/fixtures/dataset.ts` 夹具，因此采集 / 导入真实数据不会让引擎行为测试失效。

### GitHub Pages 静态导出（`npm run build:pages`）

- `scripts/build-static-data.mjs` 把 `src/data/*.json` 汇总为 `public/search-dataset.json`（predev / prebuild 自动运行，已 gitignore）；
- `scripts/build-pages.mjs` 临时把 `src/app/api` 改名为 `src/app/_api`（静态导出不支持动态 Route Handler），以 `GITHUB_PAGES=true` 运行 `next build`（`output: export`、`basePath=/CardHunter`、`trailingSlash: true`），结束后恢复；
- 静态模式下：`/search` 是静态壳，`SearchExperience` 在浏览器端加载数据集、建索引并完成全部检索；`/shops` 的品类筛选由客户端组件 `ShopsDirectory` 完成；`SearchInput` 的联想来自浏览器端引擎；
- 所有站内 `<Link>` 统一使用 `src/components/AppLink.tsx`（`prefetch={false}`）：静态导出下 Next 预取的 `__next.xxx.__PAGE__.txt` 在纯静态主机上会 404；
- `metadata.icons` 不再手写 `/icon.svg`（basePath 不会被自动加前缀），改用文件式 `src/app/icon.svg`（Next 自动带 basePath）。

### 索引

`engine.ts` 在模块首次使用时惰性构建索引（进程内单例）：

- **报价文档**（每条 offer 一篇）：字段权重 — 商品名 4、别名 2.5、品牌 2、商品标签 1.2、商品描述 0.6、原站标题 2.5、报价标签 1.2、品类名/短名/关键词 1.2、品类 ID 0.8、卡网名 1.0。加权词频写入 `Map<term, tf>`，文档长度为加权 token 总数；倒排表 `term → [{doc, tf}]`。
- **店铺文档**（每家 shop 一篇）：店名 4、域名 1.5、标签 2、描述 1.2、品类信息 1.5、卡网系统名 1.5、风险提示 0.3。
- **别名表**：`aliases.groups` 中单 token 词两两互为扩展，权重 0.75。
- **意图短语**：`aliases.intentTerms` 归一化后按位置在查询里匹配。

### 查询打分

```
score_doc = BM25(expanded query terms) × (0.4 + 0.6 × coverage)
```

- BM25：`k1 = 1.2`、`b = 0.75`、`idf = ln(1 + (N - df + 0.5) / (df + 0.5))`；
- 查询 token 扩展为 `{term, weight}`：原词权重 1，同义词 0.75；意图词整体 ×0.35；
- **锚点**：查询里第一个非意图 token 必须命中（全为意图词时取第一个 token）；
- **覆盖率**：命中的必选 token 数 / 必选 token 数（全为意图词时用全部 token），需 ≥ 0.6；
- 通过门槛后再叠加：短语命中 ×1.2、标准商品名 / 别名精确命中 `×1.3 + 3`、库存（有货 ×1.06 / 库存紧张 ×1.03 / 缺货 ×0.82）、时效（≤2 天 ×1.03、≤7 天 ×1.01）、热门商品 ×1.04、重点收录卡网 ×1.01（店铺文档 ×1.02）。

### 聚合

- 命中的报价按 `productId` 聚合：`score = max(offer score) + min(0.6, 0.06 × (offerCount - 1))`；
- `minPrice` / `maxPrice` / `priceBasis`：有货报价（`in_stock` + `low_stock`）存在时取有货区间；否则退回全部报价并标记 `any`；
- 卡片展示的 `offers`：有货优先、价格升序，最多 3 条；
- 店铺结果 = 直接命中（店铺索引）∪ 间接命中（有匹配报价的店铺），合并得分 `max(direct, derived × 0.9) + 0.15 × derived`（两者都有时）。

### 排序

| sort | 商品 | 卡网 |
| --- | --- | --- |
| `relevance` | score → 有货数 → 更新时间 → 最低价 | score → 重点收录 → 有货数 → 名称 |
| `price_asc` / `price_desc` | `minPrice` | `minPrice` |
| `offers` | `offerCount` | `offerCount` |
| `updated` | `updatedAt` | `shop.lastCheckedAt` |

### 修改检索行为

- 调整字段权重 / 阈值：`engine.ts` 顶部常量与 `buildIndex`、`scoreDocument`、`boostOfferScore`；
- 调整同义词 / 意图词：`src/data/aliases.json`（或 `scripts/seed-demo-data.mjs` 后重新生成演示数据）。别名组里包含常用拼音（`weiruan`、`naifei`、`wangpan`、`youxi`、`huiyuan`、`daichong` 等），新增拼音词时同步更新 `scripts/seed-demo-data.mjs` 的 `ALIAS_GROUPS`；
- 调整 URL 参数：`params.ts` 的 `SearchState` 与 `parseSearchState`；
- 修改后请同步更新 `tests/` 中的断言并运行 `npm test`。

## 客户端 / 服务端边界

- `src/lib/data.ts` 会导入全部 JSON 数据集，**只能被服务端组件、Route Handler、脚本引用**；
- 客户端组件（`"use client"`）需要的常量请从 `src/lib/labels.ts`、`src/lib/format.ts`、`src/lib/types.ts`、`src/lib/search/params.ts`、`src/lib/search/types.ts` 引用；
- 搜索页由服务端组件 `src/app/search/page.tsx` 解析 `searchParams`、调用 `search()` 得到初始结果，再把 `initialState`、`initialResult`、`shopOptions`、`categoryOptions`、`hotKeywords` 作为 props 传给客户端组件 `SearchExperience`；
- `SearchExperience` 内部：状态变化 → `history.replaceState` 同步 URL → 160ms 防抖 → `fetch('/api/search?...')` → 替换结果；「加载更多」直接请求下一页并追加；`popstate` 时从 URL 还原状态。

## 样式系统

设计概念：「卡网档案室 / 检索台」—— 暖纸色底、墨绿主色、琥珀价格标记、衬线标题、等宽数字、卡片式档案结果。

- 设计 token 在 `src/app/globals.css` 的 `:root` 与 `[data-theme="dark"]` 中（`--paper`、`--panel`、`--ink`、`--muted`、`--line`、`--brand`、`--amber`、`--danger` 等）；
- `@theme inline` 把 token 映射为 Tailwind 颜色（`bg-panel`、`text-ink`、`border-line`、`text-brand`…），`dark:` 变体由 `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *))` 定义；
- 组件类：`ch-shell`（容器）、`ch-card` / `ch-card-hover`、`ch-btn` / `ch-btn-primary` / `ch-btn-ghost`、`ch-input` / `ch-select`、`ch-chip`、`ch-badge-*`、`ch-kicker`、`ch-display`、`ch-mono`、`ch-prose`、`ch-hero-grid`；
- 主题初始化：`layout.tsx` 中的内联脚本在首屏渲染前读取 `localStorage['cardhunter-theme']` 或系统偏好，写入 `html[data-theme]`；`ThemeToggle` 不依赖 React 状态，图标由 CSS `dark:` 切换，避免水合不一致；
- 时间统一用 `src/lib/format.ts` 按 `Asia/Shanghai` 格式化为绝对时间（`formatShortDate` 等），避免服务端 / 客户端相对时间不一致。

## 数据看板与最低价审计

- `/status`（`src/app/status/page.tsx`）：构建期静态页面，展示数据集规模、每家卡网的报价 / 有货 / 最近核验 / 历史快照数、采集来源登记表（`src/lib/sources.ts` 读取 `config/collector-sources.json`）。重新采集后需重新构建。
- `scripts/audit-prices.ts`：对每个标准商品列出最便宜的有货报价，标记 `[疑似]`（号池 / 额度包 / 补差价 / 三合一 等）与 `[条件]`（半价 / 资格 / 无质保 / 拼车 等）；`--strict` 用于扩源后的回归检查。

## 采集器

采集器位于 `scripts/collect/`，来源登记在 `config/collector-sources.json`，输出 feed 到 `data/feeds/<id>.json`，再用 `npm run import:feed` 导入。当前有三个适配器：`dujiao.ts`（独角数卡 `/api/v1/public/products`）、`public-products.ts`（`/api/products` 公开商品接口，如猫咔 CatCard）与 `kami.ts`（Kami 风格卡密站 `/user/api/index/commodity`）；两者共用 `taxonomy.ts`（文本清洗、品类 / 交付推断、标准商品匹配规则）与 `resolve-product.ts`（规格优先、多倍档位、自定义商品解析）。详细说明（字段映射、品类推断、标准商品匹配、多 SKU 档位拆分、完整 feed 替换、幂等与合规）见 [COLLECTORS.md](COLLECTORS.md)。

## 价格历史与报价提示

- `src/lib/history.ts`：`buildDailyPricePoints`（纯函数，按北京时间自然日聚合多店铺快照中的有货最低价）、`summarizePriceHistory`（历史最低/最高/首次对比）、`getProductPriceHistory`（读取 `data/history/*.json`，进程内缓存）。快照由 `scripts/import-feed.ts` 在每次导入后写入（`data/history/<shopId>.json`，与上一快照一致时只刷新时间，最多保留 90 个）。商品页的「价格走势」区块在快照 ≥2 个采集日时显示 `PriceSparkline` 折线图与统计。
- `src/lib/caveats.ts`：`offerCaveat(title)` 从原站标题识别「需资格/搭配」「无质保」「下单前看说明」，在 `OfferLine` 与商品页报价行以 `ch-badge-warn` 徽标展示，避免低价报价的条件被隐藏。

## 新增页面 / 组件

1. 服务端页面放在 `src/app/<route>/page.tsx`，需要交互的部分拆成 `"use client"` 组件放在 `src/components/`；
2. 复用 `SectionHeading`、`ProductCard`、`ShopCard`、`OfferLine`、`badges.tsx`、`CategoryIcon` 等现有组件；
3. 新品类如果要用专属图标，在 `src/components/CategoryIcon.tsx` 的 `ICONS` 中登记（未登记的回退为 `Boxes`）；
4. 页面 metadata 使用 Next.js `Metadata`，需要 SEO 的页面补充 `alternates.canonical`，新路由记得加入 `src/app/sitemap.ts`。

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 搜索页输入不刷新 | 确认 `SearchExperience` 中 `SearchInput.onChange` 同时调用了 `update({ q: value.trim() })`；查看浏览器 Network 是否有 `/api/search` 请求 |
| 演示数据被当成真实数据 | 检查 `isDemo` 与 `.example` 域名；`npm run data:validate` 会拦截违规记录 |
| 导入后页面没变化 | 重新 `npm run build`（生产模式）或重启 `npm run dev`；数据集在模块加载时被读取 |
| `smoke:ui` 找不到浏览器 | 设置 `CHROME_PATH` 指向 Chrome / Edge 可执行文件 |
| 端口被占用 | `npm run start -- -p 3100`，并设置 `SMOKE_BASE_URL` |
| 采集返回 403 / 404 / HTML | 确认该店是独角数卡新版前台且 `/api/v1/public/products` 返回 JSON；必要时在 registry 里先 `enabled: false` 或更换来源 |
| 采集后页面没变化 | 需要先 `import:feed`，再重新 `npm run build`（生产模式）或重启 `npm run dev` |
