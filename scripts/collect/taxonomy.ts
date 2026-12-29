/**
 * 采集器共用的分类 / 商品匹配 / 文本清洗规则。
 *
 * 这些规则只做"尽力而为"的自动归类：
 * - 能匹配到已有标准商品（src/data/products.json 的 id）时，直接归入该标准商品；
 * - 匹配不到时，采集器会生成一个自定义商品（名称 = 清洗后的原站标题），后续可人工合并到标准商品。
 *
 * 规则由 tests/collector.test.ts 覆盖；调整规则时请同步更新测试。
 */
import type { DeliveryType } from "../../src/lib/types";

/** 营销 / 履约类标签词（可安全去掉）：官方充值、自动发货、卡冲、现货… */
const PROMO_TAG_RE =
  /^(?:官方|自动|现货|现貨|秒发|秒發|秒充|卡冲|卡衝|卡充|卡密|质保|質保|特价|特價|低价|低價|新品|热卖|熱賣|限时|限時|推荐|推薦|正品|正版|特惠|促销|促銷|折扣|代充|直充|自助|充值|发货|發貨|发卡|發卡|官方直充|自动发货)+$/u;

/**
 * 处理开头的【标签】/ [标签]（最多 3 层）：
 * - 营销 / 履约标签（官方充值、自动发货、卡冲…）直接去掉；
 * - 非营销标签（可能是品牌或品类，如【Claude】【Gemini Plus】【中转站额度】）去掉括号、保留文字，
 *   避免把品牌信息丢掉（否则 "【Claude】过 KYC 服务" 会变成 "过 KYC 服务"）。
 */
function stripLeadingTags(text: string): string {
  let out = text;
  for (let i = 0; i < 3; i += 1) {
    const match = out.match(/^(?:【([^】]{0,24})】|\[([^\]]{0,24})\])\s*/u);
    if (!match) break;
    const tag = (match[1] ?? match[2] ?? "").trim();
    const rest = out.slice(match[0].length);
    if (!tag || PROMO_TAG_RE.test(tag)) {
      out = rest;
      continue;
    }
    out = rest ? `${tag} ${rest}` : tag;
    break;
  }
  return out;
}

/** 清洗原站标题：去标签、去联系方式/促销括号、去尾部联系从句与标签、去 emoji、压缩空白。 */
export function cleanTitle(input: string): string {
  let text = String(input ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  text = stripLeadingTags(text);
  // 去掉括号里的联系方式 / 开票 / 下单须知 / 账号说明等营销与说明；
  // 但保留含价格说明（补差价 / 定金 / 补款）的括号，避免丢失"需补差价"这类关键信息
  text = text.replace(/[（(][^（）()]{0,90}[）)]/gu, (match) => {
    if (/补差|補差|定金|訂金|订金|补款|補款/.test(match)) return match;
    return /联系|客服|QQ|qq|微信|VX|vx|开票|备注|下单前|下单后|必看|自动发货|秒发|无订阅|微软邮箱|邮箱/.test(match)
      ? " "
      : match;
  });
  // 去掉尾部的联系方式从句（如"下单后联系首页上方客服QQ交付"）
  text = text.replace(
    /(?:[，,、\s]+)?(?:下单后|下单前|购买前|有问题|如需|请)?\s*(?:联系|咨询)\s*[^，,。]{0,30}(?:客服|店主|站长|QQ|qq|微信)[^，,。]{0,30}.*$/u,
    "",
  );
  // 去掉尾部的【标签】（如"【一卡一付】"）
  text = text.replace(/\s*【[^】]{0,16}】\s*$/gu, "");
  // emoji 与变体选择符
  text = text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "");
  text = text.replace(/\s+/g, " ").replace(/^[·\-—|/,]+|[·\-—|/,]+$/g, "").trim();
  return text.slice(0, 80);
}

/** 去 HTML 标签并压缩空白（用于商品描述）。 */
export function stripHtml(input: string): string {
  return String(input ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

const CATEGORY_RULES: Array<{ id: string; test: RegExp }> = [
  { id: "ai-api", test: /\bapi\b|api\s*key|apikey|token|中转|relay|openrouter|deepseek|额度|余额|点数|點數|credit/i },
  {
    id: "ai-subscription",
    test: /chatgpt|chat\s*gpt|\bgpt\b|claude|gemini|google\s*ai|\bgrok\b|cursor|perplexity|copilot|midjourney|openai|anthropic|\bpoe\b|sora|ai\s*(会员|订阅|账号)/i,
  },
  {
    id: "game",
    test: /steam|\bpsn\b|playstation|xbox|nintendo|eshop|switch|任天堂|点卡|點卡|游戏|遊戲|game|充值卡|礼品卡|禮品卡|gift\s*card/i,
  },
  {
    id: "streaming",
    test: /netflix|奈飞|奈飛|网飞|spotify|声田|youtube|油管|disney|hbo|爱奇艺|愛奇藝|iqiyi|腾讯视频|騰訊視頻|优酷|芒果|apple\s*music|流媒体|音樂會員|视频会员|視頻會員/i,
  },
  {
    id: "software",
    test: /office|microsoft\s*365|m365|windows|win\s*1[01]|adobe|creative\s*cloud|photoshop|jetbrains|intellij|pycharm|webstorm|autocad|matlab|sketch|正版软件|正版軟體|软件|軟體/i,
  },
  {
    id: "cloud",
    test: /网盘|網盤|云盘|雲盤|云存储|netdisk|icloud|google\s*one|onedrive|dropbox|阿里云盘|夸克|百度云|baidu/i,
  },
  { id: "network", test: /机场|機場|节点|節點|clash|v2ray|vmess|trojan|科学上网|科學上網|梯子|\bvpn\b|加速器|代理/i },
  {
    id: "learning",
    test: /notion|grammarly|coursera|udemy|百度文库|知网|学习|學習|课程|課程|网课|文档|文檔|论文|教育/i,
  },
  { id: "design", test: /canva|figma|剪映|capcut|设计|設計|作图|美工|创客贴|稿定/i },
  { id: "account", test: /gmail|outlook|hotmail|邮箱|郵箱|apple\s*id|美区\s*id|美區\s*id|账号|帐号|帳號|成品号|成品號|老号|老號|account/i },
];

/** 根据标题（+ 店铺分类名）推断 CardHunter 品类 ID，兜底为 other。 */
export function inferCategory(text: string): string {
  const input = String(text ?? "");
  for (const rule of CATEGORY_RULES) {
    if (rule.test.test(input)) return rule.id;
  }
  return "other";
}

const PRODUCT_RULES: Array<{ id: string; test: RegExp }> = [
  { id: "openrouter-credit", test: /openrouter/i },
  { id: "deepseek-api", test: /deepseek/i },
  { id: "claude-api-key", test: /claude.{0,10}(api|key)|anthropic.{0,10}(api|key)/i },
  { id: "gemini-api-key", test: /gemini.{0,10}(api|key)|google.{0,10}api\s*key/i },
  { id: "openai-api-key", test: /(openai|chatgpt|gpt).{0,12}(api\s*key|apikey|api\b|key\b)/i },
  { id: "api-relay-credit", test: /中转|relay/i },
  // ChatGPT Codex 额度 / 点数（不匹配 "Codex 接码" / "codex-api" 这类服务）
  {
    id: "chatgpt-codex-credits",
    test: /chatgpt\s*codex|codex.{0,8}(额度|点数|點數|credit)|(额度|点数|點數).{0,8}codex/i,
  },
  // 多倍档位（50X / 20X / 5X）要排在基础档位之前；用后行断言避免把 "BusinessTeam Pro5x" 归到 ChatGPT Pro
  {
    id: "chatgpt-pro-50x",
    test: /(?<!team\s)(?<!business\s)(?:(?:chatgpt|gpt)\s*(?:pro\s*)?|pro\s*)50\s*x/i,
  },
  {
    id: "chatgpt-pro-20x",
    test: /(?<!team\s)(?<!business\s)(?:(?:chatgpt|gpt)\s*(?:pro\s*)?|pro\s*)20\s*x/i,
  },
  {
    id: "chatgpt-pro-5x",
    test: /(?<!team\s)(?<!business\s)(?:(?:chatgpt|gpt)\s*(?:pro\s*)?|pro\s*)5\s*x/i,
  },
  { id: "chatgpt-team", test: /chatgpt\s*team|gpt\s*team|chatgpt\s*团队|team\s*席位/i },
  { id: "chatgpt-pro", test: /chatgpt\s*pro|gpt\s*pro/i },
  { id: "chatgpt-go", test: /chatgpt\s*go|gpt\s*go/i },
  {
    id: "chatgpt-plus",
    test: /chatgpt\s*plus|gpt\s*plus|gpt\s*4o?\s*plus|chatgpt\s*(会员|订阅)|plus\s*会员/i,
  },
  { id: "claude-ultra", test: /claude\s*ultra/i },
  { id: "claude-max", test: /claude\s*max/i },
  { id: "claude-pro", test: /claude\s*pro/i },
  // Gemini 各档位（多倍档位与 Plus 排在通用规则之前）
  { id: "gemini-ultra-20x", test: /gemini\s*(?:ultra\s*)?20\s*x|gemini\s*20\s*x\s*ultra/i },
  { id: "gemini-ultra-5x", test: /gemini\s*(?:ultra\s*)?5\s*x|gemini\s*5\s*x\s*ultra/i },
  { id: "gemini-plus", test: /gemini\s*plus/i },
  {
    id: "gemini-advanced",
    test: /gemini\s*(advanced|pro|ultra)|google\s*ai\s*pro|gemini\s*(会员|订阅)/i,
  },
  { id: "grok-supergrok", test: /supergrok|grok\s*pro(?![a-z])/i },
  { id: "grok-plus", test: /grok\s*plus/i },
  { id: "grok-super", test: /grok\s*super(?!grok)/i },
  { id: "grok-ultra", test: /grok\s*ultra/i },
  { id: "grok-premium", test: /grok\s*premium/i },
  { id: "cursor-pro", test: /cursor/i },
  { id: "perplexity-pro", test: /perplexity/i },
  { id: "github-copilot-pro", test: /copilot(?!\s*max)/i },
  { id: "midjourney", test: /midjourney|\bmj\b/i },
  { id: "netflix", test: /netflix|奈飞|网飞/i },
  { id: "spotify", test: /spotify|声田/i },
  { id: "youtube-premium", test: /youtube|油管/i },
  { id: "disney-plus", test: /disney/i },
  { id: "iqiyi", test: /爱奇艺|愛奇藝|iqiyi/i },
  { id: "tencent-video", test: /腾讯视频|騰訊視頻/i },
  { id: "microsoft-365", test: /microsoft\s*365|office\s*365|m365|微軟\s*365|office\s*(家庭|个人|商业|家用)/i },
  { id: "office-2021", test: /office\s*20(19|21|24)|office\s*永久/i },
  { id: "adobe-creative-cloud", test: /adobe|creative\s*cloud|ps\s*全家桶/i },
  { id: "jetbrains-all-products", test: /jetbrains|intellij|pycharm|webstorm/i },
  { id: "windows-11-key", test: /windows\s*1[01]|win\s*1[01]/i },
  { id: "baidu-netdisk-svip", test: /百度网盘|百度云/i },
  { id: "quark-netdisk-svip", test: /夸克/i },
  { id: "aliyun-drive-vip", test: /阿里云盘/i },
  { id: "google-one", test: /google\s*one|谷歌云盘/i },
  { id: "icloud-plus", test: /icloud/i },
  { id: "clash-node", test: /clash/i },
  { id: "airport-subscription", test: /机场|节点|v2ray|科学上网|梯子/i },
  { id: "vpn-account", test: /\bvpn\b|加速器/i },
  { id: "steam-gift-card", test: /steam/i },
  { id: "psn-gift-card", test: /\bpsn\b|playstation/i },
  { id: "xbox-gift-card", test: /xbox/i },
  { id: "nintendo-eshop-card", test: /nintendo|eshop|任天堂|switch/i },
  { id: "gmail-account", test: /gmail|谷歌邮箱|google\s*邮箱/i },
  { id: "outlook-account", test: /outlook|hotmail/i },
  { id: "apple-id", test: /apple\s*id|美区\s*id|苹果\s*id/i },
  { id: "notion-plus", test: /notion/i },
  { id: "grammarly-premium", test: /grammarly/i },
  { id: "coursera-plus", test: /coursera/i },
  { id: "baidu-wenku-vip", test: /百度文库/i },
  { id: "canva-pro", test: /canva/i },
  { id: "figma-professional", test: /figma/i },
  { id: "capcut-pro", test: /剪映|capcut/i },
];

/** 返回匹配到的标准商品 id；没有把握时返回 null（由采集器创建自定义商品）。 */
export function matchStandardProduct(title: string): string | null {
  return matchAllStandardProducts(title)[0] ?? null;
}

/** 返回标题命中的全部标准商品 id（按规则顺序去重），用于识别"一个标题包含多个档位"的歧义商品。 */
export function matchAllStandardProducts(title: string): string[] {
  const input = String(title ?? "");
  const ids: string[] = [];
  for (const rule of PRODUCT_RULES) {
    if (rule.test.test(input) && !ids.includes(rule.id)) ids.push(rule.id);
  }
  return ids;
}

/**
 * SKU 规格是否暗示"另一个档位 / 另一种商品"（如 PRO 5X、Max、Team、新帐号）。
 * 这类规格不能回退用商品标题匹配，否则会把 PRO 5X 的 SKU 误归到 Plus。
 */
const SPEC_TIER_RE = /(?:pro|max|ultra|team|business|enterprise)(?![a-z])|新帐号|新帳號|新账号|新號|新号/i;

/** 是否包含多倍档位（5X / 20X / 50X…），如 "PRO 5X"、"Gemini Ultra 20x"、"PRO5X"。 */
export function hasTierMultiplier(text: string): boolean {
  return /\d{1,3}\s*x(?![a-z])/i.test(String(text ?? ""));
}

export function specImpliesDifferentTier(spec: string): boolean {
  const input = String(spec ?? "");
  return SPEC_TIER_RE.test(input) || hasTierMultiplier(input);
}

/** 从标题推断交付方式；推断不出时按平台发货类型兜底（auto / manual / unknown）。 */
export function inferDelivery(title: string, fulfillment?: string | null): DeliveryType {
  const text = String(title ?? "");
  if (/邀请|邀請|席位|团队|團隊|team/i.test(text)) return "invite";
  if (/卡密|cdk|激活码|激活碼|兑换码|兌換碼|礼品卡|禮品卡|点卡|點卡|密钥|密鑰|授權|授权/i.test(text)) return "cdkey";
  // 「代充 自己账号」应归为代充，所以代充先于「账号」判断
  if (/代充|直充|充值|续费|續費|官方充值/i.test(text)) return "recharge";
  if (/成品号|成品號|成品账号|成品帳號|独享号|獨享號|老号|老號|账号|帐号|帳號/i.test(text)) return "account";
  if (fulfillment === "auto") return "auto";
  if (fulfillment === "manual") return "manual";
  return "unknown";
}

/** 英文数字 slug（用于自定义商品 id）；纯中文标题返回空串。 */
export function slugifyAscii(input: string): string {
  return String(input ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** 稳定 8 位哈希（djb2），用于给纯中文标题生成可复现的 id。 */
export function hash8(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  return hash.toString(16).padStart(8, "0").slice(0, 8);
}
