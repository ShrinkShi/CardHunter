"use client";

import { useEffect, useMemo, useState } from "react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ShopCard } from "@/components/ShopCard";
import { cn } from "@/lib/format";
import type { ShopSummary } from "@/lib/data";
import type { Shop } from "@/lib/types";

interface CategoryOption {
  id: string;
  name: string;
  shortName: string;
}

export interface ShopItem {
  shop: Shop;
  summary: ShopSummary;
}

/**
 * 卡网大全的品类筛选（浏览器端）：静态导出下没有服务端 searchParams，
 * 因此由客户端读取 ?category= 并在本地过滤；切换品类时用 replaceState 同步 URL。
 */
export function ShopsDirectory({ items, categories }: { items: ShopItem[]; categories: CategoryOption[] }) {
  const [active, setActive] = useState("");

  useEffect(() => {
    const read = () => {
      const value = new URLSearchParams(window.location.search).get("category") ?? "";
      setActive(categories.some((category) => category.id === value) ? value : "");
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [categories]);

  const select = (categoryId: string) => {
    setActive(categoryId);
    const url = new URL(window.location.href);
    if (categoryId) url.searchParams.set("category", categoryId);
    else url.searchParams.delete("category");
    window.history.replaceState(null, "", url.toString());
  };

  const list = useMemo(
    () => items.filter((item) => !active || item.shop.categories.includes(active)),
    [items, active],
  );
  const activeName = categories.find((category) => category.id === active)?.name;

  return (
    <>
      <nav aria-label="按品类筛选卡网" className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => select("")} className={cn("ch-chip", !active && "ch-chip-active")}>
          全部品类
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => select(category.id)}
            className={cn("ch-chip", active === category.id && "ch-chip-active")}
          >
            <CategoryIcon id={category.id} size={12} />
            {category.shortName}
          </button>
        ))}
      </nav>

      <p className="mt-4 text-xs text-faint">
        共 {list.length} 家{active ? `（${activeName}）` : ""}
      </p>

      {list.length === 0 ? (
        <div className="ch-card mt-6 p-8 text-center text-sm text-muted">
          这个品类下暂时没有收录的卡网。
          <button type="button" onClick={() => select("")} className="ch-link ml-1">
            查看全部
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ shop, summary }) => (
            <ShopCard key={shop.id} shop={shop} summary={summary} />
          ))}
        </div>
      )}
    </>
  );
}
