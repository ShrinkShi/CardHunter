import { Link } from "@/components/AppLink";
import { meta } from "@/lib/data";
import { Logo } from "./Logo";

const browseLinks = [
  { href: "/search", label: "搜索商品" },
  { href: "/shops", label: "卡网大全" },
  { href: "/guide", label: "使用指南" },
];

const dataLinks = [
  { href: "/status", label: "数据看板" },
  { href: "/guide#how-search-works", label: "搜索与排序说明" },
  { href: "/guide#data", label: "数据来源与更新" },
  { href: "/guide#risk", label: "风险边界" },
  { href: "https://github.com/ShrinkShi/CardHunter", label: "GitHub 仓库" },
  {
    href: "https://github.com/ShrinkShi/CardHunter/issues/new?template=shop-submission.yml",
    label: "提交卡网",
  },
  {
    href: "https://github.com/ShrinkShi/CardHunter/issues/new?template=feedback.yml",
    label: "问题反馈",
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-panel/60">
      <div className="ch-shell grid gap-8 py-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <Logo withLink={false} />
          <p className="mt-3 max-w-md text-sm leading-6 text-muted">
            CardHunter 是一个卡网搜索引擎：聚合发卡网的商品报价、库存与店铺信息，帮助你快速找到想买的数字商品，并回到原站完成核验与购买。
          </p>
          <p className="mt-3 text-xs leading-5 text-faint">
            CardHunter 不卖货、不收款、不担保任何交易。价格与库存以原站为准，购买前请自行核验。
          </p>
        </div>
        <div>
          <h2 className="ch-kicker">浏览</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {browseLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="transition hover:text-brand">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="ch-kicker">数据</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {dataLinks.map((link) => (
              <li key={link.href}>
                {link.href.startsWith("http") ? (
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition hover:text-brand"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link href={link.href} className="transition hover:text-brand">
                    {link.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {meta.demo ? (
            <p className="mt-4 text-xs leading-5 text-faint">
              当前为演示数据集：店铺为虚构名称，域名使用 .example 保留后缀，不代表任何真实卡网。
            </p>
          ) : (
            <p className="mt-4 text-xs leading-5 text-faint">
              价格、库存与店铺信息来自公开渠道或人工整理，可能滞后或出错，最终以原站为准。
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="ch-shell flex flex-col gap-1 py-4 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
          <span>© 2026 CardHunter</span>
          <span>独立实现，产品形态参考 PriceAI，不包含其源码。</span>
        </div>
      </div>
    </footer>
  );
}
