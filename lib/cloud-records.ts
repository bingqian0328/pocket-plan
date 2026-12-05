import type { Asset, Category, Expense, Goal, RecordKind } from "./model.ts";
type Row = Category | Expense | Goal | Asset;

export function encodeRecord(kind: RecordKind, row: Row, userId: string): Record<string, unknown> {
  if (kind === "expenses") {
    const e = row as Expense;
    return { id: e.id, user_id: userId, amount: e.amount, category_id: e.categoryId, note: e.note, date: e.date, created_at: e.createdAt };
  }
  if (kind === "goals") {
    const g = row as Goal;
    return { id: g.id, user_id: userId, name: g.name, target: g.target, saved: g.saved, deadline: g.deadline || null, color: g.color, progress_source: g.source ?? "manual", linked_asset_ids: g.source === "assets" ? g.assetIds ?? [] : [] };
  }
  if (kind === "assets") {
    const a = row as Asset;
    return { id: a.id, user_id: userId, name: a.name, type: a.type, value: a.value, currency: a.currency ?? "MYR" };
  }
  return { ...row, user_id: userId };
}

export function decodeGoal(row: Record<string, unknown>): Goal {
  return { id: String(row.id), name: String(row.name), target: Number(row.target), saved: Number(row.saved), deadline: row.deadline ? String(row.deadline) : "", color: String(row.color), source: row.progress_source === "net_worth" || row.progress_source === "assets" ? row.progress_source : "manual", assetIds: Array.isArray(row.linked_asset_ids) ? row.linked_asset_ids.filter((id): id is string => typeof id === "string") : [] };
}

export function decodeAsset(row: Record<string, unknown>): Asset {
  return { id: String(row.id), name: String(row.name), type: row.type as Asset["type"], value: Number(row.value), currency: row.currency === "USD" ? "USD" : "MYR" };
}
