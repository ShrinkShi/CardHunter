# HTTP API

CardHunter 提供三个只读 JSON 接口，均由 Next.js Route Handlers 实现（`src/app/api/*/route.ts`）。所有接口只读取仓库内数据集，不写任何数据，也不需要鉴权。

> **部署差异**：这些接口只在 **Node 部署**（`npm run build && npm run start` / 自建服务器）可用。
> **GitHub Pages 静态导出**（`npm run build:pages`）不包含 `/api/*`——前端搜索改为在浏览器端完成（加载 `/search-dataset.json` 后用同一套检索引擎在本地检索），接口文档仅适用于自建 Node 部署。

## GET /api/search

搜索商品与卡网。

### 查询参数

| 参数 | 类型 | 默认 | 说明 |
| --- | --- | --- | --- |
| `q` | string | `""` | 搜索词，最长 120 字符；为空时进入浏览模式（返回全部商品 / 卡网） |
| `type` | `all` \| `product` \| `shop` | `all` | 返回类型；`counts` 不受其影响 |
| `category` | string | — | 品类 ID（`src/data/categories.json`） |
| `shop` | string | — | 卡网 ID（`src/data/shops.json`） |
| `stock` | `in` | — | 仅看有货（`in_stock` + `low_stock`） |
| `delivery` | `auto` \| `recharge` \| `account` \| `cdkey` \| `invite` \| `manual` | — | 交付方式 |
| `priceMin` | number | — | 最低价（元），`0–999999`，最多两位小数 |
| `priceMax` | number | — | 最高价（元）；`priceMin > priceMax` 时自动交换 |
| `sort` | `relevance` \| `price_asc` \| `price_desc` \| `offers` \| `updated` | `relevance` | 排序方式 |
| `page` | integer ≥ 1 | `1` | 商品页码 |
| `shopPage` | integer ≥ 1 | `1` | 卡网页码 |
| `pageSize` | integer 1–50 | `12` | 商品每页数量（仅 API 可用） |
| `shopPageSize` | integer 1–24 | `6` | 卡网每页数量（仅 API 可用） |

非法值会被忽略并回退到默认值（例如未知的 `sort`、`delivery`、非数字价格）。

### 响应结构

```jsonc
{
  "query": "ChatGPT Plus",
  "normalizedQuery": "chatgpt plus",
  "tokens": ["chatgpt", "plus"],
  "expandedTerms": [{ "term": "chatgpt", "weight": 1 }, { "term": "gpt", "weight": 0.75 }],
  "type": "all",
  "sort": "relevance",
  "products": [
    {
      "product": { "id": "chatgpt-plus", "name": "ChatGPT Plus", "category": "ai-subscription", "aliases": [], "description": "", "tags": [] },
      "category": { "id": "ai-subscription", "name": "AI 订阅会员", "shortName": "AI 订阅", "keywords": [] },
      "score": 29.95,
      "minPrice": 172.9,
      "maxPrice": 172.9,
      "priceBasis": "in_stock",        // in_stock | any | none
      "offerCount": 2,
      "shopCount": 2,
      "inStockCount": 1,
      "offers": [
        {
          "offer": { "id": "offer-0001", "title": "…", "price": 172.9, "stock": 152, "stockStatus": "in_stock", "delivery": "cdkey", "url": "…", "updatedAt": "…" },
          "shop": { "id": "xinghe-faka", "name": "星河发卡", "domain": "xinghe-faka.example", "platform": "dujiaoka", "status": "active" },
          "product": { "id": "chatgpt-plus", "name": "ChatGPT Plus" },
          "score": 29.83
        }
      ],
      "updatedAt": "2026-12-28T07:45:25+08:00",
      "matchedShopIds": ["xinghe-faka", "moyu-digital"]
    }
  ],
  "shops": [
    {
      "shop": { "id": "xinghe-faka", "name": "星河发卡", "domain": "xinghe-faka.example", "platform": "dujiaoka", "status": "active", "categories": ["…"], "riskNotes": ["…"] },
      "score": 27.92,
      "offerCount": 27,
      "inStockCount": 21,
      "matchedOfferCount": 1,
      "productCount": 15,
      "minPrice": 12.9,
      "categories": [{ "id": "ai-subscription", "name": "AI 订阅会员", "shortName": "AI 订阅" }],
      "matchedProductIds": ["chatgpt-plus"],
      "topOffers": [ /* 最多 2 条 OfferHit，结构同 products[].offers[] */ ]
    }
  ],
  "totalProducts": 1,
  "totalShops": 2,
  "counts": { "products": 1, "shops": 2 },
  "productPage": 1,
  "shopPage": 1,
  "pageSize": 12,
  "shopPageSize": 6,
  "facets": {
    "categories": [{ "id": "ai-subscription", "label": "AI 订阅会员", "count": 2 }],
    "shops": [{ "id": "moyu-digital", "label": "墨鱼数字", "count": 1 }],
    "deliveries": [{ "id": "recharge", "label": "代充", "count": 1 }],
    "stock": { "inStock": 1, "lowStock": 0, "outOfStock": 1, "unknown": 0 },
    "price": { "min": 101.8, "max": 172.9 }
  },
  "tookMs": 0.83,
  "isDemo": true,
  "suggestions": [],
  "appliedFilters": { "category": undefined }
}
```

字段说明：

- `products[].minPrice`：匹配报价中的最低价；**优先取有货最低价**，`priceBasis` 为 `in_stock` / `any` / `none`；
- `products[].offers`：按「有货优先、价格从低到高」排序的最多 3 条报价；
- `products[].score`：商品聚合得分 = 最高报价得分 + `min(0.6, 0.06 × (报价数 - 1))`；
- `shops[].matchedOfferCount`：与当前查询 + 筛选条件匹配的报价数；`shops[].topOffers` 为其中得分最高的最多 2 条；
- `counts`：不受 `type` 影响的查询级计数（用于页签数字）；`totalProducts` / `totalShops` 在 `type` 排除某类时为 0；
- `facets`：基于**查询级结果**（不受筛选影响）的分面统计；`price` 为查询级价格范围；
- `suggestions`：查询为空时返回全部热门词；无结果时返回前 6 个热门词；其余情况为空数组；
- `tookMs`：本次检索在服务端的耗时（毫秒）。

响应头：`Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300`。

## GET /api/suggest

搜索框自动补全。

| 参数 | 说明 |
| --- | --- |
| `q` | 已输入的前缀 / 子串，最长 120 字符；为空时返回热门词 |

```json
{
  "query": "chat",
  "suggestions": ["ChatGPT Plus", "ChatGPT Go", "ChatGPT Pro", "ChatGPT Team 席位"]
}
```

返回商品名、别名、热门词、店铺名、品类名中与 `q` 匹配的前 8 项（精确 > 前缀 > 包含 > token 前缀）。

响应头：`Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=600`。

## GET /api/overview

数据集概览与品类统计。

```jsonc
{
  "name": "CardHunter",
  "version": 1,
  "generatedAt": "2026-12-29T12:00:00+08:00",
  "demo": false,
  "note": "数据集包含真实导入的卡网信息与/或演示数据；演示记录仍带 isDemo 标记。…",
  "stats": {
    "shopCount": 35,
    "activeShopCount": 33,
    "productCount": 340,
    "offerCount": 1043,
    "inStockOfferCount": 637,
    "categoryCount": 11,
    "lastUpdatedAt": "2026-12-29T12:55:08.055Z",
    "isDemo": true,
    "categories": [
      {
        "category": { "id": "ai-subscription", "name": "AI 订阅会员", "shortName": "AI 订阅", "keywords": [] },
        "productCount": 94,
        "offerCount": 348,
        "inStockOfferCount": 298,
        "minPrice": 0.05,
        "shopCount": 28
      }
    ]
  },
  "hotKeywords": ["ChatGPT Plus", "Claude Pro"]
}
```

## 示例

```bash
# 搜索有货的 ChatGPT 相关商品，按价格从低到高
curl "http://localhost:3000/api/search?q=chatgpt&stock=in&sort=price_asc"

# 只看 AI 订阅品类，价格 50–150 元
curl "http://localhost:3000/api/search?category=ai-subscription&priceMin=50&priceMax=150"

# 指定卡网 + 交付方式
curl "http://localhost:3000/api/search?shop=xinghe-faka&delivery=cdkey"

# 搜索词自动补全
curl "http://localhost:3000/api/suggest?q=%E7%99%BE"

# 数据集概览
curl "http://localhost:3000/api/overview"
```
