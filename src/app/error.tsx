"use client";

import { Link } from "@/components/AppLink";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="ch-shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="ch-kicker">出错了</p>
      <h1 className="ch-display mt-2 text-3xl text-ink">页面加载失败</h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted">
        搜索或页面渲染时发生了意外错误。可以重试一次；如果问题持续出现，请检查数据文件是否通过校验。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="ch-btn ch-btn-primary">
          重试
        </button>
        <Link href="/" className="ch-btn ch-btn-ghost">
          回到首页
        </Link>
      </div>
    </main>
  );
}
