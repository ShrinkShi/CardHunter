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

## 2026-12-29 - 第三轮：8 家真实卡网 + 价格历史 + 报价提示徽标

### 变更范围
- 采集覆盖 8 家真实卡网；多 SKU 档位匹配修复；完整 feed 替换；价格历史；报价提示徽标；测试与文档。

### 具体改动
- `config/collector-sources.json`：新增 xiaojiu / burstpro / ccdawang / morimm / aitonse；
- `scripts/collect/taxonomy.ts`：繁体变体、`matchAllStandardProducts`、`specImpliesDifferentTier`；
- `scripts/collect/dujiao.ts`：规格优先匹配、档位不回退、`composeTierTitle`、`feed.full = true`；
- `scripts/import-feed.ts`：full feed 替换旧报价 + 清理无报价 `x-` 商品；导入后写价格历史快照；
- `src/lib/history.ts` + `src/components/PriceSparkline.tsx` + 商品页「价格走势」；
- `src/lib/caveats.ts` + `OfferLine` / 商品页提示徽标；
- `tests/history.test.ts`、`tests/collector.test.ts` 增补；
- 数据：20 店铺 / 109 商品 / 347 报价；`data/history` 8 个文件；`data/feeds` 8 个文件；
- 文档与截图更新。

### 验证情况
- `npm test`：73 个（58 pass / 15 skipped demo-only / 0 fail）；
- lint、tsc 通过；`npm run build` 成功（137 个静态页面）；
- `npm run smoke:ui` 20/20；
- `data:validate` 通过；商品页 HTML 含「价格走势 / 近 30 天有货最低价 / 需资格/搭配」；
- 搜索「ChatGPT Plus」：20 条报价、8 家卡网、有货最低 ¥55（带「需资格/搭配」徽标）。

### 风险
- 价格历史目前每家只有 1 个采集日快照，走势图需再次采集后出现；
- 部分自定义商品名称较长（原站标题截断）；标准商品匹配规则仍需人工抽查。

## 2026-12-29 - 第四轮：public-products 适配器 + 猫咔 CatCard + 归类规则修复

### 变更范围
- 新采集平台适配器；共享商品解析模块；归类规则修复；第 9 家真实卡网接入；测试与文档。

### 具体改动
- `scripts/collect/resolve-product.ts`（新）：`createResolveState` / `resolveProductForOffer`（规格优先、specImpliesDifferentTier 不回退、hasTierMultiplier 多倍档位、品牌词表、composeTierTitle）；
- `scripts/collect/public-products.ts`（新）：fetch /api/products、mapPublicApiProducts、collectPublicProductsApi、CLI（`npm run collect:public`）；
- `scripts/collect/dujiao.ts`：复用 resolve-product（删掉内联解析与 composeTierTitle / makeCustomProductId）；UA 更新；
- `scripts/collect/taxonomy.ts`：PROMO_TAG_RE + stripLeadingTags 保留品牌标签文字；ai-api 增「点数/點數」；grok-supergrok 收紧；
- `config/collector-sources.json`：新增 catcard（platform public-products）；`run-collectors.ts` 按 platform 分发（SUPPORTED_PLATFORMS）；
- `src/lib/types.ts` + `labels.ts`：ShopPlatform 新增 `public-api`；
- 数据：data/feeds/catcard.json、data/history/catcard.json；src/data 更新为 21 店铺 / 138 商品 / 386 报价；
- 测试：collector.test.ts 增 3 项（多倍档位、public-products 映射、三种响应形态），共 76 个；
- 文档：COLLECTORS（平台表 / 9 家店铺 / 多倍档位 / 标题标签处理 / public-products 字段映射 / 适配器指引）、DEVELOPMENT、PROJECT_STRUCTURE、API 概览数字、指南页；截图更新。

### 验证情况
- `npm test`：76 个（61 pass / 15 skipped demo-only / 0 fail）；
- lint、tsc 通过；build 成功（167 个静态页面）；
- `npm run smoke:ui` 20/20；
- 采集 9/9 成功（含 dry-run）；导入幂等（full feed 替换：catcard 移除 22 条 / 清理 10 个孤儿商品）；`data:validate` 通过；
- API / HTML 复核：「中转站额度」→ AI API 中转额度（¥1 起，7 条报价，含猫咔）；catcard 店铺页含「公开 API 自建站」徽标、39 条报价、访问原站。

### 风险
- public-products 字段以公开接口为准，其它自建站字段名可能不同（适配器做了常见变体兼容，未穷举）；
- ldxp shopApi 需要有效 shop token，当前 registry 中无可用 token。

## 2026-12-29 - 第五轮：拼音搜索 / 合并工具 / 部署文档

### 变更范围
- 搜索别名（拼音）、数据维护工具（合并自定义商品 + 人工映射）、部署文件与文档。

### 具体改动
- `src/data/aliases.json` + `scripts/seed-demo-data.mjs`：19 个别名组追加拼音词，新增 music / game 拼音组；
- `scripts/collect/dujiao.ts`：`DatasetContext.productOverrides`、`loadProductOverrides()`（读 `config/product-overrides.json`）、`loadDatasetContext` 注入；
- `scripts/collect/resolve-product.ts`：解析最前面检查 byTitle / byCustomId 映射；
- `scripts/merge-products.ts`（新）+ `npm run merge:product`：`--list` / `--from --to` / `--dry-run`，改 offers、删自定义商品、写映射；
- `config/product-overrides.json`（新，空映射）；
- `Dockerfile`、`.dockerignore`、`docs/DEPLOYMENT.md`（新）；
- 测试：`tests/search.test.ts` +1（拼音）、`tests/data.test.ts` +1（拼音别名数据）、`tests/collector.test.ts` +1（overrides）；
- 文档：README、COLLECTORS（合并工具章节）、DEVELOPMENT（测试清单 / 命令 / 拼音别名）、PROJECT_STRUCTURE、指南页。

### 验证情况
- `npm test`：79 个（63 pass / 16 skipped demo-only / 0 fail）；
- lint、tsc 通过；`npm run build` 成功（167 个静态页面）；
- `npm run smoke:ui` 20/20；
- 拼音端到端：API `naifei` → Netflix 会员 ¥49.9；`weiruan` → Microsoft 365 首位；搜索页 HTML 命中；
- merge 工具端到端：dry-run → 合并 x-gpt-5x-pro → chatgpt-pro（1 条报价、删除自定义商品、写映射）→ validate 通过 → 解析 "GPT 5x pro" 返回 chatgpt-pro → 回滚恢复；
- `data:validate` 通过（21 店铺 / 138 商品 / 386 报价）。

### 风险
- Dockerfile 未在本机验证（无 Docker）；
- 拼音只覆盖常用词（不是全量拼音词典），生僻品牌拼音可能不命中。

## 2026-12-29 - 第六轮：档位商品标准化与聚合

### 变更范围
- 标准商品库、采集匹配规则、解析算法、数据重采、测试与文档。

### 具体改动
- `src/data/products.json`：新增 12 个档位标准商品（grok-plus / grok-super / grok-ultra / grok-premium、chatgpt-pro-5x / 20x / 50x、chatgpt-codex-credits、gemini-plus、gemini-ultra-5x / 20x、claude-ultra），isDemo=false；
- `scripts/collect/taxonomy.ts`：PRODUCT_RULES 新增档位规则（50x/20x/5x 在基础档位之前、team/business 后行断言排除、Codex 额度规则、grok 四档、gemini 档位、claude-ultra）；
- `scripts/collect/resolve-product.ts`：新增 `resolveStandardProduct`、`buildNameIndex`、`tierWordsOf`、`scoreTierWords`、`pickByTierWords`；`resolveProductForOffer` 调用之，自定义商品名改用 `hasTierMultiplier(rawTitle) || hasTierMultiplier(spec) || specImpliesDifferentTier(spec)` 判断是否用完整标题；
- 数据：9 家重新采集 + 导入（full feed 替换），42 个自定义商品被并入标准商品；21 店铺 / 108 商品（63 标准 + 45 自定义）/ 386 报价；
- 测试：`tests/collector.test.ts` 更新多档位期望（4 个标准商品命中）+ 新增档位归并/不误归用例，共 80 个；
- 文档：README（数量、采集器说明、测试数）、COLLECTORS（档位标准商品表、匹配规则第 3 条）、DEVELOPMENT（测试数、collector 19 项）、API 概览数字、指南页；截图更新。

### 验证情况
- `npm test`：80 个（64 pass / 16 skipped demo-only / 0 fail）；lint、tsc 通过；
- `npm run build` 成功（137 个静态页面）；`smoke:ui` 20/20；`data:validate` 通过；
- 线上页面/接口复核：Grok Super → 1 商品 / 3 店 / ¥660 起；ChatGPT Codex 额度 → 13 条 / 3 店 / ¥72 起；Gemini Ultra 5x → 4 条 / 4 店；/products/grok-super 含去原站链接。

### 风险
- 档位规则基于标题正则，长尾变体可能仍落为自定义商品；可用 merge:product 兜底；
- 「ChatGPT Pro 20x 即買即用」这类按剩余时长定价的报价会拉低该档位最低价（标题已注明）。

## 2026-12-29 - 第七轮：Kami 卡密站采集器与 6 家真实卡网

### 变更范围
- 第三个采集平台适配器；6 家真实卡网接入；测试与文档。

### 具体改动
- `scripts/collect/kami.ts`（新）：parseKamiStock / resolveKamiStockStatus / mapKamiItems / fetchKamiItems（分页≤5）/ collectKami / CLI；
- `scripts/collect/run-collectors.ts`：SUPPORTED_PLATFORMS 增加 kami，分发 collectKami；
- `config/collector-sources.json`：新增 kelie / tlao / aisou / gptcz / tehuio / wiki123（platform kami）；
- `npm run collect:kami`；
- 数据：data/feeds/{6家}.json、data/history 快照；src/data 更新为 27 店铺 / 156 商品 / 522 报价（416 有货；自定义商品 93 个）；
- 测试：collector.test.ts 增 3 项，共 83 个；
- 文档：README、COLLECTORS（平台表 / 6 家店铺 / kami 字段映射）、DEVELOPMENT、PROJECT_STRUCTURE、API 概览数字、指南页；截图更新（shop = Aisou 智充）。

### 验证情况
- `npm test`：83 个（67 pass / 16 skipped demo-only / 0 fail）；lint、tsc 通过；
- `npm run build` 成功（191 个静态页面）；`smoke:ui` 20/20；`data:validate` 通过；
- 线上复核：ChatGPT Plus → 36 条 / 13 店 / ¥45.6 起（8877 自营账号、Aisou 智充等新店参与聚合）；Aisou 店铺页含「Kami 卡密」徽标与「访问原站」；overview 27/156/522/416。

### 风险
- kami 采集器默认最多 5 页（500 个商品），超长店铺会被截断（当前数据集最长 50 条）；
- "充足" 库存无具体数量，展示为「有货」。

## 2026-12-29 - 第八轮：Kami 再扩 8 家 + 非标准商品排除

### 变更范围
- 采集来源扩展（23 家）、Kami 库存文字处理、非标准商品排除、数据重采、测试与文档。

### 具体改动
- `config/collector-sources.json`：新增 yuebing / nikoers / shopcardai / shihuiai / talkai / web3chirou / yhmo / zhanghao66（platform kami）；
- `scripts/collect/kami.ts`：parseKamiStock 识别"已售罄/售完/缺货/下架"→0；
- `scripts/collect/resolve-product.ts`：`NON_STANDARD_TITLE_RE` 排除（号池/加量包/额度包/流量包/一次性额度/镜像站/ChatGPT Free/free plan/Codex 授权）；
- 数据：新增 8 个 feed 与历史快照；src/data 更新为 35 店铺 / 340 商品（63 标准 + 277 自定义）/ 1043 报价（637 有货）；
- 测试：collector 的不误归用例增加 4 个标题；
- 文档：README（23 家真实卡网、数量、采集器说明）、COLLECTORS（8 家店铺、非标准商品排除说明）、DEVELOPMENT（测试描述）、API 概览数字；截图更新（shop = 账号66 批发店）。

### 验证情况
- `npm test`：83 个（67 pass / 16 skipped demo-only / 0 fail）；lint、tsc 通过；
- `npm run build` 成功（383 个静态页面）；`smoke:ui` 20/20；`data:validate` 通过；
- 线上复核：ChatGPT Plus 47 条 / 17 店 / ¥45.6 起；Gemini Ultra 5x 8 条 / 7 店 / ¥620 起；overview 35/340/1043/637。

### 风险
- 大店铺（蔚莱云 340 条）中大量缺货商品（281 条）会进入数据集，搜索默认展示但排序靠后；可用「仅看有货」筛选；
- 采集偶发失败（gptcz 一次 fetch failed），沿用上次 feed；可在下一轮重新采集。

## 2026-12-29 - 第九轮：数据看板 / 最低价审计 / 定金与捆绑包归类修复

### 变更范围
- 质量审计脚本、/status 数据看板、三类误归类修复、展示层"需补差价"徽标、文档与截图。

### 具体改动
- `scripts/audit-prices.ts`（新）+ `npm run audit:prices`：按标准商品列出 Top-N 有货报价，SUSPICIOUS_RE / CONDITIONAL_RE 标记，--strict 非零退出；
- `src/app/status/page.tsx`（新）+ `src/lib/sources.ts`（新）：数据看板（概览卡 / 库存分布 / 卡网表含历史快照数 / 来源登记表）；
- `scripts/collect/taxonomy.ts`：cleanTitle 保留含补差价/定金/补款的括号；github-copilot-pro 规则改 `copilot(?!\s*max)`；
- `scripts/collect/resolve-product.ts`：NON_STANDARD_TITLE_RE 扩充 补差价/定金/三合一/二合一/合集/组合套餐/捆绑；
- `src/lib/caveats.ts`：新增「需补差价」徽标规则；OfferLine 与商品页自动生效；
- `src/components/SiteFooter.tsx`、`src/app/sitemap.ts`：页脚加"数据看板"、sitemap 加 /status；
- 数据重采：gptcz 本轮 fetch failed 一次（沿用上次 feed）；数据集 35 店铺 / 352 商品 / 1043 报价；
- 测试：collector.test.ts 增 cleanTitle 保留价格括号、排除与徽标断言，共 83 个；
- 文档：COLLECTORS/DEVELOPMENT/PROJECT_STRUCTURE/DEPLOYMENT/README 同步；新增 assets/screenshots/status.png。

### 验证情况
- `npm test`：83 个（67 pass / 16 skipped / 0 fail）；lint、tsc 通过；
- `npm run build` 成功（396 个静态页面，含 /status）；`smoke:ui` 20/20；
- `npm run audit:prices -- --strict`：63 个标准商品，0 条疑似误归类；
- /status HTTP 200，内容复核（35 家卡网 · 23 家真实采集 · 55 个快照 · 23/23 来源）；
- 线上复核：ChatGPT Pro 最低价 ¥543（39 条/12 店）、Cursor Pro ¥115.9、GitHub Copilot Pro ¥82.9。

### 风险
- /status 是构建期静态页，数据更新后需重新构建；
- audit 的标记基于正则，可能有漏报（需人工抽查配合）。

## 2026-12-29 - 第十轮：社区提交入口与采集 workflow

### 变更范围
- GitHub Issue 表单（提交卡网 / 反馈）、采集 workflow、页脚与指南入口、文档。

### 具体改动
- `.github/ISSUE_TEMPLATE/shop-submission.yml`、`.github/ISSUE_TEMPLATE/feedback.yml`（新）；
- `.github/workflows/collect.yml`（新）：workflow_dispatch 手动触发，采集 → 导入 → 校验 → 审计 → 测试 → create-pull-request；定时 schedule 默认注释；
- `src/components/SiteFooter.tsx` 数据链接新增「提交卡网」「问题反馈」；`src/app/guide/page.tsx` 接入方式后新增社区提交段落；
- 文档：README（功能表 / 结构）、COLLECTORS（提交与纠错）、DEPLOYMENT（workflow 用法与启用定时）、PROJECT_STRUCTURE。

### 验证情况
- YAML 语法解析通过；lint、tsc、83 测试通过；
- `npm run build` 成功（396 个静态页面）；`smoke:ui` 20/20；
- 首页 / 指南页链接渲染复核（issues/new?template=shop-submission.yml 与 feedback.yml 均出现）。

### 风险
- workflow 未在 GitHub Actions 上实际运行过（本地无法触发）；首次运行如遇站点屏蔽 / 依赖问题需按日志调整；
- Issue 表单需要仓库启用 Issues（默认开启）。

## 2026-12-30 - 第十一轮：GitHub Pages 静态部署

### 变更范围
- 搜索改为浏览器端检索；静态导出构建；Pages 部署 workflow；冒烟测试水合等待；文档。

### 具体改动
- `next.config.ts`：`GITHUB_PAGES=true` → `output: export`、`basePath`、`trailingSlash`、`images.unoptimized`；
- `src/lib/search/engine.ts` 去掉 data 依赖，新增 `default-engine.ts`（Node 默认引擎）；`params.ts` 的 SEARCH_PATH 可由 `NEXT_PUBLIC_SEARCH_PATH` 注入；
- 新增 `src/lib/client/search-client.ts`、`src/components/ShopsDirectory.tsx`、`src/components/AppLink.tsx`；
- `SearchExperience.tsx` 重写为浏览器端检索；`SearchInput.tsx` 联想改客户端并预加载；`search/page.tsx` 静态化；`shops/page.tsx` 静态化；`sitemap.ts`/`robots.ts` force-static；`layout.tsx` 去掉手写 icons；
- 新增 `scripts/build-static-data.mjs`、`scripts/build-pages.mjs`、`public/.nojekyll`、`.github/workflows/deploy-pages.yml`；
- `package.json`：`predev`、`prebuild`、`build:pages`；`.gitignore` 忽略 `public/search-dataset.json`；
- `scripts/smoke-ui.mjs`：兼容 trailingSlash、等待 `data-hydrated`、首页联想等待 1500ms；
- 文档：README（在线地址 / 命令 / 结构）、DEPLOYMENT（方式四 GitHub Pages）、API（仅 Node 部署）、DEVELOPMENT、PROJECT_STRUCTURE。

### 验证情况
- `npm test` 83（67 pass / 16 skipped / 0 fail）、lint、tsc 通过；
- 静态导出：`npm run build:pages` 成功，out/ 含 index.html、search/、products/*、shops/*、status/、404.html、search-dataset.json、sitemap.xml、robots.txt、.nojekyll，无 out/api；
- 本地静态服务器（/CardHunter/ 子路径）smoke 20/20；
- Node 模式：`npm run build` 含 `/api/search`（ƒ），smoke 20/20，`/api/search` `/api/suggest` 200；
- GitHub Pages：Pages 以 GitHub Actions 为源开启；workflow 两次成功（push 触发），线上 https://shrinkshi.github.io/CardHunter/ 全部页面 200，线上浏览器 smoke **20/20**。

### 风险
- 首次打开搜索页需下载约 600KB（gzip 后更小）数据集并在本地建索引（约几十毫秒）；
- 静态部署无 `/api/*`；需要 API 时使用 Node 部署；
- 自定义域名或仓库改名需要改 `PAGES_BASE_PATH` / `PAGES_SITE_URL`。
