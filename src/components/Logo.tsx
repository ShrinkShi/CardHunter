import { Link } from "@/components/AppLink";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="var(--brand)" />
      <circle cx="20" cy="20" r="11" stroke="var(--brand-ink)" strokeWidth="1.8" opacity="0.9" />
      <path
        d="M20 4.5v8M20 27.5v8M4.5 20h8M27.5 20h8"
        stroke="var(--brand-ink)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="14" y="15.2" width="12" height="9.6" rx="2" fill="var(--brand-ink)" />
      <path d="M14 18.4h12" stroke="var(--brand)" strokeWidth="1.5" />
    </svg>
  );
}

export function Logo({ withLink = true, className = "" }: { withLink?: boolean; className?: string }) {
  const content = (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-8 w-8" />
      <span className="ch-display text-[1.08rem] leading-none text-ink">CardHunter</span>
      <span className="hidden text-[11px] leading-none text-faint sm:inline">卡网搜索</span>
    </span>
  );
  if (!withLink) return content;
  return (
    <Link href="/" aria-label="CardHunter 首页" className="shrink-0">
      {content}
    </Link>
  );
}
