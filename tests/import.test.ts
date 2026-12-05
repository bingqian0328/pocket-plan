import test from "node:test";
import assert from "node:assert/strict";
import { prepareImport } from "../lib/import.ts";
import { emptyData } from "../lib/model.ts";

function backup() {
  const data = emptyData();
  const asset = { id: crypto.randomUUID(), name: "Test USD", type: "Cash & savings" as const, currency: "USD" as const, value: 12345 };
  data.assets.push(asset);
  data.expenses.push({ id: crypto.randomUUID(), categoryId: data.categories[0].id, amount: 123, note: "Test expense", date: "2026-01-01", createdAt: "2026-01-01T12:00:00Z" });
  data.goals.push({ id: crypto.randomUUID(), name: "Test goal", target: 10000, saved: 123, deadline: "", color: "#FFC107", source: "assets", assetIds: [asset.id] });
  return { version: 1, mode: "local", data };
}
test("Backup import remaps every ID and relationship while preserving native money", () => {
  const original = backup(); const snapshot = JSON.stringify(original);
  const result = prepareImport(snapshot);
  assert.notEqual(result.assets[0].id, original.data.assets[0].id);
  assert.equal(result.assets[0].currency, "USD"); assert.equal(result.assets[0].value, 12345);
  assert.equal(result.expenses[0].categoryId, result.categories[0].id);
  assert.equal(result.goals[0].assetIds?.[0], result.assets[0].id);
  assert.equal(result.goals[0].saved, 123);
  assert.equal(JSON.stringify(original), snapshot);
});
test("Backup import rejects demo, duplicates, invalid money and missing links", () => {
  const demo = backup(); demo.mode = "demo"; assert.throws(() => prepareImport(JSON.stringify(demo)));
  const duplicate = backup(); duplicate.data.assets.push(duplicate.data.assets[0]); assert.throws(() => prepareImport(JSON.stringify(duplicate)));
  const money = backup(); money.data.assets[0].value = 1.5; assert.throws(() => prepareImport(JSON.stringify(money)));
  const link = backup(); link.data.assets = []; assert.throws(() => prepareImport(JSON.stringify(link)));
  const category = backup(); category.data.expenses[0].categoryId = crypto.randomUUID(); assert.throws(() => prepareImport(JSON.stringify(category)));
});
