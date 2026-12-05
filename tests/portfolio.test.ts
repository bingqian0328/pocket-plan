import test from "node:test";
import assert from "node:assert/strict";
import { addValuations, assetMyrValue, convertUsdCents, goalSourceLabel, goalValue, parseExchangeRate, portfolioMyrValue, type ExchangeRate } from "../lib/portfolio.ts";
import { decodeAsset, decodeGoal, encodeRecord } from "../lib/cloud-records.ts";
import type { Asset, Goal } from "../lib/model.ts";

const rate: ExchangeRate = { base: "USD", quote: "MYR", rate: 4.375, date: "2026-12-04", checkedAt: "2026-12-05T04:00:00Z" };
const myr: Asset = { id: "myr", name: "Local savings", type: "Cash & savings", value: 100000 };
const usd: Asset = { id: "usd", name: "Dollar savings", type: "Cash & savings", value: 10001, currency: "USD" };
const goal: Goal = { id: "goal", name: "Target", target: 1000000, saved: 25000, deadline: "", color: "#FFC107" };

test("USD conversion rounds half-up to integer sen without changing the native balance", () => {
  assert.equal(convertUsdCents(10001, 4.375), 43754);
  assert.equal(convertUsdCents(1, 4.5), 5);
  assert.equal(convertUsdCents(100, 4.123456), 412);
  assert.equal(convertUsdCents(100000000000, 1e-10), 10);
  assert.equal(convertUsdCents(999999999999, 4.375), 4374999999996);
  assert.equal(usd.value, 10001);
  assert.equal(portfolioMyrValue([myr, usd], rate), 143754);
});

test("legacy MYR assets work offline and missing USD rates never become 1:1 or zero", () => {
  assert.equal(assetMyrValue(myr, null), 100000);
  assert.equal(portfolioMyrValue([myr], null), 100000);
  assert.equal(assetMyrValue(usd, null), null);
  assert.equal(portfolioMyrValue([myr, usd], null), null);
  assert.equal(assetMyrValue({ ...usd, value: 0 }, null), 0);
  assert.equal(portfolioMyrValue([], null), 0);
  assert.equal(addValuations([Number.MAX_SAFE_INTEGER, 1]), null);
  for (const invalid of [0, -1, NaN, Infinity, 10001]) assert.equal(convertUsdCents(100, invalid), null);
});

test("net-worth goals follow asset edits and exchange-rate changes without writing saved", () => {
  const linked = { ...goal, source: "net_worth" as const };
  assert.equal(goalValue(linked, [myr, usd], rate), 143754);
  assert.equal(goalValue(linked, [{ ...myr, value: 200000 }, usd], rate), 243754);
  assert.equal(goalValue(linked, [myr, usd], { ...rate, rate: 5 }), 150005);
  assert.equal(goalValue(goal, [myr, usd], null), 25000);
  assert.equal(linked.saved, 25000);
});

test("selected-asset goals include only linked assets and detect removed links", () => {
  const linked = { ...goal, source: "assets" as const, assetIds: ["myr"] };
  assert.equal(goalValue(linked, [myr, usd], null), 100000);
  assert.equal(goalValue({ ...linked, assetIds: ["usd"] }, [myr, usd], rate), 43754);
  assert.equal(goalValue({ ...linked, assetIds: ["myr", "usd", "usd"] }, [myr, usd], rate), 143754);
  assert.equal(goalValue(linked, [], rate), null);
  assert.equal(goalValue({ ...linked, assetIds: [] }, [myr], rate), null);
  assert.match(goalSourceLabel(linked, []), /removed/);
});

test("provider responses validate currency direction, date and numeric rate", () => {
  const now = new Date("2026-12-05T05:00:00Z");
  const body = { base: "USD", quote: "MYR", rate: 4.375, date: "2026-12-04" };
  assert.equal(parseExchangeRate(body, now).checkedAt, now.toISOString());
  for (const invalid of [null, {}, { ...body, base: "MYR" }, { ...body, quote: "USD" }, { ...body, rate: "4.375" }, { ...body, rate: 0 }, { ...body, rate: Infinity }, { ...body, date: "2026-12-06" }, { ...body, date: "2026-02-30" }]) {
    assert.throws(() => parseExchangeRate(invalid, now));
  }
});

test("cloud records preserve currencies and goal links while reading legacy records", () => {
  assert.equal(encodeRecord("assets", myr, "owner").currency, "MYR");
  assert.equal(encodeRecord("assets", usd, "owner").value, 10001);
  assert.equal(decodeAsset(encodeRecord("assets", usd, "owner")).currency, "USD");
  assert.equal(decodeAsset(myr).currency, "MYR");
  const linked = { ...goal, source: "assets" as const, assetIds: ["usd"] };
  const encoded = encodeRecord("goals", linked, "owner");
  assert.equal(encoded.progress_source, "assets");
  assert.deepEqual(encoded.linked_asset_ids, ["usd"]);
  assert.equal(encoded.assetIds, undefined);
  assert.deepEqual(decodeGoal(encoded), linked);
  assert.equal(decodeGoal(goal).source, "manual");
  assert.deepEqual(encodeRecord("goals", { ...linked, source: "manual" }, "owner").linked_asset_ids, []);
});
