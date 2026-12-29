import type { ReactNode } from "react";

export function SectionHeading({
  kicker,
  title,
  description,
  align = "left",
  action,
}: {
  kicker: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  action?: ReactNode;
}) {
  return (
    <div
      className={
        align === "center"
          ? "mx-auto max-w-2xl text-center"
          : "flex flex-wrap items-end justify-between gap-3"
      }
    >
      <div className={align === "center" ? "" : "min-w-0"}>
        <p className="ch-kicker">{kicker}</p>
        <h2 className="ch-display mt-2 text-2xl text-ink sm:text-[1.7rem]">{title}</h2>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
