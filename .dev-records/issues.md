# 问题排查记录

## 2026-12-29 - GitHub API 限流

### 现象
`curl https://api.github.com/repos/...` 返回 `API rate limit exceeded`。

### 初步判断
共享出口 IP 触发了未认证请求的速率限制。

### 排查过程
- 改用 `git clone --depth 1` 克隆两个仓库，成功获取 README、目录结构与源码；
- 通过 `gh auth status` 确认本机已登录 ShrinkShi，后续推送使用 git + gh 凭据。

### 根因
未认证 GitHub API 请求限流。

### 解决方案
使用 git 克隆代替 API 查询。

### 验证方式
`git clone` 成功，`ls` 看到完整目录。

## 2026-12-29 - Windows 上 `npx tsx` 报错

### 现象
`npx tsx -e "..."` 输出 `'D:\Program' is not recognized as an internal or external command`。

### 初步判断
Node 安装在 `D:\Program Files\nodejs`（路径含空格），npx 生成的命令调用未正确加引号。

### 排查过程
- `node -p process.execPath` 确认路径含空格；
- `node node_modules/tsx/dist/cli.mjs --version` 正常；
- `npm test`（通过 npm 脚本调用 tsx）正常。

### 根因
npx 在 Windows MSYS 环境下对含空格的 Node 路径处理不当；npm 脚本的 `.cmd` shim 不受影响。

### 解决方案
命令行调试改用 `node node_modules/tsx/dist/cli.mjs`；项目脚本保持 `tsx`（由 npm 调用）。

### 验证方式
`npm test`、`npm run data:validate` 均正常执行。

## 2026-12-29 - 检索出现跨品类误召回与品牌查询排序不佳

### 现象
- `ChatGPT Plus` 返回 44 个商品；
- `奈飞` 返回 Spotify、YouTube 等影音商品；
- `gpt 会员` 第 6 名出现 Claude Pro。

### 初步判断
品类关键词里写了品牌名（streaming 的 keywords 含 Netflix、Spotify…），且同义词组把 `plus / pro` 与「会员」混在一起。

### 排查过程
- 打印 `search()` 结果的 score 与命中 token；
- 定位到 offer 文档包含 `category.keywords`（权重 1.2）与 `shop.tags`（0.8），其中品牌名让所有同品类商品都命中查询；
- `member` 同义词组包含 plus/pro/premium/svip，导致查询 `plus` 扩展到 `pro`。

### 根因
品类级关键词与同义词组粒度过粗。

### 解决方案
- 品类关键词只保留品类通用词（影音 / 网盘 / 软件…），品牌词交给商品名与别名；
- 移除 offer 文档中的 `shop.tags` 字段（店铺索引仍保留）；
- 收紧同义词组（member 只保留 会员/订阅/vip；拆分 api/key/credit、cdkey/giftcard 等）；
- 引入锚点 + 覆盖率 0.6 门槛（见 decisions.md）。

### 验证方式
`tests/search.test.ts` 中「防误召回」「别名扩展」等用例；手动查询结果：`ChatGPT Plus` 仅 1 个商品、`奈飞` 仅 Netflix、`claude pro` 仅 Claude Pro。

## 2026-12-29 - 中文意图短语导致「ChatGPT 哪家便宜」零结果

### 现象
`search({ q: "ChatGPT 哪家便宜" })` 返回 0 个商品。

### 初步判断
「哪家便宜」切出的 bigram 包含「家便」，不在意图词表里，被当成必选 token，覆盖率不足。

### 排查过程
- 打印 tokens：`chatgpt | 哪家 | 家便 | 便宜`；
- 确认「家便」不属于 intentTerms 的任何 token。

### 根因
意图词按 token 匹配无法覆盖跨词 bigram。

### 解决方案
- 新增 `tokenizeWithSpans`，按位置在归一化查询里查找意图短语区间；
- 与意图区间重叠的 token 标记为 optional；
- 覆盖率只统计必选 token。

### 验证方式
`tests/search.test.ts` 的「意图词」用例与手动验证 `ChatGPT 哪家便宜` → ChatGPT 商品、`Claude Pro 靠谱吗` → Claude Pro。

## 2026-12-29 - 搜索页输入关键词不刷新结果

### 现象
`npm run smoke:ui` 失败：在搜索页把关键词改成「百度网盘」后，URL 仍为 `q=奈飞`，结果未变化。

### 初步判断
`SearchExperience` 传给 `SearchInput` 的 `onChange` 只调用了 `setQueryInput`，没有更新 `state.q`；只有提交（回车 / 点击）才调用 `submitQuery`。

### 排查过程
- 阅读 `SearchExperience.tsx` 中 `SearchInput` 的 props；
- 确认 `state` 未变化 → effect 不触发 → 不请求 `/api/search`。

### 根因
输入框本地状态与搜索状态未同步。

### 解决方案
`onChange` 中同时 `update({ q: value.trim() })`，由已有的 160ms 防抖 effect 触发请求与 URL 同步。

### 验证方式
重新构建后 `npm run smoke:ui` 20/20 通过，URL 变为 `q=百度网盘`，商品结果更新为百度网盘 SVIP。

## 2026-12-29 - 冒烟断言误报：结果区仍含 "Netflix 会员"

### 现象
修复输入即搜后，断言「结果不再含 Netflix 会员」仍失败。

### 初步判断
`main` 的 innerText 包含搜索框下方的热门词 chips（其中有 "Netflix 会员"）。

### 排查过程
- 定位到 `hotKeywords` 包含 "Netflix 会员"，它渲染在搜索区而非结果区。

### 根因
测试断言范围过大。

### 解决方案
断言改为读取 `section[aria-labelledby='products-heading']` 的文本。

### 验证方式
`npm run smoke:ui` 20/20 通过。
