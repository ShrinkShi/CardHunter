# 部署

CardHunter 是一个标准的 Next.js 16 应用：`npm run build` 生成静态页面（首页、商品页、卡网页、指南等）与 3 个动态 API 路由（`/api/search`、`/api/suggest`、`/api/overview`），`npm run start` 启动 Node 服务。没有数据库、没有必填环境变量。

> 数据是仓库内的 JSON（`src/data/`）与 `data/history/`：**商品页的价格走势在构建期读取**，因此重新采集 / 导入数据后需要重新构建（或重启开发服务）才能看到变化。检索 API 在请求时读取已打包的数据，不需要重新构建即可随重启生效（数据文件变化后需重新 `npm run build`）。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | 站点绝对地址，用于 metadata、sitemap、robots、JSON-LD；部署时改成正式域名（不以 `/` 结尾） |
| `NEXT_TELEMETRY_DISABLED` | — | 设为 `1` 可关闭 Next.js 遥测 |

## 方式一：Node 直接部署

```bash
# 需要 Node.js ≥ 20.9（推荐 24）
npm ci
NEXT_PUBLIC_SITE_URL=https://your.domain npm run build
NEXT_PUBLIC_SITE_URL=https://your.domain npm run start   # 默认 3000 端口，可用 -- -p 8080 指定
```

进程守护示例（pm2）：

```bash
npm i -g pm2
NEXT_PUBLIC_SITE_URL=https://your.domain pm2 start npm --name cardhunter -- run start
pm2 save
```

systemd 示例（`/etc/systemd/system/cardhunter.service`）：

```ini
[Unit]
Description=CardHunter
After=network.target

[Service]
WorkingDirectory=/srv/cardhunter
Environment=NODE_ENV=production
Environment=NEXT_PUBLIC_SITE_URL=https://your.domain
ExecStart=/usr/bin/npm run start
Restart=always

[Install]
WantedBy=multi-user.target
```

Nginx / Caddy 反向代理到 `127.0.0.1:3000` 即可；`/api/*` 走动态请求，其余页面可直接缓存。

## 方式二：Docker

仓库根目录提供 `Dockerfile`（Node 24 Alpine，多阶段构建）与 `.dockerignore`：

```bash
docker build -t cardhunter .
docker run --rm -p 3000:3000 \
  -e NEXT_PUBLIC_SITE_URL=https://your.domain \
  cardhunter
```

- 镜像内已包含 `data/`（价格历史等构建期数据）与 `.next` 产物；
- **重新采集数据后需要重新 `docker build`**（商品页是构建期生成的静态页面）；
- `Dockerfile` 未在本仓库的开发环境中实际执行过（开发机没有 Docker），如遇到问题请以 `npm run build && npm run start` 的 Node 方式为准，或参考 `docs/DEVELOPMENT.md` 的故障排查。

## 方式三：Vercel

1. 在 Vercel 导入本仓库，Framework Preset 选择 Next.js；
2. Build Command：`npm run build`；Output：Next.js 默认；
3. 环境变量：`NEXT_PUBLIC_SITE_URL=https://your.domain`；
4. 部署即可（无数据库 / 无外部服务依赖）。

注意：

- Vercel 上商品页 / 卡网页是构建期静态页面，价格历史在构建时读取 `data/history/`；要更新数据，需要在本地或 CI 重新采集、提交数据后再触发部署；
- 采集脚本（`npm run collect:all`）不要放到 Vercel 的构建命令里（构建环境不保证能访问各卡网站点，且会让构建变慢）；建议本地或 CI 执行后提交 `src/data/`、`data/feeds/`、`data/history/`。

## 方式四：GitHub Pages（静态导出，推荐公开演示）

GitHub Pages 只能托管静态文件，因此提供了 `output: "export"` 的构建路径：

```bash
npm run build:pages     # 产物在 out/；basePath=/CardHunter，站点=https://<user>.github.io/CardHunter
```

`scripts/build-pages.mjs` 做了这些事：

1. 生成 `public/search-dataset.json`（`scripts/build-static-data.mjs`，浏览器端检索数据，约 600 KB）；
2. 临时把 `src/app/api` 改名为 `src/app/_api`（下划线目录不参与路由）—— 静态导出不支持动态 Route Handler；
3. 以 `GITHUB_PAGES=true NEXT_PUBLIC_BASE_PATH=/CardHunter NEXT_PUBLIC_SEARCH_PATH=/search/ NEXT_PUBLIC_SITE_URL=https://shrinkshi.github.io/CardHunter` 运行 `next build`；
4. 无论成功失败都恢复 `src/app/api`，并在 `out/` 写入 `.nojekyll`（防止 Jekyll 忽略 `_next/`）。

**与 Node 部署的差异**

| | Node 部署（`npm run build && npm run start`） | GitHub Pages 静态导出 |
| --- | --- | --- |
| 页面 | SSR / SSG | 全部预渲染为静态 HTML |
| 搜索 | 浏览器端检索（同左） + `/api/search` 等路由供外部调用 | 仅浏览器端检索：首次加载 `/search-dataset.json` 后在本地建索引，输入 / 筛选 / 排序全部本地完成 |
| `/api/search`、`/api/suggest`、`/api/overview` | 可用 | 不可用（静态托管没有服务端） |
| `/search?q=`、`/shops?category=` 的 SEO 元信息 | 可按查询词生成 | 固定为通用标题（静态页） |

**自动部署**：`.github/workflows/deploy-pages.yml` 在 push 到 `main` 或手动触发（workflow_dispatch）时运行 `npm ci` → `npm run build:pages` → 上传 `out/` → 部署。首次使用需在仓库 **Settings → Pages → Build and deployment → Source 选择 “GitHub Actions”**（也可以用 `gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow` 开启）。

**本地预览静态导出**：需要把 `out/` 挂载在 `/CardHunter/` 路径下才能匹配 basePath，例如：

```bash
mkdir -p /tmp/pages/CardHunter && cp -r out/. /tmp/pages/CardHunter/
python -m http.server 4173 --directory /tmp/pages
# 打开 http://127.0.0.1:4173/CardHunter/
```

**自定义域名 / 仓库名不是 CardHunter**：构建时覆盖环境变量 `PAGES_BASE_PATH=/你的仓库名 PAGES_SITE_URL=https://你的域名 npm run build:pages`；仓库名与路径不一致时 basePath 必须等于站点子路径。

## 定时采集（GitHub Actions）

仓库内置了 `.github/workflows/collect.yml`：**手动触发**（Actions → collect-prices → Run workflow）会依次执行 `collect:all` → `import:feed` → `data:validate` → `audit:prices --strict` → `npm test`，并用 `peter-evans/create-pull-request` 自动创建 / 更新 PR（分支 `collect/prices`），合并前可审查价格变化。

如需**每天自动**采集：编辑 workflow，取消 `schedule:` 三行注释（默认每天 10:17 北京时间）。启用前请确认各来源站点允许程序访问、并接受偶发的采集失败（失败时不会产生 PR）。

```yaml
name: collect-prices
on:
  schedule:
    - cron: "17 2 * * *"      # 每天 10:17（北京时间）
  workflow_dispatch:
permissions:
  contents: write
jobs:
  collect:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm ci
      - run: npm run collect:all
      - run: for f in data/feeds/*.json; do npm run import:feed -- "$f"; done
      - run: npm run data:validate && npm test
      - run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add src/data data/feeds data/history
          git diff --cached --quiet || (git commit -m "chore: 每日采集快照" && git push)
```

- 采集频率请保持克制（每天 1–2 次足够），遵守目标站点条款与 robots；
- 某些站点可能屏蔽 GitHub Actions 的出口 IP，失败时可在 `config/collector-sources.json` 里临时 `enabled: false`。

## 上线前检查清单

- [ ] `npm test`、`npm run lint`、`npm run typecheck`、`npm run build` 全部通过；
- [ ] `npm run data:validate` 通过；
- [ ] `NEXT_PUBLIC_SITE_URL` 已设为正式域名；
- [ ] 抽查商品页「去原站」链接可打开、价格与更新时间合理；
- [ ] `npm run audit:prices -- --strict` 通过（无疑似误归类的最低价报价）；
- [ ] GitHub Pages：`npm run build:pages` 成功、`out/index.html` 与 `out/search-dataset.json` 存在、`out/.nojekyll` 存在；在 `/CardHunter/` 子路径下用浏览器确认搜索可用；
- [ ] 打开 `/status` 数据看板确认卡网、来源与快照数符合预期；
- [ ] 页脚与指南页的「数据说明 / 风险边界」符合你的运营口径；
- [ ] 如需开源，添加 `LICENSE` 文件（当前仓库未声明许可证）。
