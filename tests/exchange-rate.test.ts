import test from "node:test";
import assert from "node:assert/strict";
import { exchangeRateResponse } from "../lib/exchange-rate-service.ts";
import { exchangeRateDate, FX_ENDPOINT, parseExchangeRate } from "../lib/portfolio.ts";

const now = new Date("2026-12-05T15:11:00Z");
const validRate = { base: "USD", quote: "MYR", date: "2026-12-05", rate: 4.179 };
const reply = (body: unknown, status = 200) => (async () => Response.json(body, { status })) as typeof fetch;

test("Mini App uses a same-origin rate endpoint and a date-bounded public provider request", async () => {
  assert.equal(FX_ENDPOINT, "/api/exchange-rate");
  let requested = ""; let options: RequestInit | undefined;
  const fetcher = (async (url, init) => { requested = String(url); options = init; return Response.json(validRate); }) as typeof fetch;
  const response = await exchangeRateResponse(fetcher, now);
  assert.equal(requested, "https://api.frankfurter.dev/v2/rate/USD/MYR?date=2026-12-05");
  assert.deepEqual(options?.headers, { Accept: "application/json" });
  assert.ok(options?.signal instanceof AbortSignal);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ...validRate, checkedAt: now.toISOString() });
  assert.match(response.headers.get("cache-control")!, /s-maxage=60/);
});

test("Future-dated latest response is rejected but today's bounded reference is usable", async () => {
  const future = { ...validRate, date: "2026-12-06" };
  assert.throws(() => parseExchangeRate(future, now));
  const rejected = await exchangeRateResponse(reply(future), now);
  assert.equal(rejected.status, 503);
  assert.equal(rejected.headers.get("cache-control"), "no-store");
  assert.equal((await exchangeRateResponse(reply(validRate), now)).status, 200);
});

test("Reference date follows Malaysian midnight rather than UTC midnight", async () => {
  const midnight = new Date("2026-12-05T16:01:00Z");
  assert.equal(exchangeRateDate(midnight), "2026-12-06");
  assert.equal(parseExchangeRate({ ...validRate, date: "2026-12-06" }, midnight).date, "2026-12-06");
  assert.throws(() => parseExchangeRate({ ...validRate, date: "2026-12-07" }, midnight));
  let requested = "";
  await exchangeRateResponse((async url => { requested = String(url); return Response.json({ ...validRate, date: "2026-12-06" }); }) as typeof fetch, midnight);
  assert.match(requested, /date=2026-12-06$/);
});

test("Provider errors, timeouts and invalid payloads fail without an invented conversion", async () => {
  const cases = [reply({}, 429), reply(null), reply({ ...validRate, quote: "USD" }), reply({ ...validRate, rate: "4.179" }), reply({ ...validRate, rate: 0 }), reply({ ...validRate, date: "2026-02-30" }), (async () => { throw new DOMException("Timeout", "TimeoutError"); }) as typeof fetch];
  for (const fetcher of cases) {
    const response = await exchangeRateResponse(fetcher, now);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal("rate" in await response.json(), false);
  }
});
