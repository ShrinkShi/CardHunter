import { formatPrice } from "@/lib/format";
import type { PricePoint } from "@/lib/history";

/** 近 N 个采集日的"有货最低价"走势折线图（纯 SVG，服务端渲染）。 */
export function PriceSparkline({ points }: { points: PricePoint[] }) {
  if (points.length < 2) return null;

  const width = 640;
  const height = 150;
  const padX = 12;
  const padTop = 16;
  const padBottom = 20;
  const values = points.map((point) => point.minPrice);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = (width - padX * 2) / (points.length - 1);
  const yOf = (value: number) => padTop + (1 - (value - min) / span) * (height - padTop - padBottom);

  const coords = points.map((point, index) => ({ x: padX + index * stepX, y: yOf(point.minPrice), at: point.at }));
  const line = coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)} ${coord.y.toFixed(1)}`)
    .join(" ");
  const lastCoord = coords[coords.length - 1];
  const firstCoord = coords[0];
  const area = `${line} L${lastCoord.x.toFixed(1)} ${height - padBottom} L${firstCoord.x.toFixed(1)} ${height - padBottom} Z`;

  const ariaLabel = `近 ${points.length} 个采集日的有货最低价走势：从 ${formatPrice(values[0])} 到 ${formatPrice(
    values[values.length - 1],
  )}，最低 ${formatPrice(min)}，最高 ${formatPrice(max)}`;

  return (
    <figure className="min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
        <defs>
          <linearGradient id="ch-spark-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={yOf(min)}
          x2={width - padX}
          y2={yOf(min)}
          stroke="var(--line)"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <path d={area} fill="url(#ch-spark-fill)" />
        <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((coord, index) => (
          <circle
            key={coord.at}
            cx={coord.x}
            cy={coord.y}
            r={index === coords.length - 1 ? 3.6 : 2.2}
            fill="var(--brand)"
          />
        ))}
        <text x={padX} y={yOf(min) - 5} fontSize="10" fill="var(--faint)" fontFamily="var(--font-mono)">
          {formatPrice(min)}
        </text>
        <text
          x={width - padX}
          y={yOf(max) + 12}
          textAnchor="end"
          fontSize="10"
          fill="var(--faint)"
          fontFamily="var(--font-mono)"
        >
          {formatPrice(max)}
        </text>
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-faint">
        <span>{points[0].at}</span>
        <span>{points[points.length - 1].at}</span>
      </figcaption>
    </figure>
  );
}
