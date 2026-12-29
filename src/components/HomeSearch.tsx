"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SearchInput, rememberSearch } from "./SearchInput";

/** 首页大搜索框：提交后跳转到 /search?q=…。 */
export function HomeSearch({ hotKeywords }: { hotKeywords: string[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");

  const submit = (raw: string) => {
    const q = raw.trim();
    if (q) rememberSearch(q);
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  return (
    <div className="w-full">
      <SearchInput
        value={value}
        onChange={setValue}
        onSubmit={submit}
        size="hero"
        hotKeywords={hotKeywords}
        placeholder="搜商品、品牌或卡网，例如 ChatGPT Plus、奈飞会员、API 中转…"
      />
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs text-faint">大家在搜</span>
        {hotKeywords.slice(0, 8).map((keyword) => (
          <button key={keyword} type="button" onClick={() => submit(keyword)} className="ch-chip">
            {keyword}
          </button>
        ))}
      </div>
    </div>
  );
}
