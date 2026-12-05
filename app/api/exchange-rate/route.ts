import { exchangeRateResponse } from "../../../lib/exchange-rate-service.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() { return exchangeRateResponse(); }
