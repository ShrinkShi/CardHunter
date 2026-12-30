# 项目结构

```text
CardHunter/
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx                # 根布局：metadata、主题初始化脚本、页头、页脚
│  │  ├─ globals.css               # Tailwind 4 + 设计 token + 组件类
│  │  ├─ page.tsx                  # 首页（服务端组件）
│  │  ├─ search/page.tsx           # 搜索页（静态壳）：由 SearchExperience 在浏览器端加载数据集并检索
│  │  ├─ products/[id]/page.tsx    # 商品详情（SSG，generateStaticParams）
│  │  ├─ shops/page.tsx            # 卡网大全（静态；品类筛选由 ShopsDirectory 在客户端完成）
│  │  ├─ shops/[id]/page.tsx       # 卡网页（SSG）
│  │  ├─ guide/page.tsx            # 使用指南（静态）
│  │  ├─ status/page.tsx           # 数据看板（数据集 / 卡网 / 来源登记表）
│  │  ├─ api/
│  │  │  ├─ search/route.ts        # GET /api/search
│  │  │  ├─ suggest/route.ts       # GET /api/suggest
│  │  │  └─ overview/route.ts      # GET /api/overview
│  │  ├─ sitemap.ts / robots.ts
│  │  ├─ error.tsx / not-found.tsx / icon.svg
│  ├─ components/
│  │  ├─ SiteHeader.tsx            # 客户端：导航、页头搜索框、主题切换
│  │  ├─ SiteFooter.tsx            # 服务端：链接、演示数据声明
│  │  ├─ SearchInput.tsx           # 客户端：输入联想、最近搜索、键盘选择（首页 / 页头 / 搜索页共用）
│  │  ├─ HomeSearch.tsx            # 客户端：首页大搜索框 + 热门词
│  │  ├─ SearchExperience.tsx      # 客户端：搜索页全部交互（加载静态数据集 → 浏览器端引擎 → 状态 / URL / 筛选 / 结果 / 加载更多）
│  │  ├─ ShopsDirectory.tsx        # 客户端：卡网大全品类筛选（读取 ?category= 本地过滤）
│  │  ├─ AppLink.tsx               # 站内 Link 封装（prefetch=false，避免静态导出下 RSC 预取 404）
│  │  ├─ ProductCard.tsx           # 首页 / 同类商品卡
│  │  ├─ ShopCard.tsx              # 卡网目录卡
│  │  ├─ OfferLine.tsx             # 报价行（卡网 + 交付方式 + 价格 + 库存）
│  │  ├─ badges.tsx                # 库存 / 交付 / 店铺状态 / 演示 徽标
│  │  ├─ CategoryIcon.tsx          # 品类图标映射
│  │  ├─ PriceSparkline.tsx        # 价格走势折线图（SVG）
│  │  ├─ SectionHeading.tsx / Logo.tsx / JsonLd.tsx / ThemeToggle.tsx
│  ├─ lib/
│  │  ├─ search/
│  │  │  ├─ text.ts                # 归一化、分词、带位置分词
│  │  │  ├─ types.ts               # 搜索请求 / 结果类型
│  │  │  ├─ engine.ts              # 索引、BM25、过滤、聚合、分面、排序、suggest（纯函数，浏览器 / Node 通用）
│  │  │  ├─ default-engine.ts      # Node 默认引擎（读取 src/data 单例；/api/* 使用）
│  │  │  └─ params.ts              # URL 状态解析与构建
│  │  ├─ data.ts                   # 数据集加载、查找表、统计、聚合辅助（服务端 / 脚本使用）
│  │  ├─ history.ts                # 价格历史：每日有货最低价、历史统计、读取 data/history
│  │  ├─ sources.ts                # 读取 config/collector-sources.json（数据看板用）
│  │  ├─ caveats.ts                # 报价限制条件识别（需资格/搭配、无质保、看说明）
│  │  ├─ labels.ts                 # 展示文案常量（客户端可安全引用）
│  │  ├─ format.ts                 # 价格 / 时间格式化、cn
│  │  └─ types.ts                  # 数据模型类型
│  └─ data/
│     ├─ categories.json / shops.json / products.json / offers.json
│     ├─ aliases.json / dataset-meta.json
├─ scripts/
│  ├─ seed-demo-data.mjs           # 演示数据生成器（确定性）
│  ├─ validate-data.ts             # 数据校验
│  ├─ data-stats.ts                # 数据统计
│  ├─ import-feed.ts               # Feed 导入（full feed 替换旧报价 + 价格历史快照）
│  ├─ build-static-data.mjs        # 生成 public/search-dataset.json（浏览器端检索数据）
│  ├─ build-pages.mjs              # GitHub Pages 静态导出（移出 /api → next build → 恢复 → .nojekyll）
│  ├─ merge-products.ts            # 自定义商品合并工具（--list / --from --to → product-overrides.json）
│  ├─ audit-prices.ts              # 标准商品最低价审计（疑似误归类 / 条件标记）
│  ├─ smoke-ui.mjs                 # 浏览器交互冒烟测试（playwright-core + 本机 Chrome）
│  └─ collect/
│     ├─ taxonomy.ts               # 标题清洗、品类推断、交付方式推断、标准商品匹配规则、档位/多倍档位判断
│     ├─ resolve-product.ts        # 规格优先的标准商品匹配 + 自定义商品解析（两个适配器共用）
│     ├─ dujiao.ts                 # 独角数卡公开商品接口采集器（映射 + CLI）
│     ├─ public-products.ts        # 公开商品接口采集器（/api/products，如猫咔 CatCard）
│     ├─ kami.ts                   # Kami 风格卡密站采集器（/user/api/index/commodity）
│     └─ run-collectors.ts         # 依次运行 registry 中启用的来源（按 platform 分发）
├─ .github/                        # ISSUE_TEMPLATE（提交卡网 / 问题反馈）+ workflows/{collect.yml（采集 → PR）, deploy-pages.yml（GitHub Pages）}
├─ config/collector-sources.json   # 采集来源登记表（id / name / baseUrl / platform / enabled）
├─ config/product-overrides.json   # 自定义商品 → 标准商品的人工合并映射（merge:product 维护）
├─ Dockerfile / .dockerignore      # 生产镜像（docs/DEPLOYMENT.md 有说明）
├─ data/feeds/                     # 采集器输出的 feed JSON（data/feeds/<id>.json）
├─ data/history/                   # 每次导入记录的价格历史快照（data/history/<shopId>.json）
├─ tests/
│  ├─ fixtures/dataset.ts          # 引擎测试夹具数据集
│  ├─ text.test.ts / search.test.ts / data.test.ts
│  ├─ engine.test.ts               # 基于夹具的引擎行为测试
│  ├─ collector.test.ts            # 采集器规则与映射测试
│  └─ history.test.ts              # 价格历史聚合测试
├─ docs/                           # 本文档、DEVELOPMENT、DATA、COLLECTORS、API、DEPLOYMENT
├─ assets/screenshots/             # README 截图
├─ .dev-records/                   # 开发过程记录
├─ package.json / tsconfig.json / next.config.ts / postcss.config.mjs / eslint.config.mjs
```

## 数据流

```text
config/collector-sources.json ──► scripts/collect/dujiao.ts（公开商品接口）
                                        │  feed：shop + products + offers
                                        ▼
                              data/feeds/<id>.json ──► npm run import:feed ──┐
                                                                             ▼
src/data/*.json
   │  import（构建期打包 / 运行期读取）
   ▼
src/lib/data.ts ── 查找表、统计、价格聚合 ──► 首页 / 商品页 / 卡网页（服务端组件，构建期或请求期渲染）
   │
   ▼
src/lib/search/engine.ts
   │  getIndex()：惰性构建一次（报价倒排 + 店铺倒排 + 别名表 + 意图短语）
   │  search(request)：分词 → 扩展 → BM25 → 门槛 → 加权 → 过滤 → 聚合 → 分面 → 排序 → 分页
   ▼
SearchResult（JSON 可序列化）
   ├─► src/app/search/page.tsx（SSR 初始结果）──► SearchExperience（客户端水合）
   └─► src/app/api/search/route.ts（GET /api/search）──► SearchExperience 的后续请求
```

## 搜索页请求流程

```text
用户输入 / 点击筛选 / 切换排序 / 切换页签
        │  setState(next)
        ▼
useEffect：buildSearchParams(state) 与上次不同？
        │  是 → history.replaceState('/search?...') → 160ms 防抖
        ▼
fetch('/api/search?' + qs) ──► search(toSearchRequest(parseSearchState(qs)))
        │  （AbortController 取消旧请求；requestSeq 丢弃过期响应）
        ▼
setResult / setProducts / setShops → 重新渲染结果、分面、计数
```

- 初次进入 `/search?...`：服务端组件已计算 `initialResult`，客户端首屏无需等待接口；
- 点击「加载更多」：不改变 `state`，直接以 `page + 1` / `shopPage + 1` 请求并追加结果；
- 浏览器前进 / 后退：`popstate` 时从 `window.location.search` 还原 `state`，触发同样的请求流程。

## 职责边界

| 位置 | 可以做什么 | 不要做什么 |
| --- | --- | --- |
| `src/app/**/page.tsx`（服务端） | 读取数据集、调用 `search()`、组装 metadata、渲染静态结构 | 使用浏览器 API |
| `src/components/*`（客户端） | 交互、fetch `/api/*`、读写 `localStorage`、操作 URL | 从 `@/lib/data` 导入（会把整个数据集打进客户端包） |
| `src/lib/search/*` | 纯函数式检索与 URL 状态处理 | 访问 DOM / 网络 |
| `scripts/*` | 读写 `src/data/*.json`、抓取公开接口（采集器）、启动浏览器冒烟 | 在运行时被页面引用 |
| `scripts/collect/*` | 抓取公开商品接口并映射为 feed；只使用 `taxonomy.ts` 的纯函数与注入的 `fetch` | 写入 `src/data`（必须经过 `import:feed`） |
