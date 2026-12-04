import test from "node:test";
import assert from "node:assert/strict";
import { readAllUserRows, type PageRequest } from "../lib/cloud.ts";

test("settings load using user_id because that table has no id column", async () => {
  const result = await readAllUserRows("settings", "owner", async request => {
    assert.equal(request.orderColumn, "user_id");
    assert.equal(request.userId, "owner");
    return { data: [{ user_id: "owner", monthly_budget: 500000 }], error: null };
  });
  assert.equal(result[0].monthly_budget, 500000);
});

test("cloud pagination includes expenses beyond the default 1,000-row limit", async () => {
  const rows = Array.from({ length: 1003 }, (_, id) => ({ id, amount: 100 }));
  const requests: PageRequest[] = [];
  const result = await readAllUserRows("expenses", "owner", async request => {
    requests.push(request);
    return { data: rows.slice(request.from, request.to + 1), error: null };
  });
  assert.equal(result.length, 1003);
  assert.equal(new Set(result.map(row => row.id)).size, 1003);
  assert.deepEqual(requests.map(r => [r.from, r.to]), [[0, 999], [1000, 1999]]);
  assert.ok(requests.every(r => r.orderColumn === "id" && r.userId === "owner"));
});

test("a failed cloud page rejects instead of returning misleading partial totals", async () => {
  await assert.rejects(readAllUserRows("expenses", "owner", async request => {
    if (request.from === 0) return { data: Array.from({ length: 1000 }, (_, id) => ({ id })), error: null };
    return { data: null, error: { message: "Connection interrupted" } };
  }), /Connection interrupted/);
});

test("empty cloud tables terminate and null responses fail clearly", async () => {
  assert.deepEqual(await readAllUserRows("assets", "owner", async () => ({ data: [], error: null })), []);
  await assert.rejects(readAllUserRows("assets", "owner", async () => ({ data: null, error: null })), /No data returned/);
});
