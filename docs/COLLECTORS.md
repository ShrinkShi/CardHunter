# 采集器

CardHunter 的数据管线是：

```text
config/collector-sources.json（来源登记表）
        │
        ▼
scripts/collect/dujiao.ts（独角数卡公开商品接口采集器）
        │  抓取 /api/v1/public/products → 映射为标准 feed
        ▼
data/feeds/<id>.json（feed：shop + products + offers，可审计、可重复导入）
        │
        ▼
npm run import:feed -- data/feeds/<id>.json
        │  校验、去重（按 id / 店铺+商品+标题）、合并进 src/data/*.json
        ▼
src/data/{shops,products,offers,aliases,dataset-meta}.json → 页面与检索
```

采集器只读取**公开**商品接口，不登录、不下单、不抓取需要付费或授权才能看到的内容；每次运行对每个店铺只请求一次，并使用明确的 UA（`CardHunterBot/0.2`）。

## 当前支持的来源类型

| 平台 | 接口 | 说明 |
| --- | --- | --- |
| `dujiaoka`（独角数卡新版前台） | `GET {baseUrl}/api/v1/public/products` | 返回店铺全部在售商品（标题、价格、SKU、库存、分类、交付类型） |

已登记并采集的店铺（`config/collector-sources.json`）：

| id | 名称 | 地址 | 说明 |
| --- | --- | --- | --- |
| `ac-card` | AC 卡网 | https://ac-card.org | 9 条报价，AI 订阅为主 |
| `mfttai` | MFTT 小铺 | https://shop.mfttai.com | 41 条报价，CDK / 卡密为主，库存数量对部分商品隐藏 |
| `kapay` | Kapay 专业 AI 订阅 | https://kapay.shop | 8 条报价，人工交付代充为主 |

> 采集数据是采集时刻的快照；重新采集后再次导入即可刷新。演示数据（12 家虚构店铺）与真实采集数据可以共存，各自带 `isDemo` 标记。

## 快速开始

```bash
# 1. 采集全部启用的来源 → data/feeds/<id>.json
npm run collect:all

# 只预览统计，不写文件
npm run collect:all -- --dry-run

# 只采集一个来源
npm run collect:dujiao -- --source ac-card
npm run collect:dujiao -- --url https://shop.example.com --id my-shop --name "我的卡网"

# 2. 导入（逐个 feed）
npm run import:feed -- data/feeds/ac-card.json
npm run import:feed -- data/feeds/mfttai.json
npm run import:feed -- data/feeds/kapay.json

# 3. 校验
npm run data:validate && npm test
```

`--dry-run` 只打印统计（原始商品数、报价数、有货/缺货/未知、商品条目数）。采集失败（403 / 超时 / 返回 HTML）不会写文件，错误信息会指出是哪个来源。

## 来源登记表

`config/collector-sources.json`：

```json
{
  "version": 1,
  "sources": [
    {
      "id": "ac-card",
      "name": "AC 卡网",
      "baseUrl": "https://ac-card.org",
      "platform": "dujiaoka",
      "enabled": true,
      "note": "独角数卡新版前台，公开商品接口 /api/v1/public/products"
    }
  ]
}
```

| 字段 | 说明 |
| --- | --- |
| `id` | 来源 / 店铺 id（小写字母、数字、连字符），同时决定 `data/feeds/<id>.json` 与导入后的店铺 id |
| `name` | 店铺展示名 |
| `baseUrl` | 站点根地址（不含 `/api/...`） |
| `platform` | 采集器类型，目前支持 `dujiaoka` |
| `enabled` | `false` 时 `collect:all` 跳过 |
| `note` | 备注（可选） |
| `description` | 店铺简介（可选，缺省时自动生成） |

## 字段映射（独角数卡 → CardHunter）

| CardHunter | 来源 | 说明 |
| --- | --- | --- |
| 店铺 `id` / `name` / `domain` / `url` | 登记表 / `baseUrl` | `domain` 取 `baseUrl` 的 host |
| 店铺 `categories` | 报价对应商品的品类去重 | |
| 店铺 `deliveryTypes` | 报价的交付方式去重（排除 unknown） | |
| 店铺 `riskNotes` | 固定两条 | 自动采集不等于推荐；价格库存可能滞后 |
| 店铺 `lastCheckedAt` | 本次采集时间 | |
| 商品 `id` | 标准商品匹配规则（`taxonomy.ts` 的 `PRODUCT_RULES`） | 匹配到的 id 必须已存在于 `products.json` |
| 商品（未匹配时） | 清洗后的商品标题 | 生成 `x-<slug>` 或 `x-<hash8>` 的自定义商品，品类由标题推断 |
| 报价 `title` | 商品标题 + SKU 规格（`商品 / 规格`） | 经 `cleanTitle` 去标签、去联系方式从句、去 emoji |
| 报价 `price` | `sku.price_amount ?? product.price_amount` | 保留两位小数 |
| 报价 `stock` | SKU 级与商品级的 `auto_stock_available + manual_stock_available` | 商家隐藏数量（`stock_quantity_hidden`）时为 `null` |
| 报价 `stockStatus` | `stock_status` / `is_sold_out` + 库存数量 | `in_stock` 但数量 ≤5 时归为 `low_stock`；隐藏数量时以商家公布状态为准 |
| 报价 `delivery` | 标题关键词 + `fulfillment_type` 兜底 | 邀请/席位 → `invite`；卡密/CDK → `cdkey`；代充/直充 → `recharge`；成品号/账号 → `account`；否则按 `auto` / `manual` / `unknown` |
| 报价 `url` | `{baseUrl}/products/{slug}` | 独角数卡新版前台的详情路由 |
| 报价 `tags` | 店铺分类名 + 自动/人工发货 | |
| 报价 `id` | `offer-<shopId>-<hash8(productId|title)>` | 稳定：重复采集同一商品会更新而不是新增 |
| 报价 `updatedAt` | 本次采集时间 | |

### 品类推断（`inferCategory`）

只使用**标题**推断，顺序为：`ai-api` → `ai-subscription` → `game` → `streaming` → `software` → `cloud` → `network` → `learning` → `design` → `account` → 兜底 `other`。规则在 `scripts/collect/taxonomy.ts`，由 `tests/collector.test.ts` 覆盖。

> 不要用店铺自定义分类名做主要依据：独角数卡店铺常把无关商品放在 "gpt" 分类下（例如"币安买u教程"），会把品类带偏。

### 标准商品匹配（`matchStandardProduct`）

按 `PRODUCT_RULES` 顺序匹配标题正则，命中即归入该标准商品；例如：

| 标题示例 | 匹配结果 |
| --- | --- |
| `GPT PLUS 一个月 成品号` | `chatgpt-plus` |
| `【官方充值】 ChatGPT GO CDK` | `chatgpt-go` |
| `GPT PRO 100美金纯手工代充` | `chatgpt-pro` |
| `Claude Pro 代充 月卡` | `claude-pro` |
| `Claude API Key 额度` | `claude-api-key` |
| `Netflix 会员 成品号` | `netflix` |
| `Office 365 家庭版` | `microsoft-365` |
| `Windows 11 激活码` | `windows-11-key` |
| `百度网盘 SVIP 代充` | `baidu-netdisk-svip` |
| `神秘服务 月卡` | 未匹配 → 生成自定义商品 |

匹配不到的高阶 / 长尾商品（如 `GPT 5x pro`、`Grok Ultra CDK`、`接码服务`）会生成**自定义商品**：名称 = 清洗后的标题，`id` 以 `x-` 开头，按标题去重（同一轮采集内以及跨店铺同名商品会复用同一个 id）。

### 把自定义商品合并为标准商品

1. 在 `src/data/products.json` 里新建标准商品（或复用已有 id）；
2. 把对应报价的 `productId` 改成标准商品 id（`data/feeds/*.json` 与 `src/data/offers.json` 都可以改）；
3. 或者在 `scripts/collect/taxonomy.ts` 的 `PRODUCT_RULES` 里加一条规则，下次采集自动归类（记得补测试）。

## 幂等与重复采集

- 报价 id 由 `shopId + productId + title` 的哈希决定，重复采集同一商品 → 导入时按 id **更新**，不会重复累加；
- 自定义商品按名称去重；若已有自定义商品的品类与本次推断不一致，feed 会带上该商品条目，导入时更新品类；
- 导入脚本对每条 feed 自增 `dataset-meta.version` 并刷新 `generatedAt`。

## 新增来源

1. 确认该店铺是独角数卡新版前台（页面请求 `/api/v1/public/products` 返回 `{ status_code, data: [...] }`）；
2. 在 `config/collector-sources.json` 里追加一项（`enabled: true`）；
3. `npm run collect:dujiao -- --source <id> --dry-run` 先看统计与映射结果（可加 `--out` 写到别处检查 feed）；
4. 正式采集并导入。

## 新增平台适配器

参考 `scripts/collect/dujiao.ts`：

- 导出一个 `collectXxx(source, ctx, options)`，返回 `{ feed: { shop, products, offers }, stats }`；
- 复用 `taxonomy.ts` 的 `cleanTitle` / `inferCategory` / `inferDelivery` / `matchStandardProduct`；
- 报价 id 必须稳定（`offer-<shopId>-<hash>`）；
- 在 `run-collectors.ts` 里按 `source.platform` 分发。

## 合规与频率

- 只访问**公开**商品接口 / 公开页面，不绕过登录、验证码或付费墙；
- 采集前确认目标站点条款、`robots.txt` 或取得站长许可；
- 每次运行每店只请求一次，不并发轰炸；需要定时采集时请设置合理的间隔（例如每天 1–2 次）并遵守站点限制；
- 采集数据仅作信息聚合展示，保留原站标题与链接，不冒充官方，不提供交易或担保。

## 已知限制

- 仅适配独角数卡新版前台；链动小铺、Kami、自建站等需要单独适配器；
- 标准商品匹配基于标题正则，存在误判可能（例如标题同时含多个品牌词时取第一条规则）；高置信度规则优先，无法判断时生成自定义商品而非强行归类；
- 库存数量在商家隐藏时只能展示状态（有货 / 库存紧张 / 缺货），无法展示具体数字；
- 采集是快照，不保存历史（价格历史在路线图中）。
