/**
 * 浏览器交互冒烟测试（需要本机 Chrome 或 Edge，以及一个正在运行的服务）。
 *
 * 用法：
 *   npm run build && npm run start -- -p 3100
 *   npm run smoke:ui                       # 默认访问 http://127.0.0.1:3100
 *   SMOKE_BASE_URL=http://127.0.0.1:3000 npm run smoke:ui
 *   CHROME_PATH=/path/to/chrome npm run smoke:ui
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3100";
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

const executablePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!executablePath) {
  console.error("未找到 Chrome / Edge，请设置 CHROME_PATH 后重试。");
  process.exit(2);
}

const browser = await chromium.launch({ executablePath, headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "zh-CN" });
const page = await context.newPage();

const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(String(error)));

const checks = [];
function check(name, condition, detail = "") {
  const ok = Boolean(condition);
  checks.push({ name, ok });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function waitHydrated() {
  // SiteHeader 在客户端水合完成后会在 <html> 上设置 data-hydrated="true"
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true", null, { timeout: 20000 });
}

async function goto(path) {
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.locator("main").first().waitFor({ state: "visible", timeout: 15000 });
  await waitHydrated();
  await page.waitForTimeout(500);
}

try {
  // 1) 首页：输入联想 + 回车搜索
  await goto("/");
  check("首页标题包含 CardHunter", (await page.title()).includes("CardHunter"), await page.title());

  const heroInput = page.getByRole("combobox").first();
  await heroInput.click();
  await heroInput.fill("奈飞");
  await page.waitForTimeout(1500);
  const options = await page.locator('[role="option"]').allTextContents();
  check("首页输入联想出现 Netflix 相关项", options.some((text) => text.includes("Netflix")), options.join(" | "));

  await heroInput.press("Enter");
  await page.waitForURL(/\/search\/?\?q=/, { timeout: 15000 });
  await waitHydrated();
  await page
    .locator("section[aria-labelledby='products-heading']")
    .first()
    .waitFor({ state: "visible", timeout: 15000 })
    .catch(() => {});
  await page.waitForTimeout(900);
  check("回车后跳转到搜索页", page.url().includes("/search") && page.url().includes("q="), page.url());
  const searchBody = await page.locator("main").innerText();
  check("搜索页展示 Netflix 会员", searchBody.includes("Netflix 会员"));
  check("展示“有货最低价”口径", searchBody.includes("有货最低价"));

  // 2) 搜索页：修改关键词，客户端自动刷新结果并同步 URL
  const searchInput = page.getByRole("combobox").first();
  await searchInput.click();
  await searchInput.fill("百度网盘");
  await page.waitForTimeout(1400);
  check("输入后 URL 同步 q=百度网盘", decodeURIComponent(page.url()).includes("q=百度网盘"), page.url());
  const resultsText = await page.locator("section[aria-labelledby='products-heading']").innerText();
  check(
    "商品结果更新为百度网盘 SVIP 且不再含 Netflix",
    resultsText.includes("百度网盘 SVIP") && !resultsText.includes("Netflix"),
  );

  // 3) 筛选：仅看有货
  const stockCheckbox = page.locator('input[type="checkbox"]:visible').first();
  await stockCheckbox.check();
  await page.waitForTimeout(1000);
  check("仅看有货写入 URL", page.url().includes("stock=in"), page.url());
  const body3 = await page.locator("main").innerText();
  check("出现“已选：仅看有货”条件", body3.includes("仅看有货"));

  // 4) 排序：价格从低到高
  await page.getByLabel("排序方式").selectOption("price_asc");
  await page.waitForTimeout(1000);
  check("排序写入 URL", page.url().includes("sort=price_asc"), page.url());

  // 5) 清除筛选
  await page.getByRole("button", { name: "清除全部" }).first().click();
  await page.waitForTimeout(1000);
  check("清除筛选后 URL 不含 stock", !page.url().includes("stock=in"), page.url());

  // 6) 浏览模式 + 加载更多
  await goto("/search");
  const productCards = page.locator("section[aria-labelledby='products-heading'] article");
  const initialCards = await productCards.count();
  check("浏览模式初始展示 12 条商品", initialCards === 12, String(initialCards));
  const loadMore = page.getByRole("button", { name: /加载更多商品/ });
  if ((await loadMore.count()) > 0) {
    await loadMore.click();
    await page.waitForTimeout(1000);
    const after = await productCards.count();
    check("加载更多后商品数增加", after > initialCards, `${initialCards} -> ${after}`);
  } else {
    check("存在“加载更多商品”按钮", false);
  }

  // 7) 页签切换到卡网
  await page.getByRole("tab", { name: /卡网/ }).click();
  await page.waitForTimeout(1000);
  check("切换到卡网页签写入 URL", page.url().includes("type=shop"), page.url());
  const shopCards = await page.locator("section[aria-labelledby='shops-heading'] article").count();
  check("卡网结果有内容", shopCards > 0, String(shopCards));

  // 8) 主题切换
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.getByRole("button", { name: "切换浅色 / 深色主题" }).click();
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
  check("主题切换生效", themeBefore !== themeAfter, `${themeBefore} -> ${themeAfter}`);

  // 9) 商品页与店铺页
  await goto("/products/chatgpt-plus");
  check("商品页展示报价列表", (await page.locator("main").innerText()).includes("条报价，来自"));
  await goto("/shops/xinghe-faka");
  check("店铺页展示在售商品", (await page.locator("main").innerText()).includes("在售商品"));

  // 10) 无结果空态
  await goto("/search?q=zzzz%E4%B8%8D%E5%AD%98%E5%9C%A8");
  check("无结果空态提示", (await page.locator("main").innerText()).includes("没有找到匹配的结果"));

  check("浏览器控制台无错误", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" || "));
} finally {
  await browser.close();
}

const failed = checks.filter((item) => !item.ok);
console.log(`\n${failed.length === 0 ? "全部通过" : `失败 ${failed.length} 项`}：${checks.length - failed.length}/${checks.length}`);
process.exit(failed.length > 0 ? 1 : 0);
