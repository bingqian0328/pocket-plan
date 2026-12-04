import test from "node:test";
import assert from "node:assert/strict";
import { addDays, chartData, csv, demoData, emptyData, inPeriod, movePeriod, percent, range, sum, toCents, today, validDate, type Expense } from "../lib/model.ts";

test("MYR is converted exactly to integer sen", () => {
  assert.equal(toCents("0.29"), 29);
  assert.equal(toCents("11.01"), 1101);
  assert.equal(toCents(" 1000.1 "), 100010);
  assert.equal(toCents("0"), 0);
});
test("invalid, negative and overprecise amounts are rejected", () => {
  for (const value of ["-1", "1.001", "NaN", "Infinity", "1e6", "", "1,000", "9999999999999999999"]) assert.throws(() => toCents(value));
});
test("weekly reporting starts Monday across year boundaries", () => {
  assert.deepEqual(range("Weekly", "2027-01-01"), ["2026-12-28", "2027-01-03"]);
  assert.deepEqual(range("Weekly", "2026-12-06"), ["2026-11-30", "2026-12-06"]);
});
test("month and year ranges include leap days", () => {
  assert.deepEqual(range("Monthly", "2028-02-22"), ["2028-02-01", "2028-02-29"]);
  assert.deepEqual(range("Yearly", "2028-02-22"), ["2028-01-01", "2028-12-31"]);
});
test("period navigation never skips February from January 31", () => {
  assert.equal(movePeriod("Monthly", "2027-01-31", 1), "2027-02-01");
  assert.equal(movePeriod("Yearly", "2028-02-29", 1), "2029-02-01");
  assert.equal(movePeriod("Weekly", "2027-01-01", -1), "2026-12-25");
});
test("date arithmetic crosses month and year ends", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
});
test("invalid calendar dates cannot roll into another month", () => {
  assert.equal(validDate("2026-02-30"), false);
  assert.equal(validDate("2027-02-29"), false);
  assert.equal(validDate("2028-02-29"), true);
  assert.equal(validDate("not-a-date"), false);
});
const expenses: Expense[] = [
  { id: "1", categoryId: "food", amount: 101, note: "Lunch", date: "2026-12-01", createdAt: "2026-12-01T10:00:00Z" },
  { id: "2", categoryId: "food", amount: 29, note: "Tea", date: "2026-12-02", createdAt: "2026-12-02T10:00:00Z" },
  { id: "3", categoryId: "food", amount: 9000, note: "Prior month", date: "2026-11-30", createdAt: "2026-11-30T10:00:00Z" },
];
test("month filter includes only the right expenses", () => {
  assert.equal(sum(inPeriod(expenses, "Monthly", "2026-12-05")), 130);
  assert.equal(sum(inPeriod(expenses, "Daily", "2026-12-02")), 29);
});
test("chart bins reconcile with selected totals in every reporting period", () => {
  const category = [{ id: "food", name: "Food", budget: 0, color: "#fff000", icon: "Utensils" }];
  for (const period of ["Daily", "Weekly", "Monthly", "Yearly"] as const) {
    const points = chartData(expenses, period, "2026-12-01", category);
    assert.equal(points.reduce((total, p) => total + p.value, 0), sum(inPeriod(expenses, period, "2026-12-01")));
  }
});
test("percentages handle empty budgets without NaN", () => {
  assert.equal(percent(100, 0), 0);
  assert.equal(percent(60, 100), 60);
});
test("fresh workspaces have exactly the seven requested categories", () => {
  const data = emptyData();
  assert.equal(data.categories.length, 7);
  assert.deepEqual(data.categories.map(c => c.name), ["Monthly subscriptions", "Necessities", "Food and beverages", "Petrol", "Gifts/treats", "Travels", "Personal spendings (wants)"]);
  assert.deepEqual(data.expenses, []);
  assert.deepEqual(data.goals, []);
  assert.deepEqual(data.assets, []);
});
test("demo data uses valid category references and never future spending", () => {
  const data = demoData();
  for (const expense of data.expenses) {
    assert.ok(data.categories.some(c => c.id === expense.categoryId));
    assert.ok(Number.isInteger(expense.amount) && expense.amount > 0);
    assert.ok(expense.date <= today());
  }
});
test("CSV quotes fields and neutralizes spreadsheet formulas", () => {
  const result = csv([{ ...expenses[0], note: '=HYPERLINK("evil")' }], []);
  assert.ok(result.includes('"\'=HYPERLINK(""evil"")"'));
  assert.ok(result.endsWith(",1.01"));
});
