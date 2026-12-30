# Backlog

## 待处理
- [ ] 更多发卡网系统适配：链动小铺（shopApi，需有效 shop token）/ 其他自建站（已支持：独角数卡、public-products 公开商品接口、Kami 风格卡密站）
- [ ] 长尾自定义商品继续合并 / 补充标准商品
- [x] "标准商品最低价 Top-N 抽查"脚本（audit:prices）
- [ ] 最低价审计覆盖更多误归类词（持续维护 NON_STANDARD_TITLE_RE / SUSPICIOUS_RE）
- [ ] 大店铺缺货商品在搜索中的展示策略（默认隐藏 or 仅看有货）
- [ ] 定时采集与变更检测（cron / GitHub Actions + 采集频率控制）
- [ ] 用户提交：卡网 / 商品提交与审核流程（参考 PriceAI 的提交流程）
- [ ] 数据持久化：迁移到数据库（Supabase / SQLite）以支持更大规模与在线编辑
- [ ] 后台管理：报价隐藏、来源审核、采集日志
- [ ] Docker 构建实测与 Cloudflare 部署示例（文档已给 Node/Docker/Vercel 方案）
- [ ] 英文界面 / i18n
- [ ] 更多品类图标与品牌图标（当前用通用图标）
- [ ] 搜索排序的离线评测集（query → 期望首位商品），用于回归

## 已放弃
- [ ] 复制 / fork PriceAI 源码（许可证限制，改为独立实现）

## 已完成
- [x] Next.js 16 工程骨架与设计系统
- [x] 数据模型 + 演示数据集生成器（10 品类 / 12 店铺 / 51 商品 / 167 报价）
- [x] 检索引擎（bigram 分词、别名、意图词、锚点 + 覆盖率、BM25、聚合、分面、排序、分页、suggest）
- [x] 首页 / 搜索页 / 商品页 / 卡网大全 / 卡网页 / 使用指南
- [x] `/api/search`、`/api/suggest`、`/api/overview`
- [x] 单元测试 33 个、浏览器冒烟 20 项
- [x] 数据校验 / 统计 / Feed 导入脚本
- [x] README、docs、开发记录、README 截图
- [x] 独角数卡采集器 + 8 家真实卡网接入
- [x] public-products 适配器 + 猫咔 CatCard 接入（共 9 家真实卡网）
- [x] 拼音搜索（别名组拼音词）
- [x] 自定义商品合并工具（merge:product + product-overrides.json）
- [x] 部署文档 + Dockerfile（Docker 未实测）
- [x] 档位商品标准化（12 个标准商品：Grok 四档 / ChatGPT Pro 5X-20X-50X / Codex 额度 / Gemini 档位 / Claude Ultra）
- [x] Kami 卡密站适配器 + 14 家真实卡网接入（共 23 家真实卡网）
- [x] 非标准商品排除（号池 / 额度包 / Free 普号 / Codex 授权 / 补差价 / 定金 / 捆绑包）
- [x] 数据看板 /status（数据集 / 卡网 / 来源登记表 / 快照数）
- [x] 社区提交入口（GitHub Issue 表单：提交卡网 / 问题反馈）
- [x] GitHub Pages 部署（静态导出 + 浏览器端检索 + deploy-pages workflow）
- [x] 价格历史（导入快照 + 商品页走势 + 历史最低）
- [x] 报价提示徽标（需资格/搭配、无质保、下单前看说明）
- [x] 多 SKU 档位匹配 + 完整 feed 替换旧报价
