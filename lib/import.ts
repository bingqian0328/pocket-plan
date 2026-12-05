import { validDate, type Data } from "./model.ts";

const LIMIT = 999999999999;
const text = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const amount = (value: unknown, min = 0) => typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= LIMIT;
const color = (value: unknown) => typeof value === "string" && /^#[a-f\d]{6}$/i.test(value);
const uuid = (value: unknown) => typeof value === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);

/** Validate before review, then give every imported record a new owner-independent ID. */
export function prepareImport(raw: string, newId = () => crypto.randomUUID()): Data {
  if (new TextEncoder().encode(raw).length > 5_000_000) throw new Error("Choose a backup smaller than 5 MB.");
  const backup = JSON.parse(raw);
  if (backup?.version !== 1 || !["local", "cloud"].includes(backup.mode) || !backup.data) throw new Error("Choose a Pocket Plan device or cloud backup. Sample data cannot be imported.");
  const d = backup.data as Data;
  for (const kind of ["categories", "expenses", "assets", "goals"] as const) {
    if (!Array.isArray(d[kind]) || d[kind].length > 20000) throw new Error("Invalid backup records.");
    const ids = new Set<string>();
    for (const row of d[kind]) {
      if (!row || !uuid(row.id) || ids.has(row.id)) throw new Error("Invalid or duplicate record IDs.");
      ids.add(row.id);
    }
  }
  if (!d.categories.length || !d.settings || !amount(d.settings.monthlyBudget) || !amount(d.settings.monthlyIncome)) throw new Error("Invalid monthly plan.");
  const names = new Set<string>();
  for (const c of d.categories) {
    if (!text(c.name, 60) || !color(c.color) || !text(c.icon, 60) || !amount(c.budget) || names.has(c.name.toLowerCase())) throw new Error("Invalid or duplicate categories.");
    names.add(c.name.toLowerCase());
  }
  const categories = new Map(d.categories.map(c => [c.id, newId()]));
  const assets = new Map(d.assets.map(a => [a.id, newId()]));
  for (const e of d.expenses) {
    if (!amount(e.amount, 1) || !text(e.note, 160) || !categories.has(e.categoryId) || !validDate(e.date) || !text(e.createdAt, 40) || !Number.isFinite(Date.parse(e.createdAt))) throw new Error("Invalid expense or missing category.");
  }
  for (const a of d.assets) {
    if (!text(a.name, 80) || !["Cash & savings", "Stocks & ETFs", "Crypto", "Other"].includes(a.type) || !amount(a.value) || (a.currency !== undefined && !["MYR", "USD"].includes(a.currency))) throw new Error("Invalid asset.");
  }
  for (const g of d.goals) {
    if (!text(g.name, 80) || !amount(g.target, 1) || !amount(g.saved) || !color(g.color) || (g.deadline !== "" && !validDate(g.deadline)) || ![undefined, "manual", "net_worth", "assets"].includes(g.source)) throw new Error("Invalid goal.");
    if (g.source === "assets" && (!Array.isArray(g.assetIds) || g.assetIds.length < 1 || g.assetIds.length > 100 || new Set(g.assetIds).size !== g.assetIds.length || g.assetIds.some(id => !assets.has(id)))) throw new Error("A goal links to a missing or duplicate asset. Repair its link before exporting.");
  }
  return {
    categories: d.categories.map(c => ({ id: categories.get(c.id)!, name: c.name, color: c.color, icon: c.icon, budget: c.budget })),
    assets: d.assets.map(a => ({ id: assets.get(a.id)!, name: a.name, type: a.type, value: a.value, currency: a.currency ?? "MYR" })),
    expenses: d.expenses.map(e => ({ id: newId(), categoryId: categories.get(e.categoryId)!, amount: e.amount, note: e.note, date: e.date, createdAt: e.createdAt })),
    goals: d.goals.map(g => ({ id: newId(), name: g.name, target: g.target, saved: g.saved, color: g.color, deadline: g.deadline, source: g.source ?? "manual", assetIds: g.source === "assets" ? g.assetIds!.map(id => assets.get(id)!) : [] })),
    settings: { monthlyBudget: d.settings.monthlyBudget, monthlyIncome: d.settings.monthlyIncome },
  };
}
