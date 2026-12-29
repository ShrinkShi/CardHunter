/** 价格、时间等展示格式化（服务端与客户端行为一致，避免水合差异）。 */

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `¥${value.toFixed(2)}`;
}

export function formatPriceCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? `¥${value}` : `¥${value.toFixed(1)}`;
}

function partsInShanghai(iso: string): Intl.DateTimeFormatPart[] | null {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(time));
  } catch {
    return null;
  }
}

function pick(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((part) => part.type === type)?.value ?? "";
}

/** 2026-12-29 */
export function formatDate(iso: string): string {
  const parts = partsInShanghai(iso);
  if (!parts) return iso;
  return `${pick(parts, "year")}-${pick(parts, "month")}-${pick(parts, "day")}`;
}

/** 12-29 08:40（北京时间） */
export function formatShortDate(iso: string): string {
  const parts = partsInShanghai(iso);
  if (!parts) return iso;
  return `${pick(parts, "month")}-${pick(parts, "day")} ${pick(parts, "hour")}:${pick(parts, "minute")}`;
}

/** 2026-12-29 08:40 */
export function formatDateTime(iso: string): string {
  const parts = partsInShanghai(iso);
  if (!parts) return iso;
  return `${pick(parts, "year")}-${pick(parts, "month")}-${pick(parts, "day")} ${pick(parts, "hour")}:${pick(parts, "minute")}`;
}

/** 拼接 className，过滤假值。 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

/** 相对"现在"的时效说明（只在服务端/单次渲染里使用）。 */
export function freshnessLabel(iso: string, now = Date.now()): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "时间未知";
  const diff = now - time;
  if (diff < 0) return "刚刚更新";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} 分钟前更新`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前更新`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前更新`;
  return `${formatDate(iso)} 更新`;
}

/** 解析 ISO 时间为毫秒时间戳；非法值返回 0。 */
export function timeValue(iso: string | null | undefined): number {
  if (!iso) return 0;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? 0 : time;
}

/** 返回时间最晚的 ISO 字符串（按真实时间比较，兼容不同时区偏移与 Z 结尾）。 */
export function latestIso(values: Array<string | null | undefined>): string {
  let latest = "";
  let latestTime = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!value) continue;
    const time = timeValue(value);
    if (time > latestTime) {
      latestTime = time;
      latest = value;
    }
  }
  return latest;
}
