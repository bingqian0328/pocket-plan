import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { MAX_EXPENSE_BATCH, draftTotal, mergeExpenseBatch, prepareExpenseBatch, validateExpenseDraft, writeCloudExpenseBatch, type ExpenseDraft } from "../lib/expense-batch.ts";
import type { Category } from "../lib/model.ts";

const categories: Category[] = [{ id: "food", name: "Food", icon: "Utensils", color: "#FFC107", budget: 0 }, { id: "custom", name: "Custom category", icon: "Gift", color: "#F9E076", budget: 0 }];
const day = "2026-12-06";
const createdAt = "2026-12-06T08:00:00.000Z";
const draft = (id: string, overrides: Partial<ExpenseDraft> = {}): ExpenseDraft => ({ id, amount: "12.50", note: " Morning coffee ", categoryId: "food", date: day, ...overrides });

test("Batch preparation preserves individual categories/dates and exact integer amounts", () => {
  const drafts = [draft("one"), draft("two", { amount: "70.00", date: "2026-12-05", categoryId: "custom" }), draft("three", { amount: "45.20" })];
  const rows = prepareExpenseBatch(drafts, categories, day, createdAt);
  assert.equal(draftTotal(drafts), 12770);
  assert.deepEqual(rows.map(row => row.amount), [1250, 7000, 4520]);
  assert.deepEqual(rows.map(row => row.date), [day, "2026-12-05", day]);
  assert.equal(rows[1].categoryId, "custom");
  assert.equal(rows[0].note, "Morning coffee");
  assert.ok(rows.every(row => row.createdAt === createdAt));
  assert.equal(drafts[0].note, " Morning coffee ");
});

test("Invalid rows block review: no zero/negative/overprecise money, future dates or missing categories", () => {
  for (const overrides of [{ amount: "" }, { amount: "0" }, { amount: "-1" }, { amount: "1.234" }, { amount: "10000000000" }, { note: " " }, { note: "x".repeat(161) }, { date: "2026-02-30" }, { date: "2026-12-07" }, { categoryId: "removed" }]) {
    assert.ok(Object.keys(validateExpenseDraft(draft("one", overrides), categories, day)).length);
    assert.throws(() => prepareExpenseBatch([draft("valid"), draft("invalid", overrides)], categories, day, createdAt), /Expense 2:/);
  }
  assert.equal(draftTotal([draft("one", { amount: "0.10" }), draft("two", { amount: "0.20" }), draft("bad", { amount: "invalid" })]), 30);
});

test("Batch size, duplicate IDs and invalid timestamps are rejected", () => {
  assert.throws(() => prepareExpenseBatch([], categories, day, createdAt), /between 1 and 50/);
  const rows = Array.from({ length: MAX_EXPENSE_BATCH }, (_, index) => draft(String(index)));
  assert.equal(prepareExpenseBatch(rows, categories, day, createdAt).length, MAX_EXPENSE_BATCH);
  assert.throws(() => prepareExpenseBatch([...rows, draft("extra")], categories, day, createdAt), /between 1 and 50/);
  assert.throws(() => prepareExpenseBatch([draft("same"), draft("same")], categories, day, createdAt), /own ID/);
  assert.throws(() => prepareExpenseBatch([draft("one")], categories, day, "invalid"), /timestamp/);
});

test("Retry merges the same records without duplicating existing expenses or mutating inputs", () => {
  const existing = prepareExpenseBatch([draft("existing", { amount: "1" })], categories, day, createdAt);
  const incoming = prepareExpenseBatch([draft("one"), draft("two")], categories, day, createdAt);
  const saved = mergeExpenseBatch(existing, incoming);
  assert.deepEqual(mergeExpenseBatch(saved, incoming), saved);
  assert.equal(saved.length, 3);
  assert.equal(existing.length, 1);
  assert.deepEqual(saved[0], existing[0]);
});

test("Cloud batch uses one real SDK request with an array payload and owner-bound rows", async () => {
  const requests: { url: string; body: unknown; resolution: string | null }[] = [];
  const client = createClient("https://batch-test.supabase.co", "public-test-key", { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: async (input, init) => {
    requests.push({ url: String(input), body: JSON.parse(String(init?.body)), resolution: new Headers(init?.headers).get("Prefer") });
    return new Response(null, { status: 201 });
  } } });
  const rows = prepareExpenseBatch([draft("one"), draft("two")], categories, day, createdAt);
  await writeCloudExpenseBatch(rows, "owner-a", (payload, options) => client.from("expenses").upsert(payload, options));
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /rest\/v1\/expenses\?on_conflict=id/);
  assert.match(requests[0].resolution ?? "", /resolution=merge-duplicates/);
  const body = requests[0].body as Record<string, unknown>[];
  assert.equal(body.length, 2);
  assert.ok(body.every(row => row.user_id === "owner-a" && row.amount === 1250 && row.category_id === "food"));
});

test("A cloud failure retains the original batch; retry after an ambiguous commit does not duplicate", async () => {
  const rows = prepareExpenseBatch([draft("one"), draft("two")], categories, day, createdAt);
  const database = new Map();
  let calls = 0;
  const write = async (payload: Record<string, unknown>[]) => {
    calls++;
    payload.forEach(row => database.set(row.id, row));
    if (calls === 1) throw new Error("Response lost after commit");
    return { error: null };
  };
  await assert.rejects(writeCloudExpenseBatch(rows, "owner", write), /Response lost/);
  await writeCloudExpenseBatch(rows, "owner", write);
  assert.equal(database.size, 2);
  assert.equal(calls, 2);
  await assert.rejects(writeCloudExpenseBatch(rows, "owner", async () => ({ error: { message: "Invalid category" } })), /Invalid category/);
  assert.equal(rows.length, 2);
});
