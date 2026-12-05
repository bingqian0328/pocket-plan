export type Category = { id: string; name: string; color: string; icon: string; budget: number };
export type Expense = { id: string; amount: number; categoryId: string; note: string; date: string; createdAt: string };
export type GoalSource = "manual" | "net_worth" | "assets";
export type Goal = { id: string; name: string; target: number; saved: number; deadline: string; color: string; source?: GoalSource; assetIds?: string[] };
// Value is integer minor units of the original currency; legacy records are MYR.
export type Asset = { id: string; name: string; type: "Cash & savings" | "Stocks & ETFs" | "Crypto" | "Other"; value: number; currency?: "MYR" | "USD" };
export type Settings = { monthlyBudget: number; monthlyIncome: number };
export type Data = { categories: Category[]; expenses: Expense[]; goals: Goal[]; assets: Asset[]; settings: Settings };
export type RecordKind = "categories" | "expenses" | "goals" | "assets";
export type Period = "Daily" | "Weekly" | "Monthly" | "Yearly";
export const TIMEZONE = "Asia/Kuala_Lumpur";
export const CATEGORY_DEFAULTS = [
  ["Monthly subscriptions", "#a09beb", "Repeat", 25000],
  ["Necessities", "#75a0cb", "House", 180000],
  ["Food and beverages", "#e7ac72", "Utensils", 100000],
  ["Petrol", "#7bbba9", "Fuel", 35000],
  ["Gifts/treats", "#d497ba", "Gift", 30000],
  ["Travels", "#83bacb", "Plane", 60000],
  ["Personal spendings (wants)", "#a9bb7b", "ShoppingBag", 50000],
] as const;
export function today() { return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
export function money(cents: number, decimals = 2) { return new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(cents / 100); }
export function toCents(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) throw new Error("Enter a positive amount with up to 2 decimal places.");
  const [whole, decimal = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(decimal.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents) || cents > 999999999999) throw new Error("That amount is too large.");
  return cents;
}
export const percent = (value: number, total: number) => total > 0 ? Math.round(value / total * 100) : 0;
export function dateObject(date: string) { return new Date(date + "T12:00:00Z"); }
export function dateString(date: Date) { return date.toISOString().slice(0, 10); }
export function validDate(value: string) { const d = dateObject(value); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(d.getTime()) && dateString(d) === value; }
export function addDays(date: string, amount: number) { const d = dateObject(date); d.setUTCDate(d.getUTCDate() + amount); return dateString(d); }
export function range(period: Period, anchor: string): [string, string] {
  const d = dateObject(anchor), year = d.getUTCFullYear(), month = d.getUTCMonth();
  if (period === "Daily") return [anchor, anchor];
  if (period === "Weekly") { const start = addDays(anchor, -((d.getUTCDay() + 6) % 7)); return [start, addDays(start, 6)]; }
  if (period === "Monthly") return [dateString(new Date(Date.UTC(year, month, 1, 12))), dateString(new Date(Date.UTC(year, month + 1, 0, 12)))];
  return [`${year}-01-01`, `${year}-12-31`];
}
export function movePeriod(period: Period, anchor: string, direction: number) {
  if (period === "Daily" || period === "Weekly") return addDays(anchor, direction * (period === "Weekly" ? 7 : 1));
  const d = dateObject(anchor); d.setUTCDate(1);
  if (period === "Monthly") d.setUTCMonth(d.getUTCMonth() + direction); else d.setUTCFullYear(d.getUTCFullYear() + direction);
  return dateString(d);
}
export function inPeriod(expenses: Expense[], period: Period, anchor: string) { const [a, b] = range(period, anchor); return expenses.filter(e => e.date >= a && e.date <= b); }
export const sum = (expenses: Expense[]) => expenses.reduce((n, e) => n + e.amount, 0);
export function periodLabel(period: Period, anchor: string) {
  const d = dateObject(anchor);
  if (period === "Yearly") return String(d.getUTCFullYear());
  if (period === "Monthly") return d.toLocaleDateString("en-MY", { month: "long", year: "numeric", timeZone: "UTC" });
  if (period === "Daily") return d.toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const [start, end] = range(period, anchor);
  return `${dateObject(start).toLocaleDateString("en-MY", { day: "numeric", month: "short", timeZone: "UTC" })} – ${dateObject(end).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
}
export function chartData(expenses: Expense[], period: Period, anchor: string, categories: Category[]) {
  const filtered = inPeriod(expenses, period, anchor);
  if (period === "Daily") return categories.map(c => ({ label: c.name.split(" ")[0], value: sum(filtered.filter(e => e.categoryId === c.id)) }));
  const [start, end] = range(period, anchor);
  if (period === "Yearly") return Array.from({ length: 12 }, (_, i) => ({ label: new Date(2026, i).toLocaleDateString("en", { month: "short" }), value: sum(filtered.filter(e => Number(e.date.slice(5, 7)) === i + 1)) }));
  const count = Math.round((dateObject(end).getTime() - dateObject(start).getTime()) / 86400000) + 1;
  return Array.from({ length: count }, (_, i) => ({ label: period === "Weekly" ? dateObject(addDays(start, i)).toLocaleDateString("en", { weekday: "short", timeZone: "UTC" }) : String(i + 1), value: sum(filtered.filter(e => e.date === addDays(start, i))) }));
}
export function emptyData(): Data { return { categories: CATEGORY_DEFAULTS.map(([name, color, icon, budget]) => ({ id: crypto.randomUUID(), name, color, icon, budget })), expenses: [], goals: [], assets: [], settings: { monthlyBudget: 500000, monthlyIncome: 0 } }; }
export function demoData(): Data {
  const data = emptyData();
  const anchor = today();
  const notes = [["Spotify", "Netflix", "iCloud+"], ["Groceries", "Electricity", "Home essentials"], ["Morning coffee", "Lunch at the usual", "Dinner with friends", "Nasi lemak"], ["Petrol top-up"], ["A little birthday treat"], ["Weekend getaway"], ["New running shoes", "Bookshop finds"]];
  for (let i = 0; i < 130; i++) {
    const day = addDays(anchor, -i);
    const cats = i % 5 === 0 ? [2, 1, 3] : i % 9 === 0 ? [2, 6] : [2];
    if (day.endsWith("-01")) cats.push(0);
    if (i % 23 === 0) cats.push(4);
    if (i % 47 === 0) cats.push(5);
    cats.forEach((index, j) => {
      const category = data.categories[index];
      const amounts = [1990, 4520, 1650, 7000, 8500, 28500, 12900];
      data.expenses.push({ id: crypto.randomUUID(), categoryId: category.id, amount: amounts[index] + ((i * 71) % 2200), note: notes[index][i % notes[index].length], date: day, createdAt: `${day}T${String(9 + j * 4).padStart(2, "0")}:00:00Z` });
    });
  }
  data.goals = [
    { id: crypto.randomUUID(), name: "Emergency fund", target: 3000000, saved: 1850000, deadline: addDays(anchor, 220), color: "#8db89e" },
    { id: crypto.randomUUID(), name: "Japan, here I come", target: 1200000, saved: 480000, deadline: addDays(anchor, 170), color: "#aaa2d9" },
    { id: crypto.randomUUID(), name: "My first RM 100k", target: 10000000, saved: 6350000, deadline: addDays(anchor, 500), color: "#d7ac72" },
  ];
  data.assets = [
    { id: crypto.randomUUID(), name: "Savings account", type: "Cash & savings", value: 4200000 },
    { id: crypto.randomUUID(), name: "Long-term investments", type: "Stocks & ETFs", value: 2850000 },
    { id: crypto.randomUUID(), name: "Crypto holdings", type: "Crypto", value: 950000 },
  ];
  data.settings.monthlyIncome = 1000000;
  return data;
}
export function csv(expenses: Expense[], categories: Category[]) {
  const escape = (s: string) => '"' + (/^[=+\-@\t\r]/.test(s) ? "'" : "") + s.replaceAll('"', '""') + '"';
  return ["Date,Description,Category,Amount (MYR)", ...expenses.map(e => [escape(e.date), escape(e.note), escape(categories.find(c => c.id === e.categoryId)?.name ?? "Unknown"), (e.amount / 100).toFixed(2)].join(","))].join("\r\n");
}
