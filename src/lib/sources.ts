/** 读取采集来源登记表（config/collector-sources.json），供数据看板等页面展示。 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export interface CollectorSourceInfo {
  id: string;
  name: string;
  baseUrl: string;
  platform: string;
  enabled?: boolean;
  note?: string;
}

let cachedSources: CollectorSourceInfo[] | null = null;

export function loadCollectorSources(): CollectorSourceInfo[] {
  if (cachedSources) return cachedSources;
  try {
    const raw = JSON.parse(
      readFileSync(resolve(process.cwd(), "config/collector-sources.json"), "utf8"),
    ) as { sources?: CollectorSourceInfo[] };
    cachedSources = Array.isArray(raw.sources) ? raw.sources : [];
  } catch {
    cachedSources = [];
  }
  return cachedSources;
}
