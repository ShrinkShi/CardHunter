"use client";

import { Link } from "@/components/AppLink";
import { ChevronDown, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { OfferLine } from "@/components/OfferLine";
import { SearchInput } from "@/components/SearchInput";
import { ShopStatusBadge } from "@/components/badges";
import { assetUrl, loadClientSearch } from "@/lib/client/search-client";
import { cn, formatPrice, formatShortDate } from "@/lib/format";
import { DELIVERY_LABELS, DELIVERY_FILTER_ORDER, PLATFORM_LABELS } from "@/lib/labels";
import type { SearchEngine } from "@/lib/search/engine";
import {
  buildSearchHref,
  buildSearchParams,
  hasActiveFilters,
  parseSearchState,
  toSearchRequest,
  type SearchState,
} from "@/lib/search/params";
import type { ProductHit, SearchFacets, SearchResult, SearchSort, SearchType, ShopHit } from "@/lib/search/types";
import type { Dataset } from "@/lib/types";

interface Option {
  id: string;
  name: string;
}

const EMPTY_STATE: SearchState = {
  q: "",
  type: "all",
  category: "",
  shop: "",
  stock: "",
  delivery: "",
  priceMin: "",
  priceMax: "",
  sort: "relevance",
  page: 1,
  shopPage: 1,
};

function sanitizePriceInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 8);
  return cleaned;
}

type LoadMode = "replace" | "moreProducts" | "moreShops";

/**
 * 搜索页（浏览器端检索）。
 *
 * 静态导出（GitHub Pages）没有服务端 API，因此数据集以 /search-dataset.json 静态文件提供：
 * 浏览器加载一次后在本机构建索引（createSearchEngine），搜索 / 筛选 / 排序 / 分页全部在本地完成；
 * 状态同步到 URL，浏览器前进 / 后退可还原。
 */
export function SearchExperience() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<SearchState>(EMPTY_STATE);
  const [queryInput, setQueryInput] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [products, setProducts] = useState<ProductHit[]>([]);
  const [shops, setShops] = useState<ShopHit[]>([]);
  const [dataset, setDataset] = useState<Dataset | null>(null);

  const engineRef = useRef<SearchEngine | null>(null);
  const lastRequestedKey = useRef<string | null>(null);

  const runSearch = useCallback((next: SearchState, mode: LoadMode) => {
    const engine = engineRef.current;
    if (!engine) return;
    const res = engine.search(toSearchRequest(next));
    setResult(res);
    if (mode === "replace") {
      setProducts(res.products);
      setShops(res.shops);
    } else if (mode === "moreProducts") {
      setProducts((prev) => [...prev, ...res.products]);
    } else {
      setShops((prev) => [...prev, ...res.shops]);
    }
  }, []);

  // 首次加载：静态数据集 → 浏览器端引擎 → 从 URL 还原状态并搜索
  useEffect(() => {
    let cancelled = false;
    loadClientSearch()
      .then(({ dataset: loadedDataset, engine }) => {
        if (cancelled) return;
        engineRef.current = engine;
        setDataset(loadedDataset);
        const initial = parseSearchState(new URLSearchParams(window.location.search));
        lastRequestedKey.current = buildSearchParams(initial).toString();
        setState(initial);
        setQueryInput(initial.q);
        runSearch(initial, "replace");
        setReady(true);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "加载搜索数据失败");
      });
    return () => {
      cancelled = true;
    };
  }, [runSearch]);

  // 状态变化 → 同步 URL → 本地搜索（无需网络请求）
  useEffect(() => {
    if (!ready) return;
    const key = buildSearchParams(state).toString();
    if (key === lastRequestedKey.current) return;
    lastRequestedKey.current = key;
    window.history.replaceState(null, "", assetUrl(buildSearchHref(state)));
    runSearch(state, "replace");
  }, [state, ready, runSearch]);

  // 浏览器前进 / 后退时从 URL 还原状态
  useEffect(() => {
    const onPopState = () => {
      const next = parseSearchState(new URLSearchParams(window.location.search));
      lastRequestedKey.current = buildSearchParams(next).toString();
      setQueryInput(next.q);
      setState(next);
      runSearch(next, "replace");
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [runSearch]);

  const update = useCallback((patch: Partial<SearchState>) => {
    setState((prev) => ({ ...prev, page: 1, shopPage: 1, ...patch }));
  }, []);

  const submitQuery = useCallback(
    (raw: string) => {
      const q = raw.trim();
      setQueryInput(q);
      update({ q });
    },
    [update],
  );

  const clearFilters = useCallback(() => {
    setState((prev) => ({
      ...prev,
      category: "",
      shop: "",
      stock: "",
      delivery: "",
      priceMin: "",
      priceMax: "",
      page: 1,
      shopPage: 1,
    }));
  }, []);

  const loadMoreProducts = () => {
    if (!result) return;
    runSearch({ ...state, page: result.productPage + 1 }, "moreProducts");
  };

  const loadMoreShops = () => {
    if (!result) return;
    runSearch({ ...state, shopPage: result.shopPage + 1 }, "moreShops");
  };

  const shopOptions = useMemo<Option[]>(
    () => (dataset ? dataset.shops.map((shop) => ({ id: shop.id, name: shop.name })) : []),
    [dataset],
  );
  const categoryOptions = useMemo<Array<Option & { shortName: string }>>(
    () => (dataset ? dataset.categories.map((category) => ({ id: category.id, name: category.name, shortName: category.shortName })) : []),
    [dataset],
  );
  const hotKeywords = useMemo(() => dataset?.aliases.hotKeywords ?? [], [dataset]);

  const hasFilters = hasActiveFilters(state);
  const tabs: Array<{ key: SearchType; label: string; count: number }> = result
    ? [
        { key: "all", label: "全部", count: result.counts.products + result.counts.shops },
        { key: "product", label: "商品", count: result.counts.products },
        { key: "shop", label: "卡网", count: result.counts.shops },
      ]
    : [];

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (state.category) {
      const name = categoryOptions.find((category) => category.id === state.category)?.name ?? state.category;
      chips.push({ key: "category", label: `品类：${name}`, onRemove: () => update({ category: "" }) });
    }
    if (state.shop) {
      const name = shopOptions.find((shop) => shop.id === state.shop)?.name ?? state.shop;
      chips.push({ key: "shop", label: `卡网：${name}`, onRemove: () => update({ shop: "" }) });
    }
    if (state.stock === "in") {
      chips.push({ key: "stock", label: "仅看有货", onRemove: () => update({ stock: "" }) });
    }
    if (state.delivery) {
      chips.push({
        key: "delivery",
        label: `交付：${DELIVERY_LABELS[state.delivery]}`,
        onRemove: () => update({ delivery: "" }),
      });
    }
    if (state.priceMin || state.priceMax) {
      chips.push({
        key: "price",
        label: `价格：${state.priceMin ? `¥${state.priceMin}` : "不限"} – ${state.priceMax ? `¥${state.priceMax}` : "不限"}`,
        onRemove: () => update({ priceMin: "", priceMax: "" }),
      });
    }
    return chips;
  }, [state.category, state.shop, state.stock, state.delivery, state.priceMin, state.priceMax, categoryOptions, shopOptions, update]);

  if (!ready || !result) {
    return (
      <main className="ch-shell pb-16 pt-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="ch-kicker">搜索</p>
          <h1 className="ch-display mt-2 text-2xl text-ink sm:text-3xl">搜索卡网商品与店铺</h1>
          <p className="mt-2 text-center text-sm text-muted">
            支持商品名、品牌、别名与卡网名，中英文混搜。例如：ChatGPT Plus、奈飞会员、API 中转、星河发卡。
          </p>
          <div className="ch-card mx-auto mt-8 max-w-md p-6 text-sm text-muted">
            {error ? (
              <span role="alert" className="text-danger">
                加载搜索数据失败：{error}。请检查网络后刷新页面重试。
              </span>
            ) : (
              "正在加载搜索数据…"
            )}
          </div>
        </div>
      </main>
    );
  }

  const showProducts = state.type !== "shop";
  const showShops = state.type !== "product";
  const hasAnyResults = result.counts.products > 0 || result.counts.shops > 0;
  const activeFilterCount = activeChips.length;
  const loading = false;

  return (
    <main className="ch-shell pb-16 pt-8">
      <div className="mx-auto max-w-3xl">
        <p className="ch-kicker text-center">搜索</p>
        <h1 className="ch-display mt-2 text-center text-2xl text-ink sm:text-3xl">
          {state.q ? <>“{state.q}” 的搜索结果</> : "搜索卡网商品与店铺"}
        </h1>
        <p className="mt-2 text-center text-sm text-muted">
          支持商品名、品牌、别名与卡网名，中英文混搜。例如：ChatGPT Plus、奈飞会员、API 中转、星河发卡。
        </p>
        <div className="mt-5">
          <SearchInput
            value={queryInput}
            onChange={(value) => {
              setQueryInput(value);
              // 输入即搜：状态变化后立即在浏览器端检索并同步 URL
              update({ q: value.trim() });
            }}
            onSubmit={submitQuery}
            size="hero"
            hotKeywords={hotKeywords}
            showSuggestions
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {hotKeywords.slice(0, 6).map((keyword) => (
            <button key={keyword} type="button" className="ch-chip" onClick={() => submitQuery(keyword)}>
              {keyword}
            </button>
          ))}
        </div>
      </div>

      {/* 结果类型页签 */}
      <div className="mt-8 flex items-center justify-between gap-3 border-b border-line">
        <div role="tablist" aria-label="结果类型" className="flex items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={state.type === tab.key}
              onClick={() => update({ type: tab.key })}
              className={cn(
                "-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition",
                state.type === tab.key
                  ? "border-brand text-brand"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              {tab.label}
              <span className="ch-mono ml-1 text-xs opacity-70">{tab.count}</span>
            </button>
          ))}
        </div>
        <span className="hidden text-xs text-faint sm:inline">结果实时来自本地检索索引</span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* 桌面端筛选栏 */}
        <aside className="hidden lg:block">
          <div className="ch-card sticky top-24 p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <SlidersHorizontal size={14} aria-hidden="true" />
                筛选
              </h2>
              {hasFilters ? (
                <button type="button" onClick={clearFilters} className="text-xs text-brand hover:underline">
                  清除全部
                </button>
              ) : null}
            </div>
            <div className="mt-4">
              <FilterPanel
                state={state}
                facets={result.facets}
                categoryOptions={categoryOptions}
                shopOptions={shopOptions}
                update={update}
                idPrefix="desktop"
              />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          {/* 移动端筛选 */}
          <details className="mb-4 lg:hidden">
            <summary className="ch-btn ch-btn-ghost w-full list-none justify-between [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal size={14} aria-hidden="true" />
                筛选条件{activeFilterCount > 0 ? `（已选 ${activeFilterCount} 项）` : ""}
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </summary>
            <div className="ch-card mt-2 p-4">
              <FilterPanel
                state={state}
                facets={result.facets}
                categoryOptions={categoryOptions}
                shopOptions={shopOptions}
                update={update}
                idPrefix="mobile"
              />
              {hasFilters ? (
                <button type="button" onClick={clearFilters} className="ch-btn ch-btn-ghost mt-4 w-full">
                  <RotateCcw size={14} aria-hidden="true" />
                  清除全部筛选
                </button>
              ) : null}
            </div>
          </details>

          {/* 已选筛选条件 */}
          {activeChips.length > 0 ? (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-faint">已选：</span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="ch-chip ch-chip-active"
                  aria-label={`移除筛选：${chip.label}`}
                >
                  {chip.label}
                  <span aria-hidden="true">×</span>
                </button>
              ))}
              <button type="button" onClick={clearFilters} className="text-xs text-brand hover:underline">
                清除全部
              </button>
            </div>
          ) : null}

          {/* 结果概况 + 排序 */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted" role="status" aria-live="polite">
              {loading ? (
                <span className="text-brand">正在搜索…</span>
              ) : (
                <>
                  {state.q ? (
                    <>
                      搜索 <span className="font-semibold text-ink">“{state.q}”</span>：
                    </>
                  ) : null}
                  找到 <span className="ch-mono font-semibold text-ink">{result.counts.products}</span> 款商品、
                  <span className="ch-mono font-semibold text-ink">{result.counts.shops}</span> 家卡网
                  {result.tookMs >= 0 ? <span className="ml-2 text-xs text-faint">耗时 {result.tookMs} ms</span> : null}
                </>
              )}
            </p>
            <label className="flex items-center gap-2 text-xs text-muted">
              排序
              <select
                className="ch-select h-9 min-h-0 w-auto"
                value={state.sort}
                onChange={(event) => update({ sort: event.target.value as SearchSort })}
                aria-label="排序方式"
              >
                <option value="relevance">相关度优先</option>
                <option value="price_asc">价格从低到高</option>
                <option value="price_desc">价格从高到低</option>
                <option value="offers">报价最多</option>
                <option value="updated">最近更新</option>
              </select>
            </label>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-danger"
            >
              <span>搜索失败：{error}</span>
              <button type="button" onClick={() => void runSearch(state, "replace")} className="font-semibold underline">
                重试
              </button>
            </div>
          ) : null}

          <div className={cn("transition-opacity", loading && "opacity-60")} aria-busy={loading}>
            {!hasAnyResults && !loading ? (
              <div className="ch-card mt-4 p-8 text-center">
                <h2 className="ch-display text-xl text-ink">没有找到匹配的结果</h2>
                <p className="mt-2 text-sm text-muted">试试更短的关键词，或者放宽筛选条件。</p>
                {result.suggestions.length > 0 ? (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {result.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        className="ch-chip"
                        onClick={() => submitQuery(suggestion)}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                ) : null}
                {hasFilters ? (
                  <button type="button" onClick={clearFilters} className="ch-btn ch-btn-ghost mt-5">
                    <RotateCcw size={14} aria-hidden="true" />
                    清除全部筛选
                  </button>
                ) : null}
              </div>
            ) : null}

            {showProducts && products.length > 0 ? (
              <section aria-labelledby="products-heading" className="mt-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="products-heading" className="ch-display text-xl text-ink">
                    商品
                    <span className="ch-mono ml-2 text-sm font-normal text-faint">{result.counts.products}</span>
                  </h2>
                  <span className="text-xs text-faint">按商品聚合 · 最多展示 3 条报价</span>
                </div>
                <div className="mt-3 grid gap-3">
                  {products.map((hit) => (
                    <ProductHitCard key={hit.product.id} hit={hit} />
                  ))}
                </div>
                {products.length < result.totalProducts ? (
                  <div className="mt-4 text-center">
                    <button type="button" className="ch-btn ch-btn-ghost" onClick={loadMoreProducts} disabled={loading}>
                      {loading ? "加载中…" : `加载更多商品（${products.length} / ${result.totalProducts}）`}
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {showShops && shops.length > 0 ? (
              <section aria-labelledby="shops-heading" className="mt-8">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="shops-heading" className="ch-display text-xl text-ink">
                    卡网
                    <span className="ch-mono ml-2 text-sm font-normal text-faint">{result.counts.shops}</span>
                  </h2>
                  <span className="text-xs text-faint">按卡网聚合 · 显示匹配报价示例</span>
                </div>
                <div className="mt-3 grid gap-3 xl:grid-cols-2">
                  {shops.map((hit) => (
                    <ShopHitCard key={hit.shop.id} hit={hit} />
                  ))}
                </div>
                {shops.length < result.totalShops ? (
                  <div className="mt-4 text-center">
                    <button type="button" className="ch-btn ch-btn-ghost" onClick={loadMoreShops} disabled={loading}>
                      {loading ? "加载中…" : `加载更多卡网（${shops.length} / ${result.totalShops}）`}
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}
          </div>

          {result.isDemo ? (
            <p className="mt-8 text-center text-xs text-faint">
              当前为演示数据集：店铺为虚构名称，域名使用 .example 后缀，价格与库存不代表任何真实卡网。
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// 筛选面板
// ---------------------------------------------------------------------------

function FilterPanel({
  state,
  facets,
  categoryOptions,
  shopOptions,
  update,
  idPrefix,
}: {
  state: SearchState;
  facets: SearchFacets;
  categoryOptions: Array<Option & { shortName: string }>;
  shopOptions: Option[];
  update: (patch: Partial<SearchState>) => void;
  idPrefix: string;
}) {
  const totalCategoryCount = facets.categories.reduce((sum, bucket) => sum + bucket.count, 0);
  const shopCount = (id: string) => facets.shops.find((bucket) => bucket.id === id)?.count ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="ch-kicker">品类</h3>
        <ul className="mt-2 space-y-0.5">
          <li>
            <button
              type="button"
              onClick={() => update({ category: "" })}
              aria-pressed={!state.category}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition",
                !state.category ? "bg-brand-soft font-semibold text-brand" : "text-ink-2 hover:bg-panel-2",
              )}
            >
              <span>全部品类</span>
              <span className="ch-mono text-xs opacity-70">{totalCategoryCount}</span>
            </button>
          </li>
          {categoryOptions.map((category) => {
            const count = facets.categories.find((bucket) => bucket.id === category.id)?.count ?? 0;
            const active = state.category === category.id;
            const disabled = count === 0 && !active;
            return (
              <li key={category.id}>
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={active}
                  onClick={() => update({ category: active ? "" : category.id })}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition",
                    active ? "bg-brand-soft font-semibold text-brand" : "text-ink-2 hover:bg-panel-2",
                    disabled && "cursor-not-allowed opacity-40",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <CategoryIcon id={category.id} size={13} className="shrink-0" />
                    <span className="truncate">{category.name}</span>
                  </span>
                  <span className="ch-mono text-xs opacity-70">{count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="ch-kicker">卡网</h3>
        <select
          className="ch-select mt-2"
          value={state.shop}
          onChange={(event) => update({ shop: event.target.value })}
          aria-label="按卡网筛选"
          id={`${idPrefix}-shop`}
        >
          <option value="">全部卡网</option>
          {shopOptions.map((shop) => (
            <option key={shop.id} value={shop.id}>
              {shop.name}（{shopCount(shop.id)}）
            </option>
          ))}
        </select>
      </div>

      <div>
        <h3 className="ch-kicker">交付方式</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DELIVERY_FILTER_ORDER.map((delivery) => {
            const count = facets.deliveries.find((bucket) => bucket.id === delivery)?.count ?? 0;
            if (count === 0 && state.delivery !== delivery) return null;
            const active = state.delivery === delivery;
            return (
              <button
                key={delivery}
                type="button"
                aria-pressed={active}
                onClick={() => update({ delivery: active ? "" : delivery })}
                className={cn("ch-chip", active && "ch-chip-active")}
              >
                {DELIVERY_LABELS[delivery]}
                <span className="ch-mono text-[10px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="ch-kicker">价格区间（元）</h3>
        <div className="mt-2 flex items-center gap-2">
          <input
            className="ch-input"
            inputMode="decimal"
            placeholder="最低"
            value={state.priceMin}
            onChange={(event) => update({ priceMin: sanitizePriceInput(event.target.value) })}
            aria-label="最低价格"
            id={`${idPrefix}-price-min`}
          />
          <span className="text-faint">–</span>
          <input
            className="ch-input"
            inputMode="decimal"
            placeholder="最高"
            value={state.priceMax}
            onChange={(event) => update({ priceMax: sanitizePriceInput(event.target.value) })}
            aria-label="最高价格"
            id={`${idPrefix}-price-max`}
          />
        </div>
        {facets.price ? (
          <p className="mt-1.5 text-[11px] text-faint">
            当前结果价格范围 {formatPrice(facets.price.min)} – {formatPrice(facets.price.max)}
          </p>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-2">
        <input
          type="checkbox"
          checked={state.stock === "in"}
          onChange={(event) => update({ stock: event.target.checked ? "in" : "" })}
          className="h-4 w-4 accent-[var(--brand)]"
        />
        仅看有货（含有货与库存紧张）
      </label>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 结果卡片
// ---------------------------------------------------------------------------

function ProductHitCard({ hit }: { hit: ProductHit }) {
  const { product, category, offers } = hit;
  return (
    <article className="ch-card ch-card-hover p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="ch-badge ch-badge-muted">
              <CategoryIcon id={category.id} size={12} />
              {category.shortName}
            </span>
            {product.tags.includes("热门") ? <span className="ch-badge ch-badge-warn">热门</span> : null}
            {product.brand ? <span className="text-xs text-faint">{product.brand}</span> : null}
          </div>
          <h3 className="ch-display mt-2 text-lg text-ink sm:text-xl">
            <Link href={`/products/${product.id}`} className="transition hover:text-brand">
              {product.name}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-1 text-sm text-muted">{product.description}</p>
        </div>
        <div className="shrink-0 sm:text-right">
          <div className="ch-mono text-2xl font-bold leading-none text-ink">
            {formatPrice(hit.minPrice)}
            <span className="ml-1 text-xs font-normal text-muted">起</span>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            {hit.offerCount} 条报价 · {hit.shopCount} 家卡网
          </p>
          <p className="mt-0.5 text-[11px] text-faint">
            {hit.priceBasis === "in_stock" ? "有货最低价" : "暂无有货报价，展示全部最低价"}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-1.5">
        {offers.map((offerHit) => (
          <OfferLine key={offerHit.offer.id} hit={offerHit} />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-faint">更新于 {formatShortDate(hit.updatedAt)}</span>
        <Link
          href={`/products/${product.id}`}
          className="ch-btn ch-btn-ghost h-8 min-h-0 px-3 text-xs"
        >
          查看全部 {hit.offerCount} 条报价 →
        </Link>
      </div>
    </article>
  );
}

function ShopHitCard({ hit }: { hit: ShopHit }) {
  const { shop } = hit;
  return (
    <article className="ch-card ch-card-hover flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="ch-display text-lg leading-snug text-ink">
            <Link href={`/shops/${shop.id}`} className="transition hover:text-brand">
              {shop.name}
            </Link>
          </h3>
          <p className="ch-mono mt-0.5 truncate text-xs text-faint">{shop.domain}</p>
        </div>
        <ShopStatusBadge status={shop.status} />
      </div>

      <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{shop.description}</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="ch-badge ch-badge-muted">{PLATFORM_LABELS[shop.platform]}</span>
        {hit.categories.slice(0, 3).map((category) => (
          <span key={category.id} className="ch-badge ch-badge-muted">
            {category.shortName}
          </span>
        ))}
      </div>

      <dl className="mt-3 grid grid-cols-4 gap-2 rounded-lg border border-line/70 bg-panel-2 px-3 py-2 text-center">
        <div>
          <dt className="text-[11px] text-faint">商品</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{hit.productCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">报价</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{hit.offerCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">有货</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{hit.inStockCount}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-faint">最低</dt>
          <dd className="ch-mono text-sm font-semibold text-ink">{formatPrice(hit.minPrice)}</dd>
        </div>
      </dl>

      {hit.matchedOfferCount > 0 ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-xs text-faint">与当前搜索匹配 {hit.matchedOfferCount} 条报价</p>
          {hit.topOffers.map((offerHit) => (
            <OfferLine key={offerHit.offer.id} hit={offerHit} showShop={false} />
          ))}
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs text-faint">
        <span>最近核验 {formatShortDate(shop.lastCheckedAt)}</span>
        <Link href={`/shops/${shop.id}`} className="font-semibold text-brand transition hover:text-brand-2">
          查看店铺 →
        </Link>
      </div>
    </article>
  );
}
