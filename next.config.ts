import type { NextConfig } from "next";

/**
 * GitHub Pages 部署使用静态导出（GITHUB_PAGES=true，见 scripts/build-pages.mjs）：
 * - output: "export"：产物为 out/ 下的纯静态文件；
 * - basePath：项目站点地址是 https://<user>.github.io/CardHunter/；
 * - trailingSlash：生成目录 + index.html，GitHub Pages 上更稳；
 * - 本地 / 普通 Node 部署不设置 GITHUB_PAGES，行为与之前一致（含 /api/* 路由）。
 */
const isPagesExport = process.env.GITHUB_PAGES === "true";
const basePath = isPagesExport ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "/CardHunter") : "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(isPagesExport
    ? {
        output: "export" as const,
        basePath,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
