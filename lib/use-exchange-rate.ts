"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FX_ENDPOINT, parseExchangeRate, type ExchangeRate } from "./portfolio";

const CACHE_KEY = "pocket-plan:public-usd-myr:v1";
export function useExchangeRate() {
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cached, setCached] = useState(false);
  const active = useRef<AbortController | null>(null);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      // Same-origin endpoint; the server sends only the currency pair and as-of date upstream.
      const response = await fetch(FX_ENDPOINT, { signal: controller.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
      if (!response.ok) throw new Error("Exchange rate is temporarily unavailable.");
      const next = parseExchangeRate(await response.json());
      if (!mounted.current || active.current !== controller) return;
      setRate(next); setError(""); setCached(false);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(next)); } catch { /* Rate caching is optional. */ }
    } catch {
      if (mounted.current && active.current === controller) { setError("Could not refresh the USD/MYR rate."); setCached(true); }
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) { active.current = null; if (mounted.current) setLoading(false); }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as ExchangeRate;
        const validated = parseExchangeRate(stored);
        if (Number.isFinite(Date.parse(stored.checkedAt)) && Date.parse(stored.checkedAt) <= Date.now()) {
          setRate({ ...validated, checkedAt: stored.checkedAt }); setCached(true);
        }
      }
    } catch { /* Ignore invalid cache entries; never substitute a made-up rate. */ }
    void refresh();
    const visibleRefresh = () => { if (document.visibilityState === "visible") void refresh(); };
    const interval = setInterval(visibleRefresh, 60000);
    window.addEventListener("online", visibleRefresh);
    window.addEventListener("focus", visibleRefresh);
    document.addEventListener("visibilitychange", visibleRefresh);
    return () => {
      mounted.current = false;
      active.current?.abort(); active.current = null;
      clearInterval(interval);
      window.removeEventListener("online", visibleRefresh);
      window.removeEventListener("focus", visibleRefresh);
      document.removeEventListener("visibilitychange", visibleRefresh);
    };
  }, [refresh]);
  return { rate, error, loading, cached, refresh };
}
