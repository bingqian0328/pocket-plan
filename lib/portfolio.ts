import type { Asset, Goal } from "./model.ts";
import { TIMEZONE } from "./model.ts";

export type ExchangeRate = { base: "USD"; quote: "MYR"; rate: number; date: string; checkedAt: string };
export const FX_ENDPOINT = "/api/exchange-rate";
export function exchangeRateDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function parseExchangeRate(input: unknown, now = new Date()): ExchangeRate {
  if (!input || typeof input !== "object") throw new Error("Invalid exchange-rate response.");
  const row = input as Record<string, unknown>;
  const date = typeof row.date === "string" ? row.date : "";
  if (row.base !== "USD" || row.quote !== "MYR" || typeof row.rate !== "number" || !Number.isFinite(row.rate) || row.rate <= 0 || row.rate > 10000 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date > exchangeRateDate(now)) {
    throw new Error("The provider returned an invalid USD/MYR rate.");
  }
  return { base: "USD", quote: "MYR", rate: row.rate, date, checkedAt: now.toISOString() };
}

// Decimal multiplication in integers, rounded half up once per asset to MYR sen.
export function convertUsdCents(cents: number, rate: number): number | null {
  if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isFinite(rate) || rate <= 0 || rate > 10000) return null;
  const [mantissa, exponent = "0"] = String(rate).toLowerCase().split("e");
  const [whole, fraction = ""] = mantissa.split(".");
  const scale = fraction.length - Number(exponent);
  const denominator = scale > 0 ? 10n ** BigInt(scale) : 1n;
  const numerator = BigInt(whole + fraction) * (scale < 0 ? 10n ** BigInt(-scale) : 1n);
  const result = (BigInt(cents) * numerator + denominator / 2n) / denominator;
  return result <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(result) : null;
}

export function assetMyrValue(asset: Asset, rate: ExchangeRate | null): number | null {
  if (!Number.isSafeInteger(asset.value) || asset.value < 0) return null;
  if (asset.currency === "USD") return asset.value === 0 ? 0 : rate ? convertUsdCents(asset.value, rate.rate) : null;
  return asset.currency === undefined || asset.currency === "MYR" ? asset.value : null;
}

export function addValuations(values: (number | null)[]): number | null {
  let total = 0;
  for (const value of values) {
    if (value === null || !Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(total + value)) return null;
    total += value;
  }
  return total;
}

export function portfolioMyrValue(assets: Asset[], rate: ExchangeRate | null): number | null {
  return addValuations(assets.map(asset => assetMyrValue(asset, rate)));
}

export function goalValue(goal: Goal, assets: Asset[], rate: ExchangeRate | null): number | null {
  if (!goal.source || goal.source === "manual") return goal.saved;
  if (goal.source === "net_worth") return portfolioMyrValue(assets, rate);
  const ids = [...new Set(goal.assetIds ?? [])];
  if (!ids.length) return null;
  const selected = ids.map(id => assets.find(asset => asset.id === id));
  if (selected.some(asset => !asset)) return null;
  return portfolioMyrValue(selected as Asset[], rate);
}

export function goalSourceLabel(goal: Goal, assets: Asset[]): string {
  if (goal.source === "net_worth") return "Linked to total net worth";
  if (goal.source !== "assets") return "Manually tracked";
  const selected = [...new Set(goal.assetIds ?? [])].map(id => assets.find(asset => asset.id === id));
  if (!selected.length || selected.some(asset => !asset)) return "Linked asset removed · update link";
  return "Linked to " + selected.map(asset => asset!.name).join(", ");
}

export function nativeMoney(value: number, currency: "USD" | "MYR" = "MYR") {
  return new Intl.NumberFormat("en-MY", { style: "currency", currency, currencyDisplay: currency === "USD" ? "code" : "symbol" }).format(value / 100);
}
