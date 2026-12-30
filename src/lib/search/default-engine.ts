/**
 * 默认检索引擎（Node / 服务端）：使用仓库数据集 src/data 的单例引擎。
 *
 * 浏览器端（GitHub Pages 静态导出）请使用 src/lib/client/search-client.ts：
 * 它从 /search-dataset.json 加载数据集后调用 createSearchEngine(dataset)，不依赖本文件。
 */
import { dataset } from "@/lib/data";
import { createSearchEngine, type SearchEngine } from "./engine";
import type { SearchRequest, SearchResult } from "./types";

let defaultEngine: SearchEngine | null = null;

export function getDefaultEngine(): SearchEngine {
  if (!defaultEngine) defaultEngine = createSearchEngine(dataset);
  return defaultEngine;
}

export function search(request: SearchRequest, options?: { now?: number }): SearchResult {
  return getDefaultEngine().search(request, options);
}

export function suggest(query: string, limit = 8): string[] {
  return getDefaultEngine().suggest(query, limit);
}
