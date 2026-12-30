import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const themeInitScript = `
(function () {
  try {
    var stored = window.localStorage.getItem('cardhunter-theme');
    var theme = stored === 'dark' || stored === 'light'
      ? stored
      : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch (error) {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.style.colorScheme = 'light';
  }
})();
`;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CardHunter | 卡网搜索引擎 — 搜商品，也搜卡网",
    template: "%s | CardHunter",
  },
  description:
    "CardHunter 是一个卡网搜索引擎：一个搜索框，搜索发卡网、数字商品报价、库存与店铺信息，支持按品类、价格、交付方式和有货状态筛选比价。",
  keywords: [
    "卡网搜索",
    "发卡网",
    "卡网",
    "数字商品比价",
    "卡网搜索引擎",
    "AI 订阅",
    "会员代充",
    "CardHunter",
  ],
  applicationName: "CardHunter",
  openGraph: {
    title: "CardHunter | 卡网搜索引擎 — 搜商品，也搜卡网",
    description: "聚合发卡网的商品报价、库存与店铺信息，一个搜索框搜遍卡网。",
    url: "/",
    siteName: "CardHunter",
    locale: "zh_CN",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CardHunter | 卡网搜索引擎",
    description: "聚合发卡网的商品报价、库存与店铺信息，一个搜索框搜遍卡网。",
  },
  // 图标由 src/app/icon.svg 自动生成（Next 会按 basePath 加前缀，适配 GitHub Pages 子路径）
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
