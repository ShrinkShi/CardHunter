import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildDailyPricePoints,
  shanghaiDay,
  summarizePriceHistory,
  type ShopHistory,
} from "../src/lib/history";

const NOW = Date.parse("2026-12-30T12:00:00.000Z");

const historyA: ShopHistory = {
  shopId: "shop-a",
  shopName: "A 卡网",
  snapshots: [
    { at: "2026-12-27T02:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 120, stockStatus: "in_stock" }] },
    { at: "2026-12-28T02:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 110, stockStatus: "in_stock" }] },
    { at: "2026-12-29T02:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 130, stockStatus: "out_of_stock" }] },
  ],
};

const historyB: ShopHistory = {
  shopId: "shop-b",
  shopName: "B 卡网",
  snapshots: [
    {
      at: "2026-12-28T03:00:00.000Z",
      offers: [
        { productId: "p1", title: "P1", price: 100, stockStatus: "low_stock" },
        { productId: "p2", title: "P2", price: 50, stockStatus: "in_stock" },
      ],
    },
    { at: "2026-12-28T15:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 95, stockStatus: "in_stock" }] },
    { at: "2026-12-29T17:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 105, stockStatus: "in_stock" }] },
  ],
};

test("shanghaiDay：按北京时间自然日分桶", () => {
  assert.equal(shanghaiDay(Date.parse("2026-12-29T17:00:00.000Z")), "2026-12-30");
  assert.equal(shanghaiDay(Date.parse("2026-12-29T15:59:00.000Z")), "2026-12-29");
  assert.equal(shanghaiDay(Date.parse("2026-12-27T02:00:00.000Z")), "2026-12-27");
});

test("buildDailyPricePoints：跨店铺取每日有货最低价，忽略缺货，同日取最新快照", () => {
  const points = buildDailyPricePoints([historyA, historyB], "p1", { days: 30, now: NOW });
  assert.deepEqual(
    points.map((point) => ({ at: point.at, min: point.minPrice, max: point.maxPrice, shops: point.shopCount })),
    [
      { at: "2026-12-27", min: 120, max: 120, shops: 1 },
      { at: "2026-12-28", min: 95, max: 110, shops: 2 },
      { at: "2026-12-30", min: 105, max: 105, shops: 1 },
    ],
  );
});

test("buildDailyPricePoints：时间窗口过滤旧快照", () => {
  const points = buildDailyPricePoints([historyA, historyB], "p1", { days: 2, now: NOW });
  assert.deepEqual(
    points.map((point) => [point.at, point.minPrice]),
    [
      ["2026-12-28", 95],
      ["2026-12-30", 105],
    ],
  );
});

test("buildDailyPricePoints：只出现在部分店铺快照中的商品", () => {
  const points = buildDailyPricePoints([historyA, historyB], "p2", { days: 30, now: NOW });
  assert.deepEqual(
    points.map((point) => [point.at, point.minPrice, point.shopCount]),
    [["2026-12-28", 50, 1]],
  );
  assert.deepEqual(buildDailyPricePoints([historyA, historyB], "missing", { days: 30, now: NOW }), []);
});

test("summarizePriceHistory：历史最低 / 最高 / 首次对比", () => {
  const points = buildDailyPricePoints([historyA, historyB], "p1", { days: 30, now: NOW });
  const summary = summarizePriceHistory(points);
  assert.deepEqual(summary, {
    lowest: 95,
    highest: 120,
    first: 120,
    latest: 105,
    changePct: -12.5,
    pointCount: 3,
  });
});

test("summarizePriceHistory：空序列返回 null", () => {
  assert.deepEqual(summarizePriceHistory([]), {
    lowest: null,
    highest: null,
    first: null,
    latest: null,
    changePct: null,
    pointCount: 0,
  });
});

test("buildDailyPricePoints：同一天所有快照都缺货时不生成价格点", () => {
  const onlyOut: ShopHistory = {
    shopId: "shop-c",
    shopName: "C 卡网",
    snapshots: [
      { at: "2026-12-29T02:00:00.000Z", offers: [{ productId: "p1", title: "P1", price: 60, stockStatus: "out_of_stock" }] },
    ],
  };
  assert.deepEqual(buildDailyPricePoints([onlyOut], "p1", { days: 30, now: NOW }), []);
});
