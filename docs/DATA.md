# 数据模型与接入

CardHunter 的数据集是仓库内的 JSON 文件（`src/data/`），不需要数据库。本文档说明每个文件的字段、校验规则，以及如何接入真实卡网数据。

## 文件一览

| 文件 | 说明 |
| --- | --- |
| `categories.json` | 品类 |
| `shops.json` | 卡网店铺 |
| `products.json` | 标准商品 |
| `offers.json` | 报价（商品 × 店铺） |
| `aliases.json` | 同义词组、意图词、热门搜索词 |
| `dataset-meta.json` | 数据集版本、演示标记、说明 |

此外还有两类由脚本维护的数据目录（不属于 `src/data`）：

| 目录 | 说明 |
| --- | --- |
| `data/feeds/<shopId>.json` | 采集器输出的 feed（`full: true` 表示该店当前全部报价），用于审计与重复导入 |
| `data/history/<shopId>.json` | 每次导入记录的价格历史快照；商品页「价格走势」据此计算（详见 [COLLECTORS.md](COLLECTORS.md#价格历史快照datahistoryshopidjson)） |

类型定义见 `src/lib/types.ts`。

## categories.json

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 品类 ID，如 `ai-subscription`、`streaming` |
| `name` | string | 全称，如 `AI 订阅会员` |
| `shortName` | string | 短名，用于徽标，如 `AI 订阅` |
| `description` | string | 一句话说明 |
| `keywords` | string[] | 品类级搜索词。**注意**：只放品类通用词（如「影音」「网盘」），不要把具体品牌名放进来，否则会造成跨品类误召回 |

## shops.json

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 店铺 ID（小写字母、数字、连字符），如 `xinghe-faka` |
| `name` | string | 店铺名称 |
| `domain` | string | 域名（不含协议） |
| `url` | string | 店铺首页 |
| `platform` | `dujiaoka` \| `ldxp` \| `kami` \| `self-hosted` \| `other` | 卡网系统类型 |
| `status` | `active` \| `unstable` \| `offline` \| `unknown` | 经营状态 |
| `categories` | string[] | 经营品类（品类 ID） |
| `description` | string | 店铺简介 |
| `tags` | string[] | 店铺标签 |
| `deliveryTypes` | DeliveryType[] | 支持的交付方式 |
| `paymentMethods` | string[] | 支付方式 |
| `contact` | `{ qq?, telegram?, group? }` | 联系方式（可选） |
| `riskNotes` | string[] | 风险提示，会显示在店铺页 |
| `foundedAt` | string? | 收录 / 成立时间（`YYYY-MM-DD`） |
| `lastCheckedAt` | string | 最近核验时间（ISO 8601） |
| `featured` | boolean? | 是否重点收录 |
| `isDemo` | boolean? | 是否为演示数据 |

## products.json

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 标准商品 ID，如 `chatgpt-plus` |
| `name` | string | 标准商品名 |
| `category` | string | 所属品类 ID |
| `brand` | string? | 品牌 / 厂商 |
| `aliases` | string[] | 搜索别名与常见叫法（至少 1 个），参与检索加权 |
| `description` | string | 一句话描述 |
| `tags` | string[] | 标签（`热门` 会获得轻量排序加成） |
| `isDemo` | boolean? | 是否为演示数据 |

## offers.json

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | string | 报价 ID（唯一） |
| `productId` | string | 标准商品 ID |
| `shopId` | string | 店铺 ID |
| `title` | string | 原站商品标题（保留原始措辞，用于核验） |
| `price` | number | 现价（人民币元，> 0） |
| `originalPrice` | number? | 划线价（≥ `price`） |
| `currency` | `"CNY"` | 币种 |
| `stock` | number \| null | 库存数量；`null` 表示商家未公开具体数量 |
| `stockStatus` | `in_stock` \| `low_stock` \| `out_of_stock` \| `unknown` | 库存状态 |
| `delivery` | DeliveryType | 交付方式 |
| `minQuantity` | number? | 起购数量 |
| `url` | string | 原站商品链接 |
| `tags` | string[] | 报价标签（如「自动发货」「质保」） |
| `warranty` | string? | 质保说明 |
| `updatedAt` | string | 报价更新时间（ISO 8601） |
| `firstSeenAt` | string? | 首次发现时间 |
| `isDemo` | boolean? | 是否为演示数据 |

**库存状态与库存数量的约束**（校验脚本会检查）：

- `stock` 为 `null` 表示商家未公开具体数量（例如只显示「库存 21–50」区间），此时以 `stockStatus` 为准；
- `in_stock` / `low_stock`：`stock` 必须 > 0，或为 `null`；
- `out_of_stock`：`stock` 必须为 0，或为 `null`；
- `unknown`：`stock` 必须为 `null`。

**交付方式 `delivery`**：

| 值 | 含义 |
| --- | --- |
| `auto` | 自动发货（通用） |
| `recharge` | 代充 / 直充（自己账号） |
| `account` | 成品号 |
| `cdkey` | 卡密 / CDK |
| `invite` | 邀请 / 团队席位 |
| `manual` | 人工发货 |
| `unknown` | 未知 / 其他 |

## aliases.json

```json
{
  "groups": [
    { "canonical": "chatgpt", "terms": ["chatgpt", "gpt", "openai"] },
    { "canonical": "netflix", "terms": ["netflix", "奈飞", "网飞"] }
  ],
  "intentTerms": ["会员", "订阅", "价格", "多少钱", "便宜", "推荐", "哪家", "靠谱", "购买", "商品", "卡网", "店铺", "有没有", "求", "哪个", "好用", "正规", "安全", "最低价", "低价", "现货", "自动发货"],
  "hotKeywords": ["ChatGPT Plus", "Claude Pro", "Netflix 会员"]
}
```

- `groups`：同义词组。查询中的词会扩展到同组其他词（权重 0.75）。**只收单 token 的词**（英文单词、中文二字词）；多词短语会被忽略。同组词应语义等价，不要把上下位词混在一起（例如不要把「plus」和「pro」放进同一组）。
- `intentTerms`：意图词 / 短语。在查询中按位置识别，只做低权重加分，不影响锚点与覆盖率。
- `hotKeywords`：首页与搜索页展示的热门搜索词。

## dataset-meta.json

| 字段 | 说明 |
| --- | --- |
| `name` | 数据集名称 |
| `version` | 版本号（导入脚本会自增） |
| `generatedAt` | 生成 / 最后修改时间 |
| `demo` | 是否纯演示数据集（仅当所有店铺都是演示店铺时为 `true`） |
| `note` | 给使用者看的说明 |

## 演示数据边界

演示数据必须满足：

- 所有记录 `isDemo: true`；
- 店铺 `domain` 以 `.example` 结尾（RFC 2606 保留后缀）；
- 报价 `url` 指向 `.example` 域名；
- `dataset-meta.json` 中 `demo: true`。

界面会对演示数据展示「演示数据」标记，并且不渲染「去原站」外链。校验脚本会拒绝违反上述规则的演示记录。

演示数据由 `scripts/seed-demo-data.mjs` 生成（固定随机种子 `20261229`，重复运行结果一致）。直接编辑 JSON 后不需要重新生成；只有想恢复初始演示数据时才运行该脚本。

## 采集器（推荐）

`scripts/collect/dujiao.ts` 可以采集独角数卡新版前台的公开商品接口，自动完成字段映射、标准商品匹配与自定义商品生成，输出 feed JSON 到 `data/feeds/<id>.json`：

```bash
npm run collect:all                                        # 采集 config/collector-sources.json 中启用的来源
npm run import:feed -- data/feeds/ac-card.json             # 导入（逐个 feed）
npm run data:validate && npm test
```

字段映射、品类推断、标准商品匹配、幂等性与合规注意见 [COLLECTORS.md](COLLECTORS.md)。当前已采集的店铺：AC 卡网（`ac-card`）、MFTT 小铺（`mfttai`）、Kapay 专业 AI 订阅（`kapay`）。

## 接入真实卡网

### 方式一：直接编辑 JSON

1. 在 `shops.json` 中新增店铺（`isDemo` 省略或设为 `false`，填写真实域名与链接）；
2. 在 `products.json` 中补充商品（或复用已有的标准商品，例如 `chatgpt-plus`）；
3. 在 `offers.json` 中新增报价（`shopId`、`productId` 必须存在，`url` 指向原站商品页）；
4. 运行 `npm run data:validate && npm test`；
5. `npm run dev` 查看效果。商品页与搜索卡片会自动显示「去原站」按钮。

### 方式二：Feed 导入（推荐给采集器）

准备一个 feed JSON：

```json
{
  "shop": {
    "id": "my-card-shop",
    "name": "示例发卡站",
    "domain": "cards.my-shop.com",
    "url": "https://cards.my-shop.com",
    "platform": "dujiaoka",
    "status": "active",
    "description": "一家卖数字商品的发卡站。",
    "tags": ["综合", "自动发货"],
    "paymentMethods": ["支付宝"],
    "riskNotes": ["大额订单建议先小额试单"],
    "lastCheckedAt": "2026-12-29T10:00:00+08:00"
  },
  "products": [
    {
      "id": "chatgpt-plus",
      "name": "ChatGPT Plus",
      "category": "ai-subscription",
      "aliases": ["GPT Plus", "ChatGPT 会员"],
      "description": "OpenAI 的 ChatGPT Plus 订阅。",
      "tags": ["AI", "订阅"]
    }
  ],
  "offers": [
    {
      "productId": "chatgpt-plus",
      "title": "【自动发货】ChatGPT Plus 成品号 月卡",
      "price": 129.9,
      "originalPrice": 159.9,
      "stock": 12,
      "stockStatus": "in_stock",
      "delivery": "account",
      "url": "https://cards.my-shop.com/buy/chatgpt-plus",
      "tags": ["成品号", "自动发货"],
      "warranty": "30天质保",
      "updatedAt": "2026-12-29T10:00:00+08:00"
    }
  ],
  "hotKeywords": ["ChatGPT Plus"]
}
```

运行：

```bash
npm run import:feed -- path/to/feed.json --dry-run   # 先预览
npm run import:feed -- path/to/feed.json             # 写入 src/data/*.json
npm run data:validate && npm test
```

导入脚本的行为：

- `shop` 必填 `id` / `name` / `domain`，且域名与报价链接不能使用 `.example`；
- `products` 可选：按 `id` 合并更新已存在的标准商品（保留原 `aliases` 等字段），新商品追加；`category` 必须是已有品类 ID；
- `offers` 必填 `productId` / `title` / `price` / `url`；`stockStatus` 可省略，由 `stock` 推导（`null` → unknown，0 → out_of_stock，1–5 → low_stock，>5 → in_stock）；
- 报价按 `id`，或「同店铺 + 同商品 + 同标题」去重更新，其余追加；
- 若 feed 带 `"full": true`（采集器生成），导入前会移除该店铺中不在 feed 里的旧报价，并清理无报价的自定义商品（`x-` 开头）；
- 店铺的 `categories` 与 `deliveryTypes` 若未提供，会从导入的报价推导；
- 导入记录 `isDemo: false`；已有演示记录保持不变，两者可以共存（`dataset-meta.demo` 会在存在真实店铺时变为 `false`）；
- 任何一条记录校验失败时，整个导入不会写入文件。

### 采集器约定

采集器只需要输出上面结构的 feed JSON，导入、校验、展示由 CardHunter 负责（现成的独角数卡适配器见 [COLLECTORS.md](COLLECTORS.md)）。采集时请注意：

- 遵守目标站点的服务条款与 `robots.txt`，控制请求频率；
- 不要抓取需要登录、付费或验证码才能看到的内容；
- 记录原始标题与链接，不要编造库存与更新时间；无法确认的字段用 `unknown` / `null`；
- 价格统一为人民币元；非人民币报价请先换算并保留原始信息在 `title` 或 `tags` 中。

## 校验与测试

- `npm run data:validate`：ID 唯一性、引用完整性、价格 / 库存 / 时间合法性、演示数据边界、别名配置完整性；失败时以非零状态退出并列出问题；
- `npm test`：除检索逻辑外，也包含数据完整性测试（`tests/data.test.ts`）。
