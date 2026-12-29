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

| 平台 | 接口 | 适配器 | 说明 |
| --- | --- | --- | --- |
| `dujiaoka`（独角数卡新版前台） | `GET {baseUrl}/api/v1/public/products` | `scripts/collect/dujiao.ts` | 返回店铺全部在售商品（标题、价格、SKU、库存、分类、交付类型） |
| `public-products`（公开商品接口自建站） | `GET {baseUrl}/api/products` | `scripts/collect/public-products.ts` | 数组或 `{ products: [...] }` / `{ data: { products: [...] } }`；支持 `catalog_type=spec_group`（规格组拆成多条报价）、`supply_paused`、`is_hidden`、`require_login`、`warranty_info`、`tags` |
| `kami`（Kami 风格卡密发卡站） | `GET {baseUrl}/user/api/index/commodity?limit=100&page=N` | `scripts/collect/kami.ts` | `{ code: 200, data: [...] }`，每页 100 条、最多 5 页；字段 `name / user_price|price / stock（数字或"充足"）/ hide / status / delivery_way(0=自动) / inventory_hidden / category.name`；详情页 `{baseUrl}/item/{id}` |

> **User-Agent**：采集器统一使用 `Mozilla/5.0 (compatible; CardHunterBot/0.2; +https://github.com/ShrinkShi/CardHunter)`。部分站点（如 catcard.uk 的 Cloudflare WAF）会拦截只含 `CardHunterBot/0.2` 或带 URL 的 UA；该 UA 仍明确标识了机器人身份与项目地址。

已登记并采集的店铺（`config/collector-sources.json`）：

| id | 名称 | 地址 | 说明 |
| --- | --- | --- | --- |
| `ac-card` | AC 卡网 | https://ac-card.org | 9 条报价，AI 订阅为主 |
| `mfttai` | MFTT 小铺 | https://shop.mfttai.com | 41 条报价，CDK / 卡密为主，库存数量对部分商品隐藏 |
| `kapay` | Kapay 专业 AI 订阅 | https://kapay.shop | 8 条报价，人工交付代充为主 |
| `xiaojiu` | 小久卡网 | https://98-xj.com | 24 条报价，Grok / Gemini / ChatGPT / Claude / Codex 卡冲与成品号 |
| `burstpro` | BurstPro AI | https://burstpro-ai.online | 45 条报价，繁体标题，多档位 SKU（PLUS / PRO 5X / 20X / 50X） |
| `ccdawang` | CCDAWANG 卡网 | https://ccdawang.win | 8 条报价，GPT Plus 半价号 / 成品 / CDK |
| `morimm` | Morimm 卡网 | https://morimm.com | 27 条报价，ChatGPT / Gemini / Codex / Telegram 等 |
| `aitonse` | Aitonse 小铺 | https://shop.aitonse.com | 20 条报价，Plus 卡密 / 成品号 / Team 为主 |
| `catcard` | 猫咔 CatCard | https://catcard.uk | 39 条报价，平台 `public-products`；含规格组（中转站额度、Gemini 各档位）、暂停供应 / 隐藏商品 |
| `kelie` | 8877 自营账号 | https://123456787kelie.top | 50 条报价，平台 `kami`；ChatGPT / Gemini / Cursor / Gmail 等成品号与卡密 |
| `tlao` | T佬谷歌邮箱店 | https://ai666.dnxb.cc | 12 条报价，平台 `kami`；Gmail 老号 / 资格号 / GCP 号 |
| `aisou` | Aisou 智充 | https://aisou.pro | 43 条报价，平台 `kami`；AI 订阅卡密为主 |
| `gptcz` | GPTCZ 卡网 | https://fk.gptcz.cc | 5 条报价，平台 `kami`；ChatGPT 卡密 |
| `tehuio` | 特惠购 Tehuio | https://tehuio.com | 24 条报价，平台 `kami`；ChatGPT / Claude / Gemini / Grok 充值 |
| `wiki123` | Wiki123 卡网 | https://wiki123.top | 2 条报价，平台 `kami` |
| `yuebing` | 月饼科技社 | https://fk.ybkjs.top | 60 条报价，平台 `kami`；AI 会员拼车 / 成品号 |
| `nikoers` | NikoCard | https://nikoers.com | 6 条报价，平台 `kami` |
| `shopcardai` | ShopCard AI | https://shopcardai.click | 21 条报价，平台 `kami` |
| `shihuiai` | 实惠AI批发网 | https://shihuiai.cn | 19 条报价，平台 `kami`；AI 账号批发（含号池站商品，已按非标准商品处理） |
| `talkai` | ai-buy | https://talkai.cyou | 18 条报价，平台 `kami` |
| `web3chirou` | 蔚莱云 Ai | https://web3chirou.com | 340 条报价（分页 4 页），平台 `kami`；跨境账号 / AI 代充 |
| `yhmo` | yh-mo 店铺 | https://yh-mo.xyz | 5 条报价，平台 `kami` |
| `zhanghao66` | 账号66 批发店 | https://zhanghao66.com | 52 条报价，平台 `kami`；AI 账号批发 |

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

### 多 SKU 与档位匹配（`scripts/collect/resolve-product.ts`）

一个商品可能有多个 SKU 规格（例如 BurstPro 的 `ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X` 商品有 4 个档位 SKU）。匹配规则（证据优先级：规格 > 标题）：

1. **规格能唯一确定标准商品 → 直接采用**（如 `正价PLUS` → `chatgpt-plus`；`菲区` 这类非档位规格可回退标题）；
2. **规格暗示其它档位时不回退标题**：规格含 `PRO / MAX / ULTRA / TEAM / BUSINESS / ENTERPRISE / 5X / 20X / 50X / 新帐号` 等档位词但未命中标准商品时，不再用商品标题回退匹配 —— 否则 `PRO 5X` 的 SKU 会被误归到 `chatgpt-plus`，把「有货最低价」拉低到错误的价格；
3. **多倍档位（5X / 20X / 50X…）优先匹配专属标准商品**：如 `ChatGPT Pro 20X`、`Gemini Ultra 5x`、`Gemini Ultra 20x`、`ChatGPT Pro 5X/50X`（规则在基础档位之前，名称含倍率）；没有专属标准商品时，不归入基础档位商品，而是生成自定义商品；标题含多倍档位、但规格明确提到基础档位词（如 `正价PLUS`）时，仍归入 `chatgpt-plus`；
4. **歧义标题只信规格**：商品标题同时命中多个标准商品时，只在规格能唯一确定时归类；
5. 其余情况生成自定义商品；档位型商品名用「标题 / 规格」（过长时压缩标题主体，保留规格后缀）。

### 档位标准商品（跨店聚合）

以下 12 个档位商品已加入 `src/data/products.json` 并配有匹配规则，采集时自动归入、跨店聚合：

| 标准商品 id | 名称 | 匹配示例 |
| --- | --- | --- |
| `grok-plus` | Grok Plus | Grok Plus CDK、美区 Grok plus 一年 |
| `grok-super` | Grok Super | Grok Super CDK（`Grok SuperGrok` 仍归 `grok-supergrok`） |
| `grok-ultra` | Grok Ultra | Grok Ultra CDK |
| `grok-premium` | Grok Premium | Grok Premium CDK |
| `chatgpt-pro-5x` | ChatGPT Pro 5X | GPT 5x pro、gpt 5x 非黑冲 cdk、正价PRO5X |
| `chatgpt-pro-20x` | ChatGPT Pro 20X | GPT 20x pro、ChatGPT Pro 20x 即買即用、正价PRO20X |
| `chatgpt-pro-50x` | ChatGPT Pro 50X | GPT 50x、正价PRO50X |
| `chatgpt-codex-credits` | ChatGPT Codex 额度 | ChatGPT Codex 额度点 CDK、Codex额度、Codex 点数充值（不含 `Codex 接码`、`codex-api` 号池） |
| `gemini-plus` | Gemini Plus | Gemini Plus 正价代充、gemini plus 月卡 |
| `gemini-ultra-5x` | Gemini Ultra 5x | Gemini Ultra 5x 20TB、gemini 5x ultra |
| `gemini-ultra-20x` | Gemini Ultra 20x | Gemini Ultra 20x 30TB、gemini 20x ultra |
| `claude-ultra` | Claude Ultra | Claude 一个月 Claude Ultra 充值 |

> **非标准商品排除**：标题含 `号池 / 号池站 / 加量包 / 额度包 / 流量包 / 一次性额度 / 镜像站 / ChatGPT Free 普号 / free plan / Codex 授权(RT·JSON) / 补差价 / 定金 / 补款 / 三合一 / 二合一 / 合集 / 组合套餐` 等词时，不归入任何标准商品（生成自定义商品）。`GitHub Copilot Max` 不会归入 `github-copilot-pro`（规则用 `copilot(?!\s*max)`）。例如「国内直连号池站 ChatGPT Plus 月会员」是第三方号池服务、「ChatGPT Plus 一次性额度加量包」是额度包，都不是官方 Plus 订阅，不能拉低 `chatgpt-plus` 的「有货最低价」。
>
> 这 12 个商品直接写在 `src/data/products.json`（不在演示数据生成器里）；`scripts/seed-demo-data.mjs` 只负责恢复纯演示数据，重新运行它会覆盖这些标准商品与已采集的数据，请先提交或备份。
>
> 其余无法高置信度归类的标题（如 `Grok Super CDK` 以外的长尾、`接码服务`、`PayPal` 等）仍会成为自定义商品，可用 `npm run merge:product` 合并。

示例：`Grok Plus/Super/Ultra`、`Gemini Ultra 5x/20x`、`ChatGPT Pro 5X/20X/50X`、`ChatGPT Codex 额度` 等会聚合到对应标准商品（例如「Grok Super」→ 1 个商品、3 家卡网报价）；`BusinessTeam Pro5x` 这类标题不会被误归到 `chatgpt-pro-5x`（规则对 `team`/`business` 前缀做了排除）。

### 标题标签处理（`cleanTitle`）

- 营销 / 履约类标签直接去掉：`【官方充值】`、`【卡冲】`、`【自动发货】`、`【现货】`、`【秒发】`…（由 `PROMO_TAG_RE` 判定）；
- 非营销标签（品牌 / 品类）去掉括号、**保留文字**：`【Claude】过 KYC 服务` → `Claude 过 KYC 服务`，`【中转站额度】` → `中转站额度`，`【Gemini Plus】正价代充一个月` → `Gemini Plus 正价代充一个月`；
- 去掉含联系 / 客服 / 开票 / 无订阅 / 邮箱等说明的括号、尾部联系从句、尾部【标签】、emoji，并压缩空白。

### 完整 feed 替换与清理

采集器生成的 feed 带 `"full": true`（表示这份 feed 是该店铺当前**全部**报价）。`import:feed` 遇到 `full: true` 时会：

- 先移除该店铺中不在本次 feed 里的旧报价（商品下架、或归类变化导致 id 变化）；
- 合并新报价（按 id / 店铺+商品+标题去重更新）；
- 清理不再被任何报价引用的自定义商品（`x-` 开头），标准商品保留。

手工 feed 不设 `full`（默认 `false`），只做增量合并，不会删除已有报价。

### 报价提示徽标（`src/lib/caveats.ts`）

低价报价常附带条件。采集/展示时会从**原站标题**识别并显示提示徽标：

| 徽标 | 触发关键词（示例） |
| --- | --- |
| 需资格/搭配 | 半价号、半价资格、资格号、必须有、需有、搭配、新帐号/新账号/新号 |
| 无质保 | 无质保、无售后、不提供…售后、不回复、不处理、不管 |
| 下单前看说明 | 请先阅读、慎拍、勿拍、勿下单、请勿 |

徽标出现在搜索结果报价行（`OfferLine`）和商品页报价行，提醒用户点进原站核对条件。

### 价格历史快照（`data/history/<shopId>.json`）

每次 `import:feed` 写入数据后，会把该店铺**导入后的全部报价**记录为一个快照：

```json
{
  "shopId": "ac-card",
  "shopName": "AC 卡网",
  "snapshots": [
    {
      "at": "2026-12-29T10:26:00.000Z",
      "offers": [{ "productId": "chatgpt-plus", "title": "GPT PLUS 一个月 成品号", "price": 90, "stockStatus": "in_stock", "delivery": "account" }]
    }
  ]
}
```

- 与上一次快照完全一致（productId / title / price / stockStatus）时只刷新 `at`，不追加；
- 每个店铺最多保留 90 个快照；
- 商品页的「价格走势」按**北京时间自然日**聚合：同一天同一店铺取最后一次快照，跨店铺取当天有货最低价；缺货快照不参与最低价；
- 快照 ≥2 个采集日时显示折线图与历史最低 / 历史最高 / 较首次变化；只有 1 个采集日时显示当前记录并提示下次采集后出走势。

### 把自定义商品合并为标准商品

**方式一：合并工具（推荐）**

```bash
npm run merge:product -- --list                                    # 查看自定义商品（x- 开头）与报价数
npm run merge:product -- --from x-gpt-5x-pro --to chatgpt-pro      # 合并（--dry-run 只预览）
npm run data:validate && npm test
```

工具会：

1. 把 `--from` 商品的全部报价 `productId` 改为 `--to`；
2. 从 `src/data/products.json` 移除 `--from`；
3. 把映射写入 `config/product-overrides.json`（`byCustomId` + `byTitle`）。采集器在 `resolveProductForOffer` 里**最先**检查该映射，因此下次采集时同一标题 / 同一自定义商品 id 会直接归入标准商品，不会再次生成自定义条目。

`config/product-overrides.json` 也可以手工编辑：

```json
{
  "byTitle": { "gpt 5x pro": "chatgpt-pro" },
  "byCustomId": { "x-gpt-5x-pro": "chatgpt-pro" }
}
```

> `byTitle` 以清洗后的商品标题（小写）为键；`byCustomId` 以自定义商品 id 为键。目标商品必须已存在于 `products.json`（如需要新的标准商品，先手工添加）。

**方式二：改规则**

在 `scripts/collect/taxonomy.ts` 的 `PRODUCT_RULES` 里加一条规则，下次采集自动归类（记得补 `tests/collector.test.ts` 的用例）。

**方式三：手工编辑 JSON**

把对应报价的 `productId` 改成标准商品 id，并删除自定义商品条目。

## 幂等与重复采集

- 报价 id 由 `shopId + productId + title` 的哈希决定，重复采集同一商品 → 导入时按 id **更新**，不会重复累加；
- 完整 feed（`full: true`）导入时先移除该店已下架 / 已改归类的旧报价，并清理无报价的自定义商品（见上）；
- 自定义商品按名称去重；若已有自定义商品的品类与本次推断不一致，feed 会带上该商品条目，导入时更新品类；
- 导入脚本对每条 feed 自增 `dataset-meta.version` 并刷新 `generatedAt`；同时追加价格历史快照。

## 新增来源

1. 确认该店铺是独角数卡新版前台（页面请求 `/api/v1/public/products` 返回 `{ status_code, data: [...] }`）；
2. 在 `config/collector-sources.json` 里追加一项（`enabled: true`）；
3. `npm run collect:dujiao -- --source <id> --dry-run` 先看统计与映射结果（可加 `--out` 写到别处检查 feed）；
4. 正式采集并导入。

### public-products 字段映射（`scripts/collect/public-products.ts`）

| CardHunter | 来源字段 | 说明 |
| --- | --- | --- |
| 商品名 | `name` / `display_name` / `displayName` / `productName` / `title` | 取第一个非空值 |
| 价格 | `price` / `price_cny` / `priceCny` / `amount` | 规格组取 `spec.price`，缺省回退商品价格 |
| 库存 | `stock` / `stock_count` / `stockCount`（规格取 `spec.stock`） | 非数字 / 缺失 → `null` |
| 暂停 / 隐藏 / 下架 | `supply_paused`（含规格）、`is_hidden`、`hidden`、`isVisible === false`、`status === 0` | 标记为 `out_of_stock`，数量置 `null`，标签加「暂停供应」 |
| 需登录 | `require_login` | 标签加「需登录」 |
| 规格组 | `catalog_type === "spec_group"` 的 `spec_group.specs[]` | 每个规格一条报价；标题 `组名 / 规格名`；详情页 `products/{spec.product_id}/` |
| 标签 | `tags[].text`、`warranty_info` | 合并进报价标签（最多 6 个） |
| 链接 | `products/{id}/` | 规格组用规格的 `product_id` |

### kami 字段映射（`scripts/collect/kami.ts`）

| CardHunter | 来源字段 | 说明 |
| --- | --- | --- |
| 商品名 | `name` | 经 `cleanTitle` 清洗（营销标签如【卡充】会去掉） |
| 价格 | `user_price` → `price` | 非数字 / ≤0 跳过 |
| 库存 | `stock` + `inventory_hidden` | 数字 → 数量；`"充足"` 等文字或 `inventory_hidden=1` → `null`（数量未知，状态按上架情况）；`stock=0` → 缺货 |
| 上下架 / 隐藏 | `status`（1=上架）、`hide`（非 0=隐藏） | 隐藏或下架 → `out_of_stock`、`stock=null`，隐藏商品加标签「隐藏商品」 |
| 交付方式 | `delivery_way`（0=自动）+ 标题关键词 | 标题含"成品号/卡密/代充/邀请"时按关键词判定，否则按 `delivery_way` |
| 分类名 | `category.name` | 写入标签（不参与品类推断） |
| 链接 | `{baseUrl}/item/{id}` | |
| 报价 id | `offer-<shopId>-<hash8(productId|title)>` | 稳定、幂等 |

> 分页：每页 100 条，`data.length < 100` 或达到 5 页停止。

## 新增平台适配器

参考 `scripts/collect/dujiao.ts`、`public-products.ts` 或 `kami.ts`：

- 导出一个 `collectXxx(source, ctx, options)`，返回 `{ feed: { shop, products, offers, full: true }, stats }`；
- 复用 `taxonomy.ts` 的 `cleanTitle` / `inferCategory` / `inferDelivery` 与 `resolve-product.ts` 的 `createResolveState` / `resolveProductForOffer`；
- 报价 id 必须稳定（`offer-<shopId>-<hash8(productId|title)>`）；
- 在 `run-collectors.ts` 的 `SUPPORTED_PLATFORMS` 里登记 `source.platform` 并分发；
- 店铺 `platform` 字段必须是 `src/lib/types.ts` 中 `ShopPlatform` 的合法值（`dujiaoka` / `ldxp` / `kami` / `self-hosted` / `public-api` / `other`）。

## 扩源后的质量检查

```bash
npm run audit:prices             # 列出每个标准商品最便宜的有货报价（默认 3 条）
npm run audit:prices -- --strict # 出现"疑似误归类"报价时以非零状态退出
```

- `[疑似]`：标题含 号池 / 加量包 / 额度包 / 流量包 / 一次性 / 试用 / 免费 / 补差价 / 定金 / 三合一 / 合集 等 —— 很可能不是该标准商品本身，需要补排除词或修正规则；
- `[条件]`：半价 / 资格 / 无质保 / 无售后 / 拼车 / 共享 / 新号 / 接码 / 旧版 —— 低价但附带条件（展示时会带提示徽标）；
- 审计脚本读取 `src/data` 当前数据集；每次扩源或改规则后跑一遍，再配合 `npm run data:validate && npm test`。

> 注：`cleanTitle` 会保留含"补差价 / 定金 / 补款"的括号说明（即使括号里有"客服"），避免丢失"需补差价"这类价格条件；对应的报价行会显示「需补差价」徽标。

## 提交新卡网 / 数据纠错

仓库提供 GitHub Issue 表单（`.github/ISSUE_TEMPLATE/`）：

- **提交卡网**（`shop-submission.yml`）：店铺名称、地址、系统类型、品类、备注与合规确认；
- **问题反馈 / 数据纠错**（`feedback.yml`）：数据纠错、归类有误、链接失效、搜索问题、功能建议。

页脚与指南页（`/guide`）都有入口。审核通过后把来源登记到 `config/collector-sources.json` 并采集，或在 `config/product-overrides.json` / 规则中修正归类。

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
