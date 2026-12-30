"use client";

import { Clock, Flame, Search, X } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { getClientEngine } from "@/lib/client/search-client";
import { cn } from "@/lib/format";

const RECENT_KEY = "cardhunter:recent-searches";
const MAX_RECENT = 6;

export function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function rememberSearch(term: string): void {
  const value = term.trim();
  if (!value) return;
  try {
    const next = [value, ...readRecentSearches().filter((item) => item !== value)].slice(0, MAX_RECENT);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可
  }
}

type ItemKind = "suggestion" | "recent" | "hot";

interface DropdownItem {
  kind: ItemKind;
  text: string;
}

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder?: string;
  size?: "hero" | "compact";
  hotKeywords?: string[];
  showSuggestions?: boolean;
  autoFocus?: boolean;
  submitLabel?: string;
  className?: string;
}

/**
 * 搜索输入框：输入联想（浏览器端引擎的 suggest）、最近搜索、热门词、键盘上下选择。
 * 首页、页头、搜索页共用同一个组件，保证交互一致。
 */
export function SearchInput({
  value,
  onChange,
  onSubmit,
  placeholder = "搜商品、品牌或卡网…",
  size = "hero",
  hotKeywords,
  showSuggestions = true,
  autoFocus = false,
  submitLabel,
  className,
}: SearchInputProps) {
  const [open, setOpen] = useState(false);
  const [suggestState, setSuggestState] = useState<{ query: string; items: string[] }>({ query: "", items: [] });
  const [recent, setRecent] = useState<string[]>([]);
  const [highlight, setHighlight] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const trimmed = value.trim();

  // 空闲时预加载静态数据集（浏览器端引擎），这样用户开始输入时联想已经就绪
  useEffect(() => {
    if (!showSuggestions) return;
    const timer = window.setTimeout(() => {
      void getClientEngine().catch(() => {
        // 预加载失败不处理：真正输入时会重试并在搜索页给出错误提示
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [showSuggestions]);

  // 输入联想：防抖 120ms，用浏览器端引擎的 suggest（首次会加载静态数据集），过期结果按查询词丢弃
  useEffect(() => {
    if (!showSuggestions || !trimmed) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      getClientEngine()
        .then((engine) => {
          if (cancelled) return;
          setSuggestState({ query: trimmed, items: engine.suggest(trimmed, 8) });
        })
        .catch(() => {
          // 数据集加载失败：不显示联想即可（搜索页会展示错误提示）
        });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, showSuggestions]);

  const items = useMemo<DropdownItem[]>(() => {
    if (trimmed) {
      const suggestions = suggestState.query === trimmed ? suggestState.items : [];
      return suggestions.map((text) => ({ kind: "suggestion" as const, text }));
    }
    return [
      ...recent.map((text) => ({ kind: "recent" as const, text })),
      ...(hotKeywords ?? []).slice(0, 8).map((text) => ({ kind: "hot" as const, text })),
    ];
  }, [trimmed, suggestState, recent, hotKeywords]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const selectItem = useCallback(
    (text: string) => {
      rememberSearch(text);
      onChange(text);
      onSubmit(text);
      setOpen(false);
      setHighlight(-1);
    },
    [onChange, onSubmit],
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (highlight >= 0 && items[highlight]) {
      selectItem(items[highlight].text);
      return;
    }
    rememberSearch(trimmed);
    onSubmit(trimmed);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((current) => (items.length === 0 ? -1 : (current + 1) % items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((current) => (items.length === 0 ? -1 : (current - 1 + items.length) % items.length));
    } else if (event.key === "Escape") {
      setOpen(false);
      setHighlight(-1);
    } else if (event.key === "Enter" && highlight >= 0 && items[highlight]) {
      event.preventDefault();
      selectItem(items[highlight].text);
    }
  };

  const showDropdown = open && items.length > 0;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <form
        role="search"
        onSubmit={handleSubmit}
        className={cn(
          "flex items-center gap-2 border bg-panel transition focus-within:border-brand",
          size === "hero"
            ? "rounded-2xl border-line-2 p-2 pl-4 shadow-[var(--shadow)]"
            : "h-10 rounded-full border-line pl-3 pr-1",
        )}
      >
        <Search size={size === "hero" ? 20 : 15} className="shrink-0 text-faint" aria-hidden="true" />
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            setHighlight(-1);
          }}
          onFocus={() => {
            setRecent(readRecentSearches());
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="搜索商品或卡网"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          autoFocus={autoFocus}
          autoComplete="off"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint",
            size === "hero" ? "h-11 text-base sm:text-lg" : "h-8 text-sm",
          )}
        />
        {value ? (
          <button
            type="button"
            aria-label="清空搜索词"
            onClick={() => {
              onChange("");
              setOpen(true);
              setHighlight(-1);
              inputRef.current?.focus();
            }}
            className="rounded-full p-1.5 text-faint transition hover:bg-panel-2 hover:text-ink"
          >
            <X size={size === "hero" ? 18 : 14} />
          </button>
        ) : null}
        <button
          type="submit"
          className={cn("ch-btn ch-btn-primary", size === "hero" ? "h-11 px-6" : "h-8 min-h-0 px-3 text-xs")}
        >
          {size === "hero" ? (submitLabel ?? "搜索") : <Search size={14} aria-hidden="true" />}
          {size === "hero" ? null : <span className="sr-only">搜索</span>}
        </button>
      </form>

      {showDropdown ? (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-xl border border-line bg-panel shadow-[var(--shadow-lift)]">
          <ul id={listId} role="listbox" className="ch-scroll-thin max-h-80 overflow-auto py-1">
            {items.map((item, index) => (
              <li key={`${item.kind}:${item.text}`} role="option" aria-selected={index === highlight}>
                <button
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    selectItem(item.text);
                  }}
                  onMouseEnter={() => setHighlight(index)}
                  className={cn(
                    "flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition",
                    index === highlight ? "bg-brand-soft text-brand" : "text-ink-2 hover:bg-panel-2",
                  )}
                >
                  {item.kind === "recent" ? (
                    <Clock size={14} className="shrink-0 text-faint" aria-hidden="true" />
                  ) : item.kind === "hot" ? (
                    <Flame size={14} className="shrink-0 text-amber" aria-hidden="true" />
                  ) : (
                    <Search size={14} className="shrink-0 text-faint" aria-hidden="true" />
                  )}
                  <span className="truncate">{item.text}</span>
                  {item.kind === "recent" ? <span className="ml-auto text-[11px] text-faint">最近</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
