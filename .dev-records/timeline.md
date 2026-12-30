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

## 2026-12-29 17:40 - 第二轮：独角数卡采集器 + 接入 3 家真实卡网

### 用户目标
- 同第一轮：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 调研 PriceAI 的 `config/collectors.json`，确认独角数卡新版前台存在公开商品接口 `/api/v1/public/products`；
- 用 registry 中的 16 个独角数卡域名探测，3 家可访问（ac-card.org、shop.mfttai.com、kapay.shop）；
- 把检索引擎重构为 `createSearchEngine(dataset)` 工厂（索引在闭包内），默认引擎仍用 src/data；新增 `tests/fixtures/dataset.ts` 夹具与 `tests/engine.test.ts`（19 项），引擎回归不再依赖仓库数据内容；
- 实现采集器：`scripts/collect/{taxonomy,dujiao,run-collectors}.ts` + `config/collector-sources.json` + `npm run collect:dujiao / collect:all`；
- 采集并导入 3 家真实卡网（58 条报价、14 个自定义商品）；数据集变为 15 家卡网 / 65 款商品 / 225 条报价，演示与真实数据共存（isDemo 标记）；
- 放宽库存模型：`stock` 可为 null（商家隐藏具体数量时以 `stockStatus` 为准），同步校验/测试/文档；
- 修复跨时区时间戳字符串比较 bug（新增 `latestIso` / `timeValue`）；
- 修复 import-feed 自定义报价 id 冲突（改用 hash8(shopId|productId|title)）；
- 文档：新增 docs/COLLECTORS.md，README / DEVELOPMENT / DATA / PROJECT_STRUCTURE / API / 指南页同步；截图更新（新增 shop.png）；
- 验证：63 个单测（48 pass + 15 个 demo-only 跳过）、lint、tsc、build（88 个静态页）、smoke:ui 20/20、API 与截图复核、重复采集导入幂等（0 新增 / 58 更新）。

### 关键结论
- 独角数卡公开接口字段完整（SKU 规格、库存、隐藏模式、交付类型），可稳定接入；
- 品类推断只能用标题：店铺自定义分类名（如 "gpt"）会把无关商品带偏；
- 自定义商品兜底 + 人工合并是处理长尾商品的务实路径；feed 报价 id 用 hash8(shopId|productId|title) 保证幂等。

### 影响文件
- `scripts/collect/*`、`config/collector-sources.json`、`data/feeds/*.json`
- `src/lib/search/engine.ts`、`src/lib/data.ts`、`src/lib/format.ts`
- `src/data/*.json`、`src/app/page.tsx`、`src/app/guide/page.tsx`、`src/app/products/[id]/page.tsx`、`src/app/shops/[id]/page.tsx`
- `tests/engine.test.ts`、`tests/collector.test.ts`、`tests/search.test.ts`、`tests/fixtures/dataset.ts`
- `README.md`、`docs/*`、`assets/screenshots/*`

### 后续事项
- 更多平台适配（链动小铺 / Kami / 自建站）、定时采集、价格历史、自定义商品人工合并、部署示例。

## 2026-12-29 18:20 - 第三轮：扩展真实卡网覆盖 + 价格历史 + 数据质量修复

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 探测 PriceAI 清单中剩余的独角数卡域名，新增 5 家可访问来源（98-xj.com 小久卡网、burstpro-ai.online、ccdawang.win、morimm.com、shop.aitonse.com），采集覆盖 8 家真实卡网（180 条真实报价）；
- `taxonomy.ts` 增加繁体中文变体（成品號 / 帳號 / 軟體 / 網盤 / 授權 / 機場…）；
- 修复多 SKU 档位误归类：规格优先匹配；规格含档位词（PRO / MAX / ULTRA / TEAM / 5X / 新帐号…）但未命中标准商品时不再回退标题匹配；档位型自定义商品名保留规格后缀（`composeTierTitle`）；
- `import-feed.ts` 支持完整 feed（`full: true`）：先移除该店旧报价、合并新报价、清理无报价的 `x-` 自定义商品；
- 价格历史：导入时写 `data/history/<shopId>.json`（与上次一致只刷新时间，最多 90 个快照）；新增 `src/lib/history.ts`（北京时间按日聚合有货最低价、历史最低/最高/首次对比）；商品页新增「价格走势」区块 + `PriceSparkline`；
- 报价提示徽标：新增 `src/lib/caveats.ts`（需资格/搭配、无质保、下单前看说明），`OfferLine` 与商品页报价行展示；
- 测试：新增 `tests/history.test.ts`（7 项）、collector 增 3 项，共 73 个（58 pass + 15 个 demo-only 跳过）；
- 文档与截图更新（COLLECTORS 增补多 SKU / 完整 feed / 提示徽标 / 价格历史；README / DEVELOPMENT / DATA / PROJECT_STRUCTURE / API / 指南同步）；
- 验证：lint、tsc、build（137 个静态页）、`smoke:ui` 20/20、`data:validate`、商品页与搜索页 HTML 检查。

### 关键结论
- 多 SKU 商品不能只按商品标题匹配标准商品，必须看规格；否则 PRO 5X 的 SKU 会被归到 Plus，把"有货最低价"拉低到错误价格（曾出现 ¥10 的假最低价）；
- 完整 feed 导入需要"替换"语义，否则改归类 / 下架会留下陈旧报价；
- 低价报价的条件（半价号 / 无质保）必须在列表层可见，否则"最低价"有误导性。

### 影响文件
- `config/collector-sources.json`、`scripts/collect/{taxonomy,dujiao}.ts`、`scripts/import-feed.ts`
- `data/feeds/*.json`（8 家）、`data/history/*.json`（8 家）
- `src/lib/history.ts`、`src/lib/caveats.ts`、`src/lib/search/engine.ts`（无改动，仅验证）
- `src/components/{OfferLine,PriceSparkline}.tsx`、`src/app/products/[id]/page.tsx`、`src/app/guide/page.tsx`
- `src/data/*.json`、`tests/{collector,history}.test.ts`
- `README.md`、`docs/{COLLECTORS,DEVELOPMENT,DATA,PROJECT_STRUCTURE,API}.md`、`assets/screenshots/*`

### 后续事项
- 更多平台适配（链动小铺 / Kami / 自建站）；定时采集；价格 / 库存变化提醒；自定义商品合并工具；部署示例。

## 2026-12-29 19:00 - 第四轮：第二个采集平台（public-products）接入猫咔 CatCard + 归类规则修复

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 调研 PriceAI 其余采集器：publicProductsApi（/api/products）可用（academicgate.org 已 404；catcard.uk 正常，32 个商品条目）；ldxp shopApi 的 shop token 已失效（"店铺链接不存在"），暂不适配；
- 抽取共享模块 `scripts/collect/resolve-product.ts`（规格优先的标准商品匹配 + 自定义商品解析），dujiao.ts 复用；
- 新增 `scripts/collect/public-products.ts`：/api/products 三种响应形态（数组 / {products} / {data:{products}}）、spec_group 规格组拆分、supply_paused / is_hidden / require_login 处理、每个规格独立详情页链接；
- 修复归类规则：cleanTitle 区分营销标签（官方充值 / 卡冲 / 自动发货…，去掉）与品牌标签（【Claude】【Gemini Plus】【中转站额度】，去括号保留文字）；多倍档位（5X / 20X / 50X…）不归入基础档位标准商品（Gemini Ultra 5x、ChatGPT Pro 20x 成为独立商品）；规格明确提到基础档位词（正价PLUS）时仍归入；ai-api 增加「点数」；grok-supergrok 收紧（Grok Premium 不再误归）；
- UA 改为 `Mozilla/5.0 (compatible; CardHunterBot/0.2; +github)`（部分站点 WAF 拦截带 URL 的 UA）；
- ShopPlatform 新增 `public-api`（公开 API 自建站），import-feed / labels 同步；
- 接入猫咔 CatCard：39 条报价（9 家真实卡网）；数据集 21 家店铺 / 138 款商品 / 386 条报价（298 有货）；
- 测试：collector 增 3 项（含 public-products 映射与三种响应形态），共 76 个（61 pass + 15 demo-only skip）；
- 文档与截图更新。

### 关键结论
- 多倍档位（5X / 20X / 50X）与"规格明确提到基础档位词"要分别处理，避免 Gemini Ultra 5x 归到 gemini-advanced，同时保住 BurstPro "正价PLUS" 归到 chatgpt-plus；
- 云端 WAF 对 UA 很敏感：`Mozilla/5.0 (compatible; Bot/x; +url)` 是既标识机器人身份又能通过的形态；
- 适配器共用"商品解析"后，第二个平台的实现成本大幅下降（~260 行）。

### 影响文件
- `scripts/collect/{resolve-product,public-products,dujiao,taxonomy}.ts`、`scripts/collect/run-collectors.ts`、`config/collector-sources.json`、`data/feeds/*`、`data/history/catcard.json`
- `src/lib/types.ts`、`src/lib/labels.ts`、`src/app/guide/page.tsx`
- `scripts/import-feed.ts`、`tests/collector.test.ts`
- `README.md`、`docs/{COLLECTORS,DEVELOPMENT,PROJECT_STRUCTURE,API}.md`、`assets/screenshots/*`

### 后续事项
- 链动小铺（shopApi，需要有效 shop token）、Kami、其他自建站适配；定时采集；自定义商品合并工具；部署示例。

## 2026-12-29 19:30 - 第五轮：拼音搜索 + 自定义商品合并工具 + 部署文档

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 拼音搜索：`src/data/aliases.json` 的别名组新增常用拼音词（weiruan→微软、naifei→奈飞、wangpan→网盘、youxi→游戏、huiyuan→会员、daichong→代充、kelaode→克劳德、jichang→机场 等），`scripts/seed-demo-data.mjs` 同步；搜索框无需改动即支持拼音查询；
- 自定义商品合并工具：新增 `scripts/merge-products.ts`（`npm run merge:product -- --list` / `--from x-… --to 标准商品id` / `--dry-run`）；映射写入 `config/product-overrides.json`（byTitle + byCustomId）；`loadDatasetContext` 读取映射，`resolveProductForOffer` 最先检查映射（人工合并优先于自动规则）；端到端验证（合并 → validate → 解析验证 → 回滚）；
- 部署：新增 `Dockerfile`、`.dockerignore` 与 `docs/DEPLOYMENT.md`（Node / Docker / Vercel / 定时采集思路 / 上线检查清单）；本机无 Docker，Dockerfile 未实际构建验证；
- 测试：79 个（新增拼音搜索、别名拼音数据、productOverrides 映射 3 项）；
- 文档与指南页同步（搜索原理补充拼音、接入方式补充合并工具）。

### 关键结论
- 拼音不需要改引擎：把拼音词加入别名组（token 级同义扩展）即可，`weiruan` 命中 `microsoft/微软/m365`；
- 人工合并映射要在解析流程最前面检查（人工判断优先于自动规则），并同时记录 byTitle 与 byCustomId；
- 数据级回滚（git checkout -- src/data）会连带冲掉未提交的 aliases.json 改动 —— 回滚前先提交，或只回滚目标文件。

### 影响文件
- `src/data/aliases.json`、`scripts/seed-demo-data.mjs`
- `scripts/collect/{dujiao,resolve-product}.ts`、`config/product-overrides.json`、`scripts/merge-products.ts`
- `Dockerfile`、`.dockerignore`、`docs/DEPLOYMENT.md`
- `tests/{search,data,collector}.test.ts`、`README.md`、`docs/{COLLECTORS,DEVELOPMENT,PROJECT_STRUCTURE}.md`、`src/app/guide/page.tsx`

### 后续事项
- 链动小铺（shopApi）需要有效 token；定时采集 workflow（文档已给思路）；更多拼音（可选：首字母缩写）；Docker 构建验证。

## 2026-12-29 19:50 - 第六轮：档位商品标准化（跨店聚合）

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 新增 12 个档位标准商品（写入 `src/data/products.json`）：`grok-plus / grok-super / grok-ultra / grok-premium`、`chatgpt-pro-5x / 20x / 50x`、`chatgpt-codex-credits`、`gemini-plus`、`gemini-ultra-5x / 20x`、`claude-ultra`；
- `PRODUCT_RULES` 增加档位规则（排在基础档位之前；用后行断言 `(?<!team\s)(?<!business\s)` 避免 `BusinessTeam Pro5x` 误归；Codex 额度规则不匹配「Codex 接码」「codex-api 号池」）；
- `resolve-product.ts` 重构：新增 `resolveStandardProduct`（证据顺序：规格唯一命中 > 专属多倍档位标准商品 > 标题唯一命中 > 规格档位词消歧），`scoreTierWords / pickByTierWords` 用档位词打分解决「多档位标题 + 多 SKU」的消歧（BurstPro 的 正价PLUS → chatgpt-plus、正价PRO5X → chatgpt-pro-5x、新帳號 → 自定义）；
- 重新采集 + 导入 9 家：42 个档位类自定义商品并入标准商品；数据集 21 家卡网 / 108 款商品（63 标准 + 45 自定义）/ 386 条报价（298 有货）；
- 测试：80 个（collector 增「档位标准商品」用例：18 个标题归并 + 3 个不误归）；
- 文档与截图更新。

### 关键结论
- 聚合效果：`Grok Super` 1 个商品 / 3 家卡网；`Grok Plus` 5 条报价 / 3 家；`ChatGPT Codex 额度` 13 条 / 3 家；`ChatGPT Pro 5X` 5 条 / 4 家；`Gemini Ultra 5x` 4 条 / 4 家；
- 多档位标题（"ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X"）命中多个标准商品时，必须用规格里的档位词打分消歧，不能简单取第一个或放弃；
- 规则里要防止把「服务类」标题误归到「额度类」商品（Codex 接码 ≠ Codex 额度；BusinessTeam Pro5x ≠ ChatGPT Pro 5X）。

### 影响文件
- `src/data/products.json`、`src/data/{offers,shops,products}.json`、`data/feeds/*`、`data/history/*`
- `scripts/collect/taxonomy.ts`、`scripts/collect/resolve-product.ts`
- `tests/collector.test.ts`、`README.md`、`docs/{COLLECTORS,DEVELOPMENT,API}.md`、`src/app/guide/page.tsx`、`assets/screenshots/*`

### 后续事项
- 其余长尾自定义商品可继续合并（`merge:product`）；链动小铺 shopApi 需要有效 token；定时采集 workflow；Docker 实测。

## 2026-12-29 20:15 - 第七轮：Kami 卡密站采集器 + 6 家真实卡网

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 调研 PriceAI 的 kami 采集器，确认 Kami 风格卡密站的公开接口 `/user/api/index/commodity?limit=100&page=N`（分页、字段 name / user_price / stock（数字或"充足"） / hide / status / delivery_way / inventory_hidden / category.name，详情页 /item/{id}）；
- 探测 registry 里的 12 个 kami 域名，6 家可访问（123456787kelie.top、ai666.dnxb.cc、aisou.pro、fk.gptcz.cc、tehuio.com、wiki123.top）；
- 新增 `scripts/collect/kami.ts`（mapKamiItems / fetchKamiItems / collectKami / CLI `npm run collect:kami`），run-collectors 按 platform 分发 kami；registry 新增 6 个来源；
- 采集接入 6 家（136 条报价）；数据集 27 家卡网（15 真实 + 12 演示）/ 156 款商品 / 522 条报价（416 有货）；
- 档位聚合扩展生效：ChatGPT Plus 36 条报价 / 13 家卡网；Gmail 账号 14 条 / 8 家；Gemini Pro（Google AI Pro）18 条 / 13 家；
- 测试：83 个（collector 增 3 项：Kami 库存解析 / mapKamiItems / collectKami 分页假 fetch）；
- 文档与截图更新（README / COLLECTORS / DEVELOPMENT / PROJECT_STRUCTURE / API / 指南）。

### 关键结论
- Kami 风格接口的库存是"数字或文字"混合（41 / "充足" / 0），需要把数量与状态拆开处理（沿用 stock null 语义）；
- 品类规则里加了「点数」后，Codex 额度类商品跨店聚合；「卡充」加入营销标签列表后标题更干净；
- 链动小铺 shopApi 的店铺 token 已失效，未适配。

### 影响文件
- `scripts/collect/kami.ts`、`scripts/collect/run-collectors.ts`、`config/collector-sources.json`
- `data/feeds/{6家}.json`、`data/history/*`、`src/data/*.json`
- `tests/collector.test.ts`、`README.md`、`docs/*`、`src/app/guide/page.tsx`、`assets/screenshots/*`

### 后续事项
- 链动小铺（shopApi，需有效 token）；定时采集 workflow；长尾自定义商品合并；Docker 实测。

## 2026-12-29 20:50 - 第八轮：Kami 采集再扩 8 家 + 非标准商品排除

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 探测 PriceAI kami 清单中剩余的 18 个域名，8 家可访问（fk.ybkjs.top 月饼科技社、nikoers.com、shopcardai.click、shihuiai.cn 实惠AI批发网、talkai.cyou ai-buy、web3chirou.com 蔚莱云 Ai、yh-mo.xyz、zhanghao66.com 账号66 批发店）；registry 现 23 个来源（8 独角数卡 + 1 public-products + 14 Kami）；
- kami 适配器库存文字补充：已售罄 / 售完 / 缺货 / 下架 → 0（缺货）；充足 → 数量未知；
- 新增 `NON_STANDARD_TITLE_RE` 非标准商品排除：号池 / 号池站 / 加量包 / 额度包 / 流量包 / 一次性额度 / 镜像站 / ChatGPT Free 普号 / free plan / Codex 授权（RT·JSON）→ 不归入标准商品，生成自定义商品；修复「国内直连号池站 ChatGPT Plus 月会员」被归入 chatgpt-plus（把有货最低价拉到 ¥9.9）与「Chatgpt Free 普号(hotmail…)」被归入 outlook-account 的问题；
- 重新采集 + 导入全部 23 家（gptcz 一次 fetch failed，沿用上一次 feed）；
- 数据集：35 家卡网（23 真实 + 12 演示）/ 340 款商品（63 标准 + 277 自定义）/ 1043 条报价（637 有货）；ChatGPT Plus 47 条 / 17 店 / ¥45.6 起；Gemini Ultra 5x 8 条 / 7 店 / ¥620 起；
- 测试 83 个（新增 4 个排除标题用例）；文档与截图更新。

### 关键结论
- 采集规模上来后，"标题含品牌词但不是该商品"（号池站、额度包、Free 普号、Codex 授权）是拉低标准商品最低价的主要噪声来源，需要显式排除清单；
- kami 接口的库存字段混合了数字与文字（"已售罄" / "充足"），文字要先归一化再判断状态。

### 影响文件
- `config/collector-sources.json`、`scripts/collect/{kami,resolve-product}.ts`
- `data/feeds/{8家}.json`、`data/history/*`、`src/data/*.json`
- `tests/collector.test.ts`、`README.md`、`docs/{COLLECTORS,DEVELOPMENT,API}.md`、`assets/screenshots/*`

### 后续事项
- 链动小铺（shopApi，需 token）；长尾自定义商品合并；定时采集；Docker 实测。

## 2026-12-29 21:05 - 第九轮：数据看板 + 最低价审计 + 定金/捆绑包归类修复

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 新增 `scripts/audit-prices.ts` + `npm run audit:prices`：对 63 个标准商品列出最便宜的有货报价，标记 [疑似]（号池/加量包/额度包/试用/免费/补差价/定金/三合一/合集…）与 [条件]（半价/资格/无质保/拼车/三人车/旧版/接码…），`--strict` 用于扩源回归；
- 人工审计发现并修复三类误归类：① NikoCard「GPT Pro代充一个月 200$（…补差价…）」¥10 被归到 chatgpt-pro；② Aisou/账号66 的「Grok·X·Cursor 三合一订阅」被归到 cursor-pro；③ 特惠购「GitHub Copilot Max CDK」被归到 github-copilot-pro；
- 修复手段：cleanTitle 保留含"补差价/定金/补款"的括号说明；NON_STANDARD_TITLE_RE 扩充（补差价/定金/三合一/合集/组合套餐等）；github-copilot-pro 规则改为 `copilot(?!\s*max)`；报价行新增「需补差价」徽标；
- 新增 `/status` 数据看板（构建期静态页）：数据集规模、库存分布、35 家卡网报价/有货/最近核验/历史快照数、23 个采集来源登记表；页脚与 sitemap 同步；
- 文档：COLLECTORS（排除词扩充、"扩源后的质量检查"章节）、DEVELOPMENT / PROJECT_STRUCTURE（audit-prices / sources.ts / status）、DEPLOYMENT（上线检查清单加 audit:prices / /status）、README；新增 status 截图；
- 验证：83 测试全绿、lint/tsc、build（396 静态页含 /status）、smoke 20/20、/status HTTP 200 + 内容复核、audit strict 0 疑似。

### 关键结论
- "最低价审计"是扩源后最有用的回归检查：自动发现定金链接（标价 ¥10）、捆绑包（三合一）、档位变体（Copilot Max）三类误归类；
- cleanTitle 剥联系方式括号时，可能把"补差价"这类价格条件一起剥掉——价格类括号要保留，并在展示层加徽标。

### 影响文件
- `scripts/audit-prices.ts`（新）、`src/app/status/page.tsx`（新）、`src/lib/sources.ts`（新）
- `scripts/collect/taxonomy.ts`（cleanTitle / copilot 规则）、`scripts/collect/resolve-product.ts`（排除清单）、`src/lib/caveats.ts`（需补差价）
- `src/components/SiteFooter.tsx`、`src/app/sitemap.ts`、`tests/collector.test.ts`
- `README.md`、`docs/*`、`assets/screenshots/status.png`

### 后续事项
- 定时采集 workflow（workflow_dispatch）；长尾自定义商品合并；Docker 实测；价格历史随采集积累。

## 2026-12-29 21:35 - 第十轮：社区提交入口 + 采集 workflow（收尾）

### 用户目标
- 同前：仿照 PriceAI 的产品形态，做一个按搜索框搜商品与卡网信息的搜索引擎。

### 本轮处理
- 新增 GitHub Issue 表单：`.github/ISSUE_TEMPLATE/shop-submission.yml`（提交卡网：店铺名 / 地址 / 系统类型 / 品类 / 合规确认）与 `feedback.yml`（问题反馈 / 数据纠错）；
- 新增 `.github/workflows/collect.yml`：workflow_dispatch 手动触发 → `collect:all` → `import:feed`（全部 feed）→ `data:validate` → `audit:prices --strict` → `npm test` → `peter-evans/create-pull-request`（分支 collect/prices，自动建 / 更新 PR）；默认不启用定时，取消注释可每天 10:17（北京时间）自动采集；
- 页脚与指南页新增「提交卡网」「问题反馈」入口；README / COLLECTORS / DEPLOYMENT / PROJECT_STRUCTURE 同步；
- 校验：YAML 语法解析通过；lint / tsc / 83 测试；build（396 静态页）；smoke 20/20；首页与指南页链接渲染复核。

### 关键结论
- 社区补充用 GitHub Issue 表单即可，无需后端；采集自动化用 workflow_dispatch + PR（默认不自动定时，避免未经确认的自动提交）。

### 影响文件
- `.github/ISSUE_TEMPLATE/{shop-submission,feedback}.yml`、`.github/workflows/collect.yml`
- `src/components/SiteFooter.tsx`、`src/app/guide/page.tsx`、`README.md`、`docs/{COLLECTORS,DEPLOYMENT,PROJECT_STRUCTURE}.md`

### 后续事项（Backlog）
- 更多发卡网系统适配（链动小铺需有效 shop token）；长尾自定义商品合并；价格变化提醒 / 关注清单；Docker 构建实测；启用 workflow 每日定时。

## 2026-12-30 14:00 - 第十一轮：GitHub Pages 部署（静态导出 + 浏览器端检索）

### 用户目标
- 「把这个项目使用 githubpage 部署」——用 GitHub Pages 托管 CardHunter。

### 本轮处理
- 静态导出改造（`output: "export"`，basePath `/CardHunter`，trailingSlash）：
  - `engine.ts` 拆出 `default-engine.ts`（Node 默认引擎）；`engine.ts` 成为纯函数，可在浏览器运行；
  - 新增 `src/lib/client/search-client.ts`：fetch `/search-dataset.json` 后 `createSearchEngine(dataset)`；
  - `SearchExperience` 改为浏览器端检索（加载数据集 → 从 URL 还原状态 → 本地搜索 / 筛选 / 分页），`/search` 变成静态壳；
  - `SearchInput` 联想改用浏览器端引擎，并空闲预加载数据集；
  - `/shops` 品类筛选改为客户端 `ShopsDirectory`（读取 ?category= 本地过滤）；
  - `sitemap.ts` / `robots.ts` 加 `force-static`；
  - 新增 `AppLink`（prefetch=false）替换所有站内 Link，消除静态导出下 RSC 预取的 404；
  - 移除手写 `metadata.icons`（basePath 不加前缀导致 /icon.svg 404），改用文件式 `app/icon.svg`；
- 构建：`scripts/build-static-data.mjs`（public/search-dataset.json，~600KB）+ `scripts/build-pages.mjs`（临时把 src/app/api 改名 _api → next build → 恢复 → 写 out/.nojekyll；失败也恢复，并自愈上次中断残留）；
- 部署：`.github/workflows/deploy-pages.yml`（push main / workflow_dispatch → npm ci → build:pages → upload-pages-artifact → deploy-pages）；`gh api -X POST .../pages -f build_type=workflow` 开启 Pages；
- 验证：本地静态服务器挂载 /CardHunter/ 子路径 smoke 20/20；Node 模式 build + smoke 20/20 + /api 200；GitHub Pages 线上 smoke 20/20；https://shrinkshi.github.io/CardHunter/ 全路由 200。

### 关键结论
- GitHub Pages 无服务端：把搜索完整搬到浏览器端（同一套纯函数引擎 + 静态数据集 JSON）是可行且体验更好的方案（输入即搜无网络延迟）；
- 静态导出下 Next 的 Link 预取会请求不存在的 RSC 文件 → 统一 prefetch=false；
- 手写 metadata.icons 的绝对路径不会带 basePath → 用文件式 icon；
- 冒烟测试在慢网络下会在水合前输入 → SiteHeader 写 data-hydrated 标记，测试等待水合后再操作。

### 影响文件
- `next.config.ts`、`package.json`、`.gitignore`、`public/.nojekyll`
- `src/lib/search/{engine,default-engine,params}.ts`、`src/lib/client/search-client.ts`
- `src/components/{SearchExperience,SearchInput,ShopsDirectory,AppLink,SiteHeader}.tsx` 及 14 处 Link 导入
- `src/app/{search/page,shops/page,layout,sitemap,robots}.tsx`、`src/app/api/*`（改 import）
- `scripts/{build-static-data.mjs,build-pages.mjs,smoke-ui.mjs}`、`.github/workflows/deploy-pages.yml`
- `README.md`、`docs/{DEPLOYMENT,API,DEVELOPMENT,PROJECT_STRUCTURE}.md`

### 后续事项
- 自定义域名 / 仓库改名时调整 PAGES_BASE_PATH / PAGES_SITE_URL；
- 静态部署下 `/api/*` 不可用（需要 API 时用 Node 部署）。
