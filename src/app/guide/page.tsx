import type { Metadata } from "next";
import { Link } from "@/components/AppLink";
import { getDatasetStats, shops } from "@/lib/data";
import { formatDateTime, formatPrice } from "@/lib/format";

export const metadata: Metadata = {
  title: "使用指南",
  description:
    "CardHunter 的使用方法、搜索与排序原理、数据接入方式与风险边界：如何搜索卡网商品、如何筛选比价、如何接入真实卡网数据。",
  alternates: { canonical: "/guide" },
};

const toc = [
  { href: "#quick-start", label: "一分钟上手" },
  { href: "#how-search-works", label: "搜索与排序原理" },
  { href: "#data", label: "数据来源与接入" },
  { href: "#risk", label: "风险边界" },
  { href: "#faq", label: "常见问题" },
];

export default function GuidePage() {
  const stats = getDatasetStats();

  return (
    <main className="ch-shell pb-16 pt-10">
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <nav aria-label="目录" className="sticky top-24">
            <p className="ch-kicker">目录</p>
            <ul className="mt-3 space-y-2 text-sm">
              {toc.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="text-muted transition hover:text-brand">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="min-w-0">
          <p className="ch-kicker">使用指南</p>
          <h1 className="ch-display mt-2 text-3xl text-ink sm:text-4xl">怎么用 CardHunter 搜卡网</h1>
          <p className="mt-3 max-w-2xl text-base leading-8 text-muted">
            CardHunter 是一个「卡网搜索引擎」：把分散在各发卡网的商品报价、库存与店铺信息整理成可搜索、可筛选、可回看的索引。你输入想买的东西，它告诉你哪些卡网在卖、多少钱、有没有货、怎么交付，以及信息是什么时候更新的。
          </p>

          <div className="ch-prose mt-8">
            <h2 id="quick-start">一分钟上手</h2>
            <ol>
              <li>
                在首页或 <Link href="/search" className="ch-link">搜索页</Link> 的搜索框里输入关键词，例如
                <code>ChatGPT Plus</code>、<code>奈飞会员</code>、<code>API 中转</code>、<code>星河发卡</code>。
              </li>
              <li>
                在结果页左侧（移动端在「筛选条件」里）按品类、卡网、交付方式、价格区间和「仅看有货」缩小范围；右上角可切换排序方式。
              </li>
              <li>
                商品卡片会展示有货最低价和最多 3 条报价；点击商品名进入商品页，查看全部卡网的报价、原始标题与更新时间。
              </li>
              <li>
                想了解某家卡网，点击卡网名进入店铺页，查看它的在售商品、最近更新报价与风险提示；想浏览所有卡网，去
                <Link href="/shops" className="ch-link">卡网大全</Link>。
              </li>
              <li>
                决定购买时，回到原站确认最终价格、交付方式和售后规则。演示数据不提供真实外链。
              </li>
            </ol>

            <h2 id="how-search-works">搜索与排序是怎么工作的</h2>
            <p>
              检索引擎是项目内独立实现的（<code>src/lib/search/</code>），不依赖外部搜索服务，数据全部来自
              <code>src/data/</code> 下的 JSON 文件。核心流程如下：
            </p>
            <h3>1. 文本归一化与分词</h3>
            <ul>
              <li>NFKC 归一化全角字符，统一转小写，标点与空白视为分隔符；</li>
              <li>中文按连续汉字段切成 bigram（「成品号」→ 成品 / 品号），单字成段时保留单字；</li>
              <li>英文与数字按连续字母数字段切词（「ChatGPT-Plus」→ chatgpt / plus）。</li>
            </ul>
            <h3>2. 别名与意图词</h3>
            <ul>
              <li>
                别名组在 <code>src/data/aliases.json</code> 中维护，例如 <code>gpt / chatgpt / openai</code>、
                <code>奈飞 / netflix / 网飞</code>、<code>网盘 / 云盘 / 云存储</code>。查询里的词会自动扩展到同组词，权重 0.75。
                别名组里还包含常用拼音：<code>weiruan</code>（微软）、<code>naifei</code>（奈飞）、<code>wangpan</code>（网盘）、
                <code>youxi</code>（游戏）、<code>huiyuan</code>（会员）、<code>daichong</code>（代充）等。
              </li>
              <li>
                意图词（「哪家」「便宜」「多少钱」「推荐」「会员」等）只做低权重加分，不影响召回门槛，所以
                <code>ChatGPT 哪家便宜</code> 和 <code>ChatGPT</code> 会得到同一批商品。
              </li>
            </ul>
            <h3>3. 匹配门槛</h3>
            <ul>
              <li>查询里第一个非意图词是「锚点」，必须命中；</li>
              <li>覆盖率 = 命中的必选 token 数 / 必选 token 总数，需要 ≥ 60%；</li>
              <li>
                这能避免 <code>claude pro</code> 召回只有 pro 的 Cursor Pro，也能让 <code>奈飞会员</code> 这类连写查询通过「奈飞 + 会员」正确命中 Netflix。
              </li>
            </ul>
            <h3>4. BM25 打分与加权</h3>
            <p>
              每条报价（offer）是一篇文档，字段按权重计入词频：商品名 4、别名 2.5、原站标题 2.5、品牌 2、商品标签 1.2、品类 1.2、卡网名 1.0、商品描述 0.6。得分采用 BM25（k1=1.2，b=0.75）并乘以覆盖率系数，再叠加：
            </p>
            <ul>
              <li>短语命中（完整查询串出现在标题 / 商品名 / 别名中）与标准商品名精确命中的加成；</li>
              <li>库存：有货 ×1.06、库存紧张 ×1.03、缺货 ×0.82；</li>
              <li>时效：2 天内更新 ×1.03、7 天内 ×1.01；</li>
              <li>热门标记 ×1.04、重点收录卡网 ×1.01。</li>
            </ul>
            <h3>5. 商品聚合与最低价口径</h3>
            <ul>
              <li>命中的报价按标准商品聚合，商品得分为最高报价得分加少量报价数量加成；</li>
              <li>
                「有货最低价」只统计 <code>in_stock</code> 与 <code>low_stock</code> 的报价；没有有货报价时才退回全部报价最低价，并明确标注「暂无有货报价」；
              </li>
              <li>缺货、库存未知的报价会展示在商品页，但不参与有货最低价。</li>
            </ul>
            <h3>6. 筛选、分面与排序</h3>
            <ul>
              <li>筛选：品类、卡网、交付方式（自动发货 / 代充 / 成品号 / 卡密 / 邀请 / 人工）、价格区间、仅看有货；</li>
              <li>分面计数基于「查询级结果」统计，不受当前筛选影响，方便判断放宽筛选后还有多少结果；</li>
              <li>排序：相关度、价格从低到高 / 从高到低、报价最多、最近更新；</li>
              <li>分页：商品默认每页 12 条、卡网默认每页 6 条，可「加载更多」。</li>
            </ul>

            <h2 id="data">数据来源与接入真实卡网</h2>
            <p>
              当前数据集共 {stats.shopCount} 家卡网、{stats.productCount} 款商品、{stats.offerCount} 条报价（有货{" "}
              {stats.inStockOfferCount} 条，有货最低价从 {formatPrice(
                stats.categories.reduce<number | null>((min, item) => (item.minPrice !== null && (min === null || item.minPrice < min) ? item.minPrice : min), null),
              )} 起）。其中{" "}
              <strong>{shops.filter((shop) => !shop.isDemo).length} 家卡网</strong>
              （{shops.filter((shop) => !shop.isDemo).map((shop) => shop.name).join("、")}）通过独角数卡公开商品接口采集，
              采集时间 {formatDateTime(stats.lastUpdatedAt)}（北京时间），价格与库存为采集时刻的快照；
              另有 {shops.filter((shop) => shop.isDemo).length} 家演示卡网（虚构名称、<code>.example</code> 域名、记录带{" "}
              <code>isDemo: true</code>）。两类记录在界面上分别带有「演示数据」标记，可以共存。
            </p>
            <h3>数据文件</h3>
            <ul>
              <li><code>src/data/categories.json</code>：品类（id、名称、关键词、描述）；</li>
              <li><code>src/data/shops.json</code>：卡网店铺（名称、域名、系统类型、状态、品类、交付方式、风险提示等）；</li>
              <li><code>src/data/products.json</code>：标准商品（名称、品类、品牌、别名、描述、标签）；</li>
              <li><code>src/data/offers.json</code>：报价（商品、店铺、原站标题、价格、库存、交付方式、链接、更新时间）；</li>
              <li><code>src/data/aliases.json</code>：同义词组、意图词与热门搜索词；</li>
              <li><code>src/data/dataset-meta.json</code>：数据集版本、演示标记与说明。</li>
              <li><code>data/feeds/&lt;店铺 id&gt;.json</code>：采集器输出的 feed（<code>full: true</code> 表示该店当前全部报价）；</li>
              <li><code>data/history/&lt;店铺 id&gt;.json</code>：每次导入记录的价格历史快照，商品页「价格走势」据此计算。</li>
            </ul>
            <h3>接入方式</h3>
            <ol>
              <li>
                <strong>采集器</strong>：在 <code>config/collector-sources.json</code> 登记店铺（id、名称、baseUrl、platform），运行
                <code>npm run collect:all</code> 采集公开商品接口，再用 <code>npm run import:feed -- data/feeds/&lt;id&gt;.json</code> 导入。
                目前支持独角数卡（<code>/api/v1/public/products</code>）、公开商品接口自建站（<code>/api/products</code>，如猫咔 CatCard）与 Kami 风格卡密站（<code>/user/api/index/commodity</code>，如 8877 自营账号、Aisou 智充）；
                采集器会自动匹配标准商品（规格优先；多倍档位 5X/20X/50X 有专属标准商品如 ChatGPT Pro 20X、Gemini Ultra 5x，没有专属商品时不归入基础档位）、为无法匹配的商品生成自定义条目、推断品类与交付方式。
              </li>
              <li>
                <strong>手工维护</strong>：按上述结构直接编辑 JSON，然后运行 <code>npm run data:validate</code> 与
                <code>npm test</code>。把记录里的 <code>isDemo</code> 去掉或设为 <code>false</code>，并填写真实的域名与商品链接，页面就会显示「去原站」按钮。
              </li>
              <li>
                <strong>合并自定义商品</strong>：采集时无法匹配标准商品的标题会生成 <code>x-</code> 开头的自定义商品；确认归属后可用
                <code>npm run merge:product -- --from x-… --to 标准商品id</code> 合并（映射写入 <code>config/product-overrides.json</code>，后续采集自动归入）。
              </li>
              <li>
                <strong>Feed 导入</strong>：准备一个 feed JSON（包含 <code>shop</code>、可选的 <code>products</code> 与
                <code>offers</code>），运行 <code>npm run import:feed -- path/to/feed.json</code>（可加 <code>--dry-run</code> 预览）。
                导入脚本会校验品类、价格、库存与链接，按 id 或「店铺 + 商品 + 标题」去重更新，并把导入记录标记为非演示数据。
              </li>
              <li>
                <strong>其他发卡网系统</strong>：参考 <code>scripts/collect/dujiao.ts</code> 输出同样结构的 feed JSON，再交给导入脚本；
                采集时请遵守目标站点条款与 robots 规则，控制频率，不要抓取需要登录或付费才能看到的内容。
              </li>
            </ol>
            <p>
              重新生成演示数据可运行 <code>node scripts/seed-demo-data.mjs</code>（固定随机种子，结果可复现）。
            </p>
            <p>
              发现新的卡网或数据有误？欢迎通过 GitHub Issue 提交：
              <a
                href="https://github.com/ShrinkShi/CardHunter/issues/new?template=shop-submission.yml"
                target="_blank"
                rel="noopener noreferrer"
                className="ch-link"
              >
                提交卡网
              </a>
              、
              <a
                href="https://github.com/ShrinkShi/CardHunter/issues/new?template=feedback.yml"
                target="_blank"
                rel="noopener noreferrer"
                className="ch-link"
              >
                问题反馈 / 数据纠错
              </a>
              。审核后会录入 <code>config/collector-sources.json</code> 或修正数据。
            </p>

            <h2 id="risk">风险边界</h2>
            <ul>
              <li>CardHunter 不卖货、不收款、不参与交易，也不为任何卡网或商品担保；</li>
              <li>价格、库存、交付方式均来自卡网公开信息或人工整理，可能滞后或出错，最终以原站为准；</li>
              <li>「有货最低价」是信息聚合结果，不代表推荐，也不代表该报价一定可成交；</li>
              <li>低价商品可能是共享账号、拼车车位或来源不明的额度，购买前请确认是否独享、质保范围与退款规则；</li>
              <li>卡网本身存在跑路、售后不履约等风险，建议小额试单，保留订单与聊天记录。</li>
              <li>
                报价行上的提示徽标（「需资格/搭配」「无质保」「下单前看说明」）来自对原站标题的自动识别，提醒你低价可能附带条件，下单前请核对原站描述；
              </li>
              <li>
                商品页的「价格走势」来自每次导入（采集）时的快照，按北京时间自然日统计有货最低价；快照不足两个采集日时只显示当前记录，不构成价格承诺。
              </li>
            </ul>

            <h2 id="faq">常见问题</h2>
            <h3>搜索结果里为什么会出现一些相关但不完全匹配的商品？</h3>
            <p>
              别名扩展与部分匹配会让相关商品以较低分数出现在结果里（例如搜索 <code>gpt 会员</code> 时 OpenAI API 商品可能跟随出现）。相关度排序保证最匹配的商品排在前面；如果想严格只看某个商品，直接搜完整商品名或进入商品页。
            </p>
            <h3>为什么同一个商品在不同卡网的价格差很多？</h3>
            <p>
              交付方式（代充 / 成品号 / 卡密 / 邀请）、账号是否独享、质保时长、卡网定价策略都会造成差异。请先看清商品标题与描述，再比较价格。
            </p>
            <h3>数据多久更新一次？</h3>
            <p>
              每条报价都有 <code>updatedAt</code>，商品页与搜索卡片都会展示更新时间。当前演示数据是静态 JSON；接入真实数据后，更新频率取决于你的采集与导入频率。
            </p>
          </div>
        </article>
      </div>
    </main>
  );
}
