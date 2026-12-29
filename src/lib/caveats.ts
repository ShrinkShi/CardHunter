/**
 * 从报价标题识别需要提醒用户的限制条件，在报价行上以"提示徽标"展示。
 * 目的：低价报价往往附带条件（需半价资格号、无质保、下单前看说明），
 * 不能只展示一个价格让用户误以为可以无条件购买。
 */
const CAVEAT_RULES: Array<{ test: RegExp; label: string }> = [
  { test: /半价号|半价资格|半價號|资格号|資格號|必须有|必須有|需有|需资格|搭配|新帐号|新帳號|新账号|新號|新号/, label: "需资格/搭配" },
  { test: /补差价|補差價|定金|訂金|订金|补款|補款/, label: "需补差价" },
  { test: /无质保|無質保|无售后|無售後|不提供.{0,8}售后|不回复|不回復|不处理|不處理|不管/, label: "无质保" },
  { test: /请先阅读|請先閱讀|慎拍|勿拍|勿下单|勿下單|请勿|請勿/, label: "下单前看说明" },
];

export function offerCaveat(title: string | null | undefined): string | null {
  const text = String(title ?? "");
  for (const rule of CAVEAT_RULES) {
    if (rule.test.test(text)) return rule.label;
  }
  return null;
}
