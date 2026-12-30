/**
 * GitHub Pages 静态导出构建（output: "export"）。
 *
 * 步骤：
 *  1. 生成 public/search-dataset.json（浏览器端检索数据）；
 *  2. 临时把 src/app/api 改名为 src/app/_api —— 下划线目录不参与路由，
 *     因为静态导出不支持动态 Route Handler（/api/search 等仅 Node 部署可用）；
 *  3. 以 GITHUB_PAGES=true 运行 next build（next.config.ts 启用 output: export、basePath、trailingSlash）；
 *  4. 恢复 src/app/api；在 out/ 写入 .nojekyll（防止 GitHub Pages 的 Jekyll 忽略 _next 目录）。
 *
 * 用法：npm run build:pages（可用环境变量 PAGES_BASE_PATH / PAGES_SITE_URL 覆盖默认值）
 * 默认：basePath=/CardHunter，站点=https://shrinkshi.github.io/CardHunter
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_PATH = process.env.PAGES_BASE_PATH ?? "/CardHunter";
const SITE_URL = process.env.PAGES_SITE_URL ?? `https://shrinkshi.github.io${BASE_PATH}`;

const apiDir = resolve(ROOT, "src/app/api");
const apiDisabledDir = resolve(ROOT, "src/app/_api");

function run(command, args, env = {}) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });
  if (result.status !== 0) {
    throw new Error(`命令失败（exit ${result.status}）：${command} ${args.join(" ")}`);
  }
}

// 自愈：如果上一次构建中途被打断，先恢复被临时改名的 API 目录
if (!existsSync(apiDir) && existsSync(apiDisabledDir)) renameSync(apiDisabledDir, apiDir);

// 1) 浏览器端检索数据
run(process.execPath, [resolve(ROOT, "scripts/build-static-data.mjs")]);

// 2) 临时禁用 API 路由
let renamed = false;
if (existsSync(apiDir)) {
  if (existsSync(apiDisabledDir)) {
    console.error("✗ src/app/_api 已存在（可能是上次构建中断遗留），请先清理后再运行。");
    process.exit(1);
  }
  renameSync(apiDir, apiDisabledDir);
  renamed = true;
}

let exitCode = 0;
try {
  // 3) 静态导出构建
  run(process.execPath, [resolve(ROOT, "node_modules/next/dist/bin/next"), "build"], {
    GITHUB_PAGES: "true",
    NEXT_PUBLIC_BASE_PATH: BASE_PATH,
    NEXT_PUBLIC_SEARCH_PATH: "/search/",
    NEXT_PUBLIC_SITE_URL: SITE_URL,
  });
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  exitCode = 1;
} finally {
  // 4) 恢复 API 路由（无论构建成功与否）
  if (renamed && existsSync(apiDisabledDir)) renameSync(apiDisabledDir, apiDir);
}
if (exitCode !== 0) process.exit(exitCode);

// 5) GitHub Pages 需要 .nojekyll 才能正常提供 _next/ 下的资源
const outDir = resolve(ROOT, "out");
if (!existsSync(outDir)) {
  console.error("✗ 未找到 out/ 目录，静态导出可能失败。");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, ".nojekyll"), "", "utf8");

console.log(`\n✓ GitHub Pages 静态导出完成：out/（basePath=${BASE_PATH}，站点 ${SITE_URL}）`);
console.log("  本地预览：npx serve out 或 python -m http.server（需挂载在 basePath 路径下，见 docs/DEPLOYMENT.md）");
