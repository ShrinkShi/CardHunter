<div align="center">

<img src="assets/screenshots/home.png" alt="CardHunter 首页截图" width="100%" />

# CardHunter

**一个搜索框，搜遍卡网的商品与店铺。**

聚合发卡网（卡网）的商品报价、库存与店铺信息，按商品聚合展示「有货最低价」，支持按品类、卡网、交付方式、价格区间与有货状态筛选比价。

[功能](#功能) · [快速开始](#快速开始) · [搜索是怎么工作的](#搜索是怎么工作的) · [数据接入](docs/DATA.md) · [API](docs/API.md) · [开发文档](docs/DEVELOPMENT.md)

![Next.js](https://img.shields.io/badge/Next.js-16.5-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Node](https://img.shields.io/badge/Node-%E2%89%A520.9-339933?logo=nodedotjs&logoColor=white)
![Data](https://img.shields.io/badge/%E6%95%B0%E6%8D%AE-%E6%BC%94%E7%A4%BA%2B%E9%87%87%E9%9B%86-orange)

</div>

> **数据说明**
> 当前数据集 = **23 家真实卡网**（AC 卡网、MFTT 小铺、Kapay 专业 AI 订阅、小久卡网、BurstPro AI、CCDAWANG 卡网、Morimm 卡网、Aitonse 小铺、猫咔 CatCard、8877 自营账号、T佬谷歌邮箱店、Aisou 智充、GPTCZ 卡网、特惠购 Tehuio、Wiki123 卡网、月饼科技社、NikoCard、ShopCard AI、实惠AI批发网、ai-buy、蔚莱云 Ai、yh-mo 店铺、账号66 批发店，经公开商品接口采集）+ **12 家演示卡网**（虚构名称、`.example` 保留域名、`isDemo: true`）。共 35 家卡网、340 款商品、1043 条报价（637 条有货）。采集数据是采集时刻的快照，价格与库存可能已变化，请以原站为准。采集与接入方法见 [docs/COLLECTORS.md](docs/COLLECTORS.md) 与 [docs/DATA.md](docs/DATA.md)。

---

## 这是什么

CardHunter 是一个**卡网搜索引擎**。卡网（发卡网）里卖的是数字商品：AI 订阅、影音会员、软件授权、网盘会员、游戏点卡、成品账号……这些商品分散在成百上千个发卡站里，命名混乱、库存与价格随时变化。

CardHunter 想解决的是「**我想买某个东西，哪家卡网在卖、多少钱、有没有货、怎么交付、什么时候更新的**」这个问题：

- 输入一个关键词，同时搜**商品**和**卡网**；
- 结果按标准商品聚合，展示**有货最低价**与最多 3 条报价，点进商品页看全部卡网报价；
- 每条报价保留**原站标题、所属卡网、交付方式、库存、更新时间**，方便回原站核验；
- 只做信息聚合与检索：**不卖货、不收款、不担保任何交易**。

### 适合谁

- 想买 AI 订阅 / 会员 / 软件授权，但不想在十几个卡网之间来回切换比价的人；
- 想先看「有货最低价」再决定是否回原站下单的人；
- 想维护自己的卡网收录清单、把自己的采集数据接进来的站长或开发者。

## 功能

| 模块 | 说明 |
| --- | --- |
| 首页搜索 | 大搜索框 + 输入联想（商品名 / 别名 / 卡网名 / 品类）+ 热门搜索词 + 最近搜索；支持中文、英文、别名与**拼音**（`weiruan` → 微软、`naifei` → 奈飞、`wangpan` → 网盘、`youxi` → 游戏） |
| 搜索页 | 输入即搜（160ms 防抖），结果、筛选、排序、分页全部同步到 URL，可分享、可前进后退 |
| 商品聚合 | 命中的报价按标准商品聚合；「有货最低价」只统计有货与库存紧张的报价，缺货/未知明确标注 |
| 筛选与分面 | 品类、卡网、交付方式、价格区间、仅看有货；分面计数基于查询级结果，不受当前筛选影响 |
| 排序 | 相关度、价格从低到高 / 从高到低、报价最多、最近更新 |
| 商品页 | 全部卡网报价（原站标题、交付方式、价格、划线价、库存、质保、更新时间）、价格概况、同类商品 |
| 卡网大全 / 卡网页 | 按品类浏览卡网；店铺概况、在售商品、最近更新报价、风险提示、联系方式与支付方式 |
| 使用指南 | 搜索原理、数据接入方式、风险边界的可读说明（`/guide`） |
| 数据看板 | `/status`：数据集规模、每家卡网的报价 / 有货 / 最近核验 / 历史快照数、采集来源登记表与启用状态 |
| 社区补充 | GitHub Issue 表单：`提交卡网`（店铺名称 / 地址 / 系统类型 / 品类）与 `问题反馈 / 数据纠错`；页脚与指南页均有入口 |
| 采集 workflow | `.github/workflows/collect.yml`：手动触发（workflow_dispatch）→ 采集 / 导入 / 校验 / 最低价审计 / 测试 → 自动创建或更新 PR（可取消注释启用每日定时） |
| 检索 API | `/api/search`、`/api/suggest`、`/api/overview`，见 [docs/API.md](docs/API.md) |
| 数据工具 | 数据校验、统计、演示数据生成器、Feed 导入脚本（`npm run data:validate` 等）；自定义商品合并工具（`npm run merge:product`）；最低价审计（`npm run audit:prices`，列出每个标准商品最便宜的有货报价并标记疑似误归类 / 附带条件） |
| 采集器 | 三种公开接口采集器（`npm run collect:all`，共 23 家来源）：独角数卡 `/api/v1/public/products`（8 家）、公开商品接口 `/api/products`（猫咔 CatCard）、Kami 风格卡密站 `/user/api/index/commodity`（14 家）；自动匹配标准商品（规格优先；多倍档位 5X/20X/50X 有专属标准商品，如 ChatGPT Pro 20X、Gemini Ultra 5x，没有专属商品时不归入基础档位；第三方号池 / 额度包 / ChatGPT Free 普号 / Codex 授权类不误归为标准订阅）、为无法匹配的商品生成自定义条目、推断品类与交付方式，输出 feed JSON 后导入；完整 feed 导入时替换该店旧报价并清理孤儿商品 |
| 价格历史 | 每次导入记录快照到 `data/history/<shopId>.json`；商品页展示近 30 天「有货最低价」走势、历史最低价与较首次变化（快照 ≥2 个采集日后出曲线） |
| 报价提示 | 从原站标题自动识别「需资格/搭配」「无质保」「下单前看说明」等限制条件，在报价行以提示徽标展示 |
| 测试 | 83 个 Node 单元测试（分词 / 排序 / 筛选 / 分面 / 数据完整性 / 采集器映射 / 价格历史 / 合并映射）+ 20 项浏览器交互冒烟检查 |
| 其他 | 深色模式、响应式布局、SEO（metadata / sitemap / robots / JSON-LD）、无障碍标签 |

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | [Next.js 16](https://nextjs.org/)（App Router、React Server Components、Route Handlers） |
| UI | [React 19](https://react.dev/)、[Tailwind CSS 4](https://tailwindcss.com/)、[lucide-react](https://lucide.dev/) 图标 |
| 语言 | TypeScript 5（`strict`） |
| 检索 | 项目内独立实现：中文 bigram + 英文分词、同义词扩展、BM25、分面与聚合（`src/lib/search/`） |
| 数据 | 仓库内 JSON 数据集（`src/data/*.json`），无数据库依赖；导入脚本输出同样的 JSON |
| 工具链 | Node.js ≥ 20.9、npm、ESLint 9、tsx（运行 TS 脚本与测试）、playwright-core（可选，UI 冒烟测试） |
| 部署 | 任意支持 Next.js 的 Node 环境；`npm run build && npm run start` 即可 |

## 快速开始

```bash
# 1. 安装依赖（Node.js ≥ 20.9）
npm install

# 2. 启动开发服务
npm run dev
# 打开 http://localhost:3000       首页
# 打开 http://localhost:3000/search 搜索页
# 打开 http://localhost:3000/shops  卡网大全

# 3. 生产构建与启动（Node 部署，含 /api/* 路由）
npm run build
npm run start

# 4. GitHub Pages 静态导出（纯静态，无 /api/*，搜索在浏览器端完成）
npm run build:pages          # 产物在 out/，basePath=/CardHunter
```

**GitHub Pages 在线版**：<https://shrinkshi.github.io/CardHunter/>（由 `.github/workflows/deploy-pages.yml` 在 push 到 main 后自动构建部署）。

可选环境变量（见 [.env.example](.env.example)）：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | 站点绝对地址，用于 metadata、sitemap、robots、JSON-LD |

无需数据库、无需 API Key。未配置任何环境变量时，前台使用仓库内的演示数据集。

## 搜索是怎么工作的

检索引擎在 `src/lib/search/`，不依赖外部搜索服务，核心步骤：

1. **归一化与分词**：NFKC + 小写 + 标点转空格；中文按连续汉字段切 bigram（「成品号」→ 成品 / 品号），英文数字按词切（「ChatGPT-Plus」→ chatgpt / plus）。
2. **别名扩展**：`src/data/aliases.json` 维护同义词组（`gpt / chatgpt / openai`、`奈飞 / netflix / 网飞`、`网盘 / 云盘 / 云存储` 等），查询词自动扩展，权重 0.75。
3. **意图词**：「哪家」「便宜」「多少钱」「推荐」「会员」等只做低权重加分，不影响召回门槛 —— `ChatGPT 哪家便宜` 与 `ChatGPT` 得到同一批商品。
4. **匹配门槛**：查询里第一个非意图词是锚点，必须命中；覆盖率 = 命中的必选 token / 必选 token 总数，需 ≥ 60%。这样 `claude pro` 不会召回只有 pro 的 Cursor Pro，`奈飞会员` 也能正确命中 Netflix。
5. **BM25 打分**：每条报价是一篇文档，字段权重为商品名 4、别名 2.5、原站标题 2.5、品牌 2、商品标签 1.2、品类 1.2、卡网名 1.0、描述 0.6；再叠加短语命中、精确商品名、库存（有货 ×1.06 / 缺货 ×0.82）、时效、热门标记等加权。
6. **聚合与最低价**：命中的报价按标准商品聚合；「有货最低价」只统计 `in_stock` / `low_stock`，没有有货报价时才退回全部最低价并明确标注。
7. **筛选、分面、排序、分页**：见 `/guide` 页面与 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

更多细节（含示例）见站内 [使用指南](/guide) 与 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#搜索模块)。

## 数据

数据集在 `src/data/` 下，均为 JSON：

| 文件 | 内容 |
| --- | --- |
| `categories.json` | 11 个品类（AI 订阅、AI API、影音、软件、网盘、网络、游戏、账号、学习、设计、其他） |
| `shops.json` | 35 家卡网（12 家演示 + 23 家公开接口采集） |
| `products.json` | 340 款商品（63 款标准商品，含 Grok Plus/Super/Ultra/Premium、ChatGPT Pro 5X/20X/50X、ChatGPT Codex 额度、Gemini Plus/Ultra 5x/Ultra 20x、Claude Ultra 等档位商品 + 277 款采集时自动生成的自定义商品） |
| `offers.json` | 1043 条报价（167 条演示 + 876 条采集；637 条有货） |
| `aliases.json` | 同义词组、意图词、热门搜索词 |
| `dataset-meta.json` | 数据集版本、演示标记与说明 |

- 校验：`npm run data:validate`；统计：`npm run data:stats`；
- 采集真实卡网：`npm run collect:all`（来源登记在 `config/collector-sources.json`）→ `npm run import:feed -- data/feeds/<id>.json`；
- 价格历史：`data/history/<shopId>.json`（每次导入自动记录快照，最多保留 90 个）；
- 接入其它数据：按 [docs/DATA.md](docs/DATA.md) 编辑 JSON 或使用 `npm run import:feed -- path/to/feed.json`；
- 重新生成演示数据：`node scripts/seed-demo-data.mjs`（固定随机种子，结果可复现）。**注意**：它会覆盖 `src/data/*.json`，包括已导入的真实数据，仅在需要恢复纯演示数据时使用。

> 所有演示记录都带 `isDemo: true`，界面会显示「演示数据」标记；演示报价不渲染「去原站」外链。

## 项目结构

```text
CardHunter/
├─ src/
│  ├─ app/                    # App Router 页面与 API
│  │  ├─ page.tsx             # 首页
│  │  ├─ search/page.tsx      # 搜索页（静态壳 + 浏览器端检索 SearchExperience）
│  │  ├─ products/[id]/       # 商品详情
│  │  ├─ shops/               # 卡网大全 + 卡网页
│  │  ├─ guide/page.tsx       # 使用指南
│  │  ├─ status/page.tsx      # 数据看板（数据集 / 卡网 / 来源登记表）
│  │  ├─ api/search|suggest|overview/  # Route Handlers（仅 Node 部署；静态导出时由 build:pages 临时移出）
│  │  ├─ layout.tsx / globals.css      # 布局、主题脚本、设计 token
│  │  ├─ sitemap.ts / robots.ts / error.tsx / not-found.tsx
│  ├─ components/             # 页面与业务组件（SearchInput、SearchExperience、ShopCard、ShopsDirectory、AppLink 等）
│  ├─ lib/
│  │  ├─ search/              # text.ts 分词、engine.ts 索引与打分（createSearchEngine 工厂，纯函数可跑在浏览器）、default-engine.ts（Node 默认引擎）、params.ts URL 状态
│  │  ├─ client/search-client.ts # 浏览器端检索：加载 /search-dataset.json 并构建引擎
│  │  ├─ data.ts              # 数据集加载、聚合与展示辅助
│  │  ├─ history.ts           # 价格历史：每日有货最低价聚合、历史统计
│  │  ├─ sources.ts           # 读取 config/collector-sources.json（数据看板用）
│  │  ├─ caveats.ts           # 报价限制条件识别（需资格/无质保/看说明）
│  │  ├─ labels.ts / format.ts / types.ts
│  └─ data/                   # JSON 数据集（见上）
├─ scripts/                   # 演示数据生成、校验、统计、Feed 导入、UI 冒烟
│  ├─ merge-products.ts       # 自定义商品合并工具（--list / --from --to）
│  ├─ audit-prices.ts         # 标准商品最低价审计（疑似误归类 / 条件标记）
│  ├─ build-static-data.mjs   # 生成 public/search-dataset.json（浏览器端检索数据）
│  ├─ build-pages.mjs         # GitHub Pages 静态导出（临时移出 /api、next build、恢复、写 .nojekyll）
│  └─ collect/                # 采集器：taxonomy.ts / resolve-product.ts / dujiao.ts / public-products.ts / kami.ts / run-collectors.ts
├─ .github/                   # ISSUE_TEMPLATE（提交卡网 / 问题反馈）+ workflows/{collect.yml, deploy-pages.yml}
├─ config/collector-sources.json  # 采集来源登记表（id / 名称 / baseUrl / platform / enabled）
├─ config/product-overrides.json   # 自定义商品 → 标准商品的人工合并映射（merge:product 维护）
├─ data/feeds/                # 采集器输出的 feed JSON（审计与重复导入用）
├─ data/history/              # 每次导入记录的价格历史快照（按店铺）
├─ tests/                     # node:test 单元测试 + fixtures/dataset.ts 夹具
├─ docs/                      # 详细文档
├─ assets/screenshots/        # README 截图
├─ .dev-records/              # 开发过程记录
└─ package.json / tsconfig.json / next.config.ts / eslint.config.mjs
```

更细的模块职责见 [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md)。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动开发服务（默认 3000 端口） |
| `npm run build` / `npm run start` | 生产构建 / 启动生产服务（Node 部署，含 `/api/*`） |
| `npm run build:pages` | GitHub Pages 静态导出（`output: export`，basePath `/CardHunter`，产物 `out/`；搜索在浏览器端完成） |
| `npm run lint` | ESLint 检查 |
| `npm run typecheck` | TypeScript 类型检查（`tsc --noEmit`） |
| `npm test` | 运行 83 个单元测试（node:test + tsx；其中 16 个依赖演示数据的断言在混合数据集下自动跳过） |
| `npm run data:validate` | 校验数据集（ID、引用、价格、库存、演示边界） |
| `npm run data:stats` | 打印数据集统计 |
| `npm run import:feed -- <feed.json> [--dry-run]` | 导入外部 Feed（真实卡网数据） |
| `npm run collect:all` | 采集 registry 中启用的独角数卡来源，输出 `data/feeds/<id>.json` |
| `npm run collect:dujiao -- --source <id>` | 采集单个独角数卡来源（或 `--url <baseUrl> --id <id> --name <名称>`） |
| `npm run collect:public -- --source <id>` | 采集单个 public-products 来源（`/api/products`） |
| `npm run collect:kami -- --source <id>` | 采集单个 Kami 风格来源（`/user/api/index/commodity`） |
| `npm run merge:product -- --list` / `--from <x-...> --to <标准商品>` | 查看 / 合并自定义商品到标准商品（写入 `config/product-overrides.json`） |
| `npm run audit:prices [-- --strict]` | 标准商品最低价审计：Top-N 有货报价 + 疑似误归类 / 条件标记（`--strict` 有疑似时非零退出） |
| `npm run smoke:ui` | 浏览器交互冒烟测试（需先启动服务与本机 Chrome/Edge） |

## 文档

- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) — 目录与模块职责
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — 本地开发、测试、搜索模块与样式系统
- [docs/DATA.md](docs/DATA.md) — 数据模型、校验规则、Feed 导入与真实数据接入
- [docs/COLLECTORS.md](docs/COLLECTORS.md) — 独角数卡采集器、来源登记表、映射规则与合规注意
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Node / Docker / Vercel 部署与定时采集思路
- [docs/API.md](docs/API.md) — `/api/search`、`/api/suggest`、`/api/overview` 的参数与响应
- 站内 `/guide` — 面向普通用户的搜索原理与风险说明

## 风险边界

- CardHunter **不卖货、不收款、不参与交易**，也不为任何卡网或商品担保；
- 价格、库存、交付方式来自卡网公开信息或人工整理，**可能滞后或出错**，最终以原站为准；
- 「有货最低价」是信息聚合结果，**不代表推荐**，也不代表该报价一定可成交；
- 低价商品可能是共享账号、拼车车位或来源不明的额度，购买前请确认是否独享、质保范围与退款规则；
- 接入真实数据时，请遵守目标站点的服务条款与 robots 规则，控制采集频率，不要抓取需要登录或付费才能看到的内容。

## 后续可做

- [x] 采集器：独角数卡公开商品接口采集器（已接入 8 家真实卡网）
- [x] 价格历史：导入时记录快照，商品页展示近 30 天走势与历史最低价
- [ ] 更多发卡网系统适配：链动小铺（shopApi）、Kami、其他自建站（目前已支持独角数卡与 public-products 公开接口）
- [ ] 定时采集（cron / GitHub Actions）与价格 / 库存变化提醒（思路见 docs/DEPLOYMENT.md）
- [ ] 用户提交：卡网 / 商品提交与审核流程
- [ ] 数据持久化：把 JSON 数据集迁移到数据库（如 Supabase / SQLite）以支持更大规模
- [x] 部署说明：Node / Docker / Vercel（docs/DEPLOYMENT.md + Dockerfile，Docker 未在本机验证）
- [ ] Cloudflare / 容器编排等更多部署示例

## 参考与致谢

产品形态参考了 [dimthink/PriceAI](https://github.com/dimthink/PriceAI)（AI 订阅与中转 API 比价雷达）：同样以「搜索 + 比价 + 风险边界」为核心，按标准商品聚合多渠道报价。PriceAI 使用 Source Available License（限制商业托管与竞争性公共服务），因此 CardHunter **未使用其任何源码**，检索、页面与数据均为独立实现；在信息架构（商品聚合、有货最低价、分面筛选、风险声明）上参考了它的产品思路。

## License

本仓库尚未声明开源许可证（默认保留所有权利）。如需开源，请先添加 `LICENSE` 文件再对外发布。
