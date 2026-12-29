"use client";

import { Moon, Sun } from "lucide-react";

/**
 * 主题切换：不依赖 React 状态，图标由 html[data-theme] 的 CSS 变体控制，
 * 避免首屏水合不一致。
 */
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const current = root.dataset.theme === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    root.style.colorScheme = next;
    try {
      window.localStorage.setItem("cardhunter-theme", next);
    } catch {
      // 隐私模式下存储不可用时忽略
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="切换浅色 / 深色主题"
      title="切换主题"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-panel text-ink-2 transition hover:border-line-2 hover:text-ink"
    >
      <Moon size={16} className="dark:hidden" aria-hidden="true" />
      <Sun size={16} className="hidden dark:block" aria-hidden="true" />
    </button>
  );
}
