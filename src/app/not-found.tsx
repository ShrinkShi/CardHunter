import { Link } from "@/components/AppLink";

export default function NotFound() {
  return (
    <main className="ch-shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="ch-kicker">404</p>
      <h1 className="ch-display mt-2 text-3xl text-ink sm:text-4xl">这个页面不存在</h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted">
        链接可能已经失效，或者商品 / 卡网已从数据集中移除。回到首页重新搜索，或者去卡网大全看看。
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="ch-btn ch-btn-primary">
          回到首页
        </Link>
        <Link href="/search" className="ch-btn ch-btn-ghost">
          去搜索
        </Link>
        <Link href="/shops" className="ch-btn ch-btn-ghost">
          卡网大全
        </Link>
      </div>
    </main>
  );
}
