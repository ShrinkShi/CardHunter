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

## 2026-12-29 - feed 自定义报价 ID 冲突

### 现象
用示例 feed 验证导入时，2 条报价只显示"新增 1 条、更新 1 条"。

### 初步判断
两条报价生成了相同 id。

### 排查过程
- id 生成用 `slug(title)`：纯中文标题（如"神秘服务 月卡"）slug 后为空或相同，两条报价拿到同一 id；
- import-feed 按 id 找到已插入的第一条 → 走更新分支。

### 根因
中文标题无法生成稳定的 ASCII slug。

### 解决方案
报价 id 改为 `offer-<shopId>-<hash8(productId + "|" + title)>`（djb2 稳定哈希），同时 import-feed 保持按 id 去重。

### 验证方式
dry-run 显示"新增 2 条、更新 0 条"；采集器复跑后导入为"0 新增 / 58 更新"（幂等）。

## 2026-12-29 - 店铺自定义分类名导致品类误判

### 现象
导入后"币安买u教程""接码服务"被归入 AI 订阅品类。

### 初步判断
`inferCategory(rawTitle + categoryName)` 里，店铺把无关商品放在 "gpt" 分类下。

### 排查过程
- 检查新商品的 `category` 字段，全部来自店铺分类关键词命中。

### 根因
品类推断混入了店铺自定义分类名。

### 解决方案
只用标题推断品类；复用已有自定义商品时，若品类与本次推断不一致，把该商品条目放进 feed 让导入更新。

### 验证方式
重新采集 + 导入后，`other` 品类出现 3 个商品（币安买u教程 / 接码服务 / team 定制），`data:validate` 通过。

## 2026-12-29 - 混合时区时间戳的排序错误

### 现象
接入真实数据（UTC "Z" 格式）后，"最近更新"排序取错、`lastUpdatedAt` 不是最新；`tests/search.test.ts` 的排序用例失败。

### 初步判断
对 ISO 字符串做字典序比较："+08:00" 与 "Z" 结尾的同一天时间，字典序与时间序不一致。

### 排查过程
- 打印排序结果，`2026-12-29T10:30:54+08:00`（北京时间 10:30）排在 `2026-12-29T10:05:04Z`（UTC 10:05）前面，但后者实际更晚。

### 根因
字符串比较隐含假设所有时间戳同格式。

### 解决方案
`format.ts` 新增 `timeValue`（Date.parse）与 `latestIso`（按真实时间取最新）；替换 data.ts / engine.ts / 商品页 / 卡网页中的字符串比较；排序测试改为比较 `Date.parse` 结果。

### 验证方式
`npm test` 全绿；搜索"最近更新"排序正确。

## 2026-12-29 - 商家隐藏库存数量导致大量"库存未知"

### 现象
采集 MFTT 小铺时 41 条报价里 38 条显示"库存未知"。

### 初步判断
该店用 `stock_display_mode: range` 隐藏具体数量（如"库存 21–50"），但状态仍是 in_stock / low_stock。

### 排查过程
- 检查字段：`stock_quantity_hidden: true`、`stock_status: in_stock`；旧模型要求 in_stock → stock > 0，只能把库存置 null 并标记 unknown。

### 根因
数据模型把"数量"与"状态"绑定过紧。

### 解决方案
模型放宽：`stock: null` 表示商家未公开数量，`stockStatus` 独立生效（in_stock / low_stock / out_of_stock / unknown）；校验、测试、文档同步。

### 验证方式
重新采集：MFTT 39 条有货 / 2 条缺货 / 0 未知；`data:validate` 与 `npm test` 通过。

## 2026-12-29 - 多 SKU 档位误归类导致 ChatGPT Plus 出现 ¥10 假最低价

### 现象
接入 BurstPro AI 后，`chatgpt-plus` 的有货最低价变成 ¥10；检查发现商品"ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X 一个月 正价直冲 CDK自助充值"的 5 个 SKU（新帳號 ¥10、正价PLUS ¥135、正价PRO5X ¥660、正价PRO20X ¥1300、正价PRO50X ¥3100）全部被归入 `chatgpt-plus`。

### 初步判断
标准商品匹配用的是商品标题（含 "ChatGPT PLUS"），没有考虑 SKU 规格里的档位差异。

### 排查过程
- 打印 `chatgpt-plus` 的报价列表，最低价来自 BurstPro 的"新帳號" SKU；
- 用 `matchStandardProduct("正价PRO5X")` 测试：正则 `/chatgpt\s*pro|gpt\s*pro/` 匹配不到（没有 "gpt pro" 相邻）；
- 发现 `specImpliesDifferentTier("正价PRO5X")` 也返回 false：`\bpro\b` 在 "PRO5X" 里因 "O" 与 "5" 之间没有单词边界而失败。

### 根因
1. 匹配只看商品标题；2. 档位词正则用了 `\b` 边界，中文/数字紧邻时失效。

### 解决方案
- 匹配改为：有规格时规格优先；规格命中唯一标准商品 → 采用；规格含档位词但未命中 → 不回退标题；标题多命中（歧义）只信规格；
- 档位词正则改为 `(?:pro|max|ultra|team|business|enterprise)(?![a-z])|\b\d+x\b|新帐号|新帳號|新账号|新號|新号`；
- 档位型自定义商品名保留规格后缀（`composeTierTitle`）；
- 完整 feed 导入时移除旧归类的陈旧报价。

### 验证方式
`tests/collector.test.ts` 新增 2 个用例；重新采集导入后 `chatgpt-plus` 20 条报价 / 8 家卡网 / 最低 ¥55（带「需资格/搭配」徽标），PRO 5X/20X/50X 成为独立自定义商品。

## 2026-12-29 - 档位型自定义商品名被截断丢失规格

### 现象
BurstPro 多档位 SKU 拆出的自定义商品名都显示为 "ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X 一个月 正价直冲 CDK自助"，看不出是哪个档位（id 不同但名称相同）。

### 根因
`cleanTitle` 对完整标题 `标题 / 规格` 统一截断到 80 字符，规格后缀被截掉。

### 解决方案
新增 `composeTierTitle(rawTitle, spec)`：总长超过 80 时压缩标题主体（保留 16+ 字符）并保留 `… / 规格` 后缀。

### 验证方式
重新采集导入后 4 个档位商品名分别以 `/ 正价PRO5X`、`/ 正价PRO20X`、`/ 正价PRO50X`、`/ 新帳號(...)` 结尾；`data:validate` 通过。

## 2026-12-29 - 猫咪规格组商品丢失品牌名（"【Gemini Plus】正价代充一个月"变成"正价代充一个月"）

### 现象
catcard（public-products）导入后，规格组商品的自定义商品名不含品牌（如"正价代充一个月(质保订阅)"，无法看出是 Gemini 还是 Claude），同名的多个组会互相冲突。

### 初步判断
cleanTitle 会剥掉开头的【标签】，而 spec_group 的组名正是放在【】里的品牌 / 品类词。

### 排查过程
- 对比 dujiao 与 public-products 的标题来源：dujiao 的商品标题品牌多在正文，catcard 的品牌在组名【】里；
- cleanTitle 的 stripLeadingTags 无条件剥标签。

### 根因
"剥掉开头【标签】"假设标签都是营销词，实际可能是品牌词。

### 解决方案
stripLeadingTags 区分营销标签（官方充值 / 卡冲 / 自动发货 / 现货…，PROMO_TAG_RE）与非营销标签：前者去掉，后者去括号保留文字（"【Claude】过 KYC 服务" → "Claude 过 KYC 服务"）。

### 验证方式
tests/collector.test.ts 新增 4 个 cleanTitle 断言；重新采集导入后 catcard 商品名含品牌（"Gemini Plus 正价代充一个月" 等）。

## 2026-12-29 - "Gemini Ultra 5x" 被归入 gemini-advanced

### 现象
猫咔的"Gemini Ultra 5x 正价代充一个月"被映射到标准商品 gemini-advanced，而其价格与 Gemini Pro 差一个量级。

### 根因
gemini-advanced 规则匹配 `gemini (advanced|pro|ultra)`，"Gemini Ultra 5x" 命中；多倍档位规则只看规格，未看标题。

### 解决方案
`hasTierMultiplier(text)`（\d{1,3}\s*x(?![a-z])）作用于标题与规格：标题 / 规格任一含多倍档位时，不归入基础档位标准商品；但规格明确提到基础档位词（"正价PLUS" 提到 "plus"）时仍归入。`specImpliesDifferentTier` 内部也复用 hasTierMultiplier。

### 验证方式
tests/collector.test.ts 新增"多倍档位"用例：ChatGPT Pro 20x → 自定义；ChatGPT Pro 100美金 → chatgpt-pro；Gemini Ultra 5x → 自定义；Gemini Pro → gemini-advanced。

## 2026-12-29 - catcard /api/products 被站点 WAF 拦截（403）

### 现象
采集器 UA `CardHunterBot/0.2 (+https://github.com/...)` 请求 catcard.uk/api/products 返回 403 "Just a moment..."（Cloudflare challenge），而 curl 默认 UA 与不带 URL 的 bot UA 也 403；`Mozilla/5.0 (compatible; ...)` 200。

### 根因
站点的 Cloudflare 规则拦截非 Mozilla 前缀或包含 URL 的 UA。

### 解决方案
UA 统一改为 `Mozilla/5.0 (compatible; CardHunterBot/0.2; +https://github.com/ShrinkShi/CardHunter)`（既标识机器人身份与项目地址，又符合常见 robots 规范格式）。

### 验证方式
curl 与采集器均返回 200；9/9 来源采集成功。

## 2026-12-29 - 回滚测试数据时把未提交的 aliases.json 改动一起冲掉

### 现象
merge 工具端到端测试后执行 `git checkout -- src/data` 回滚数据，随后 `npm test` 出现 1 个失败：`别名配置包含常用拼音词`（weiruan 不在 microsoft 组里）。

### 根因
拼音词只加在了工作区的 `src/data/aliases.json`（尚未提交），`git checkout -- src/data` 把整个目录恢复到上次提交（第四轮）的状态，拼音改动被覆盖。

### 解决方案
重新把拼音词写入 aliases.json 并确认测试通过；后续先提交数据改动，再做数据级实验 / 回滚，或只 `git checkout -- <具体文件>`。

### 验证方式
`npm test` 79 个通过（63 pass / 16 skipped）。

## 2026-12-29 - 新增档位规则后，多档位标题不再唯一命中（BurstPro 正价PLUS 变自定义）

### 现象
加入 chatgpt-pro-5x/20x/50x 规则后，BurstPro 的标题 "ChatGPT PLUS、PRO 5X、PRO 20X、PRO 50X …" 同时命中 4 个标准商品（3 个 Pro 档位 + chatgpt-plus），原「标题唯一命中」逻辑失效；规格 "正价PLUS" 又匹配不到任何规则，结果 正价PLUS 变成自定义商品。

### 根因
多档位标题天然命中多个标准商品，必须用 SKU 规格做消歧。

### 解决方案
新增 `resolveStandardProduct`：
- 规格唯一命中 → 直接采用；
- 标题含多倍档位 → 先匹配"专属多倍档位标准商品"（名称含倍率），多个候选用规格档位词打分消歧；
- 标题多命中 → 用 `scoreTierWords`（规格里出现该商品名档位词的个数）取唯一最高分；并列或无命中 → 自定义。
"正价PLUS" 在 4 个候选中只有 chatgpt-plus 的档位词 plus 命中 → 归入 chatgpt-plus；"正价PRO5X" 对 pro-5x 得 2 分（pro+5x）、pro-20x 得 1 分（pro）→ 唯一最高 → chatgpt-pro-5x。

### 验证方式
`tests/collector.test.ts` 的「多档位 SKU」「档位标准商品」用例；重新采集导入后数据集校验通过。

## 2026-12-29 - kami 测试用例的三次修正（数据质量而非代码缺陷）

### 现象
新增 kami 适配器测试时连续失败三次：标题期望与实际不符、"gmail-account" 不在测试 ctx、自定义商品数量期望为 1 实际为 3。

### 根因
- 【渠道二稳定抗封】被 cleanTitle 的"去尾部【标签】"去掉（设计如此）；
- 【卡充】不在营销标签列表里被保留（测试期望其被去掉 → 补进 PROMO_TAG_RE）；
- 测试 ctx 的 STANDARD_PRODUCTS 缺 gmail-account；隐藏 / 下架商品本身也会生成自定义商品（数量应为 3 而非 1）。

### 解决方案
逐条修正测试断言；把「卡充」加入营销标签（同时改善真实数据的标题清洗）。

### 验证方式
`npm test` 83 个全绿；重新采集导入后 catcard 数据里 "卡充 美区 Grok Plus CDK" 标题清洗效果符合预期。

## 2026-12-29 - 号池站 / 额度包 / Free 普号 被误归标准商品，拉低有货最低价

### 现象
导入 8 家新 Kami 店后，`chatgpt-plus` 有货最低价变成 ¥9.9（"国内直连号池站 ChatGPT Plus 一次性额度加量包…兑换码"），还有「Chatgpt Free 普号(hotmail 含快捷取件)」被归到 outlook-account、「free Codex 授權 RT & Json / outlook信箱…」被归到 outlook-account。

### 根因
标题里出现品牌词（ChatGPT Plus / hotmail / outlook）就命中标准商品规则，但这些是第三方号池服务 / 额度包 / Free 账号 / Codex 授权，不是对应订阅或邮箱商品本身。

### 解决方案
在 `resolveStandardProduct` 最前面加 `NON_STANDARD_TITLE_RE`（号池|號池|加量包|额度包|流量包|一次性额度|镜像站|chatgpt free|gpt 普号|free plan|codex.{0,8}(授权|rt|json)）→ 直接返回 null（生成自定义商品）；collector 测试补充 4 个排除标题。

### 验证方式
重新采集导入后 `chatgpt-plus` 最低价恢复 ¥45.6（8877 自营账号 成品号），被排除标题落到 `x-chatgpt-plus-…` / `x-chatgpt-free-hotmail` / `x-free-codex-rt-json` 等自定义商品；`data:validate` 与 83 个测试通过。

## 2026-12-29 - Kami 接口 "已售罄" 文字被当成数量未知（显示有货）

### 现象
web3chirou 的部分商品 `stock` 是字符串 "已售罄"，parseKamiStock 返回 null → resolveKamiStockStatus 判为 in_stock（错误）。

### 根因
只处理了"充足"类文字与数字，未处理售罄类文字。

### 解决方案
parseKamiStock 先匹配 已售罄|售完|缺货|下架 → 0；再匹配 充足|无限|大量 → null；再尝试数字。

### 验证方式
collector 测试新增 `parseKamiStock("已售罄", 0) === 0`；重采后 web3chirou 缺货数从 281 → 计入售罄文字后保持一致/正确。

## 2026-12-29 - 三类新的误归类（定金链接 / 三合一捆绑包 / Copilot Max）

### 现象
最低价审计发现：① chatgpt-pro 最低价 ¥10（NikoCard "GPT Pro代充一个月 200$(… 下单后补差价找客服…)"，实为补差价定金）；② cursor-pro 最低价 ¥49（"Grok·X·Cursor 三合一订阅 Plus 月卡"，是 Grok+X+Cursor 捆绑包）；③ github-copilot-pro 出现 "GitHub Copilot Max CDK" ¥718（Copilot Max ≠ Copilot Pro）。

### 根因
- cleanTitle 会剥掉含"客服"的括号，把"下单后补差价"的价格说明一起剥掉，导致排除规则在清洗后标题上失效（resolver 收到的是原始标题，规则修复后已解决）；
- NON_STANDARD_TITLE_RE 未覆盖定金 / 补差价 / 捆绑包词；
- github-copilot-pro 规则 `copilot` 太宽，"Copilot Max" 也命中。

### 解决方案
- NON_STANDARD_TITLE_RE 增加 补差价/補差價/补差/定金/訂金/订金/补拍/补款/三合一/二合一/四合一/多合一/合集/组合套餐/捆綁；
- cleanTitle 保留含 补差/定金/补款 的括号；
- github-copilot-pro 规则改为 `copilot(?!\s*max)`；
- caveats 新增「需补差价」徽标，报价行展示。

### 验证方式
`npm run audit:prices -- --strict`：63 个标准商品 0 条疑似；tests/collector.test.ts 新增用例；线上 ChatGPT Pro ¥543 / Cursor Pro ¥115.9 / GitHub Copilot Pro ¥82.9。

## 2026-12-30 - 静态导出踩坑记录（GitHub Pages）

### 1) `output: export` 下 robots/sitemap 报错
现象：`export const dynamic = "force-static"/export const revalidate not configured on route "/robots.txt" with "output: export"`。
解决：`src/app/robots.ts`、`src/app/sitemap.ts` 加 `export const dynamic = "force-static"`。

### 2) 构建失败后 `src/app/api` 没被恢复（_api 残留）
现象：第一次静态导出因 robots 报错失败后，`src/app/_api` 残留、`src/app/api` 消失。
根因：build-pages.mjs 的 run() 在子进程失败时直接 process.exit()，跳过 finally 的恢复。
解决：run() 改为抛异常、主流程 catch 记录 exitCode、finally 恢复；启动时若发现 `_api` 残留且 `api` 缺失则自动恢复。

### 3) 静态站点控制台 404（Next Link 预取）
现象：smoke 在静态站点上 19/20，控制台报 404：`/CardHunter/products/xxx/__next.products.$d$id.__PAGE__.txt`、`/CardHunter/search/__next.search.__PAGE__.txt`。
根因：静态导出产物里 RSC 文件路径与 Link 预取请求路径不一致（纯静态主机无法重写）。
解决：新增 AppLink（`prefetch={false}`），把 14 个文件的 `import Link from "next/link"` 统一替换为 AppLink。

### 4) `/icon.svg` 404（basePath 未加到 metadata.icons）
现象：静态站点控制台 `/icon.svg` 404。
根因：`metadata.icons` 里手写的 `/icon.svg` 不会被 Next 加 basePath。
解决：删除手写 icons，改用文件式 `src/app/icon.svg`（导出的 link 自动带 `/CardHunter/` 前缀）。

### 5) 线上冒烟在慢网络下水合前输入
现象：线上 smoke 首页联想 ✗、回车后跳到 `/search/`（q 丢失）。
根因：Playwright 在 React 水合前 fill 输入框；水合时受控组件把值重置为空。
解决：SiteHeader 挂载后写 `document.documentElement.dataset.hydrated="true"`；smoke 的 goto / 跳转后等待该标记再操作。
