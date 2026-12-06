import { toCents, validDate, type Category, type Expense } from "./model.ts";
import { encodeRecord } from "./cloud-records.ts";

export const MAX_EXPENSE_BATCH = 50;
export type ExpenseDraft = { id: string; amount: string; note: string; categoryId: string; date: string };
export type ExpenseErrors = Partial<Record<"amount" | "note" | "categoryId" | "date", string>>;

export function validateExpenseDraft(row: ExpenseDraft, categories: Category[], currentDate: string): ExpenseErrors {
  const errors: ExpenseErrors = {};
  try { if (toCents(row.amount) <= 0) errors.amount = "Enter an amount greater than zero."; }
  catch { errors.amount = "Enter a valid amount with up to 2 decimal places."; }
  if (!row.note.trim() || [...row.note.trim()].length > 160) errors.note = "Add a description of 1–160 characters.";
  if (!categories.some(category => category.id === row.categoryId)) errors.categoryId = "Choose an available category.";
  if (!validDate(row.date) || row.date > currentDate) errors.date = "Choose a valid date up to today.";
  return errors;
}

export function draftTotal(rows: ExpenseDraft[]): number {
  return rows.reduce((total, row) => {
    try { return total + toCents(row.amount); } catch { return total; }
  }, 0);
}

export function prepareExpenseBatch(rows: ExpenseDraft[], categories: Category[], currentDate: string, createdAt: string): Expense[] {
  if (!rows.length || rows.length > MAX_EXPENSE_BATCH) throw new Error(`Add between 1 and ${MAX_EXPENSE_BATCH} expenses.`);
  if (new Set(rows.map(row => row.id)).size !== rows.length || rows.some(row => !row.id)) throw new Error("Each expense must have its own ID.");
  if (!Number.isFinite(Date.parse(createdAt))) throw new Error("Invalid expense timestamp.");
  return rows.map((row, index) => {
    const errors = validateExpenseDraft(row, categories, currentDate);
    if (Object.keys(errors).length) throw new Error(`Expense ${index + 1}: ${Object.values(errors)[0]}`);
    return { id: row.id, amount: toCents(row.amount), note: row.note.trim(), categoryId: row.categoryId, date: row.date, createdAt };
  });
}

/** Stable IDs make a retry replace the same entries instead of adding duplicates. */
export function mergeExpenseBatch(existing: Expense[], incoming: Expense[]): Expense[] {
  const byId = new Map(existing.map(row => [row.id, row]));
  for (const row of incoming) byId.set(row.id, row);
  return [...byId.values()];
}

export async function writeCloudExpenseBatch(
  rows: Expense[], userId: string,
  write: (payload: Record<string, unknown>[], options: { onConflict: string }) => PromiseLike<{ error: { message: string } | null }>,
) {
  if (!userId || !rows.length || rows.length > MAX_EXPENSE_BATCH) throw new Error("Invalid expense batch.");
  // A single PostgREST request runs in one database transaction under existing RLS.
  const { error } = await write(rows.map(row => encodeRecord("expenses", row, userId)), { onConflict: "id" });
  if (error) throw new Error(error.message);
}
