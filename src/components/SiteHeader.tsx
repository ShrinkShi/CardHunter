"use client";

import { Search } from "lucide-react";
import { Link } from "@/components/AppLink";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/format";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "首页" },
  { href: "/search", label: "搜索" },
  { href: "/shops", label: "卡网大全" },
  { href: "/guide", label: "指南" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const onSearchPage = pathname === "/search";

  // 水合完成标记：供冒烟测试（scripts/smoke-ui.mjs）等待客户端可交互后再输入
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="ch-shell flex h-16 items-center gap-3">
        <Logo />

        <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm transition",
                isActive(item.href)
                  ? "bg-brand-soft font-semibold text-brand"
                  : "text-muted hover:bg-panel hover:text-ink",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {!onSearchPage ? (
            <form
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                const query = q.trim();
                router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
              }}
              className="hidden items-center rounded-full border border-line bg-panel pl-3 pr-1 sm:flex"
            >
              <Search size={14} className="shrink-0 text-faint" aria-hidden="true" />
              <input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="搜商品 / 卡网"
                aria-label="站内搜索"
                className="h-9 w-28 bg-transparent px-2 text-sm text-ink outline-none placeholder:text-faint md:w-44"
              />
              <button
                type="submit"
                className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-brand-ink transition hover:bg-brand-2"
              >
                搜索
              </button>
            </form>
          ) : null}
          <ThemeToggle />
        </div>
      </div>

      <nav className="ch-shell flex items-center gap-1 overflow-x-auto pb-2 md:hidden" aria-label="移动端导航">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs transition",
              isActive(item.href)
                ? "bg-brand-soft font-semibold text-brand"
                : "text-muted hover:bg-panel hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
