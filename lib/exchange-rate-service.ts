import { exchangeRateDate, parseExchangeRate } from "./portfolio.ts";

/** Public quote only. Never forward the browser's headers, launch data or balances. */
export async function exchangeRateResponse(fetcher: typeof fetch = fetch, now = new Date()): Promise<Response> {
  try {
    const url = new URL("https://api.frankfurter.dev/v2/rate/USD/MYR");
    // The provider's unbounded latest response can be future dated. Request a
    // reference as of today's Malaysian date and still validate what comes back.
    url.searchParams.set("date", exchangeRateDate(now));
    const response = await fetcher(url.href, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Rate provider unavailable.");
    const rate = parseExchangeRate(await response.json(), now);
    return Response.json(rate, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return Response.json({ error: "Could not refresh the USD/MYR reference rate. Please retry shortly." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
