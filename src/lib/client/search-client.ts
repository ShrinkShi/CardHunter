/**
 * 浏览器端检索：从静态文件 /search-dataset.json 加载数据集并构建引擎。
 *
 * - GitHub Pages 静态导出（basePath=/CardHunter）与本地 / Node 部署共用同一份代码；
 * - 数据集由 scripts/build-static-data.ts 在 predev / prebuild 时从 src/data 生成；
 * - 引擎（src/lib/search/engine.ts）是纯函数实现，不依赖 Node API，可直接在浏览器运行。
 */
import { createSearchEngine, type SearchEngine } from "@/lib/search/engine";
import type { Dataset } from "@/lib/types";

/** 静态导出时由 next.config 注入的 basePath（如 "/CardHunter"）；本地 / Node 部署为空串。 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function assetUrl(path: string): string {
  return `${BASE_PATH}${path}`;
}

export interface ClientSearch {
  dataset: Dataset;
  engine: SearchEngine;
}

let clientSearchPromise: Promise<ClientSearch> | null = null;

/** 加载静态数据集并构建浏览器端检索引擎（整个页面生命周期只加载一次；失败后允许重试）。 */
export function loadClientSearch(): Promise<ClientSearch> {
  if (!clientSearchPromise) {
    clientSearchPromise = fetch(assetUrl("/search-dataset.json"), { cache: "force-cache" })
      .then((res) => {
        if (!res.ok) throw new Error(`加载搜索数据失败（HTTP ${res.status}）`);
        return res.json() as Promise<Dataset>;
      })
      .then((dataset) => ({ dataset, engine: createSearchEngine(dataset) }))
      .catch((error: unknown) => {
        clientSearchPromise = null;
        throw error;
      });
  }
  return clientSearchPromise;
}

/** 只取引擎（输入联想用）。 */
export function getClientEngine(): Promise<SearchEngine> {
  return loadClientSearch().then((loaded) => loaded.engine);
}
