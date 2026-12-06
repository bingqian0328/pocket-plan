"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { readAllUserRows, type CloudTable } from "./cloud";
import { encodeRecord as encode, decodeGoal, decodeAsset } from "./cloud-records";
import { demoData, emptyData, type Asset, type Category, type Data, type Expense, type Goal, type RecordKind, type Settings } from "./model";
import { telegramApp } from "./telegram";
import { canRequestAdminLink, isAdminIdentity, normalizeRecipientEmail } from "./auth-policy";
import { mergeExpenseBatch, prepareExpenseBatch, writeCloudExpenseBatch } from "./expense-batch";
import { today } from "./model";

type Mode = "demo" | "local" | "cloud";
type Row = Category | Expense | Goal | Asset;
const CONFIG_KEY = "pocket-plan:connection:v1";
const MODE_KEY = "pocket-plan:mode:v1";
const CACHE_KEY = (mode: Mode) => `pocket-plan:${mode}:v1`;
export type Connection = { url: string; key: string };
function getClient(config: Connection): SupabaseClient {
  const url = new URL(config.url);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co") || url.pathname !== "/" || url.username || url.password || url.search || url.hash) throw new Error("Enter your project URL, e.g. https://your-project.supabase.co");
  if (!config.key.startsWith("sb_publishable_") && config.key.split(".").length !== 3) throw new Error("Use your public publishable key or legacy anon key.");
  if (config.key.startsWith("ey")) {
    try { const payload = JSON.parse(atob(config.key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/"))); if (payload.role !== "anon") throw new Error("not public"); } catch { throw new Error("Only a public anon key is allowed. Never use a service_role key."); }
  }
  return createClient(url.origin, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}
function decodeExpense(e: Record<string, unknown>): Expense { return { id: String(e.id), amount: Number(e.amount), categoryId: String(e.category_id), note: String(e.note), date: String(e.date), createdAt: String(e.created_at) }; }

export function usePocket() {
  const [data, setData] = useState<Data | null>(null);
  const [mode, setMode] = useState<Mode>("demo");
  const [session, setSession] = useState<Session | null>(null);
  const [config, setConfig] = useState<Connection>({ url: "", key: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState<"browser" | "pending" | "ready" | "error">("browser");
  const launchRequest = useRef<Promise<{ access_token: string; refresh_token: string }> | null>(null);
  const clientRef = useRef<SupabaseClient | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);
  const readyUser = useRef<string | null>(null);
  const fetchGeneration = useRef(0);
  const mutationLock = useRef(false);
  const authUser = useRef<string | null>(null);

  const loadCloud = useCallback(async (client: SupabaseClient, userId: string) => {
    const generation = ++fetchGeneration.current;
    readyUser.current = null;
    setCloudLoading(true);
    setData(null);
    try {
      // Paginate: PostgREST defaults to 1,000 rows; yearly totals must include every expense.
      const readTable = (table: CloudTable) => readAllUserRows(table, userId, async page => {
        const { data: rows, error: issue } = await client.from(page.table).select("*")
          .eq("user_id", page.userId).order(page.orderColumn).range(page.from, page.to);
        return { data: rows, error: issue };
      });
      const tables: CloudTable[] = ["categories", "expenses", "goals", "assets", "settings"];
      const [categories, expenses, goals, assets, settings] = await Promise.all(tables.map(readTable));
      if (generation !== fetchGeneration.current) return;
      let loadedCategories = categories as Category[];
      if (!categories.length) {
        loadedCategories = emptyData().categories;
        const { error: issue } = await client.from("categories").insert(loadedCategories.map(c => encode("categories", c, userId)));
        if (issue) throw issue;
      }
      if (generation !== fetchGeneration.current) return;
      const pref = settings[0];
      setData({ categories: loadedCategories, expenses: expenses.map(decodeExpense), goals: goals.map(decodeGoal), assets: assets.map(decodeAsset), settings: { monthlyBudget: Number(pref?.monthly_budget ?? 500000), monthlyIncome: Number(pref?.monthly_income ?? 0) } });
      setMode("cloud"); localStorage.setItem(MODE_KEY, "cloud"); readyUser.current = userId; setError("");
    } catch (issue) { if (generation === fetchGeneration.current) setError(`Could not load cloud data. Check that the SQL migration has been run. ${issue instanceof Error ? issue.message : (issue as { message?: string }).message ?? "Please retry."}`); }
    finally { if (generation === fetchGeneration.current) setCloudLoading(false); }
  }, []);

  const attachClient = useCallback((connection: Connection) => {
    const client = getClient(connection);
    unsubscribe.current?.();
    clientRef.current = client;
    const { data: listener } = client.auth.onAuthStateChange((event, next) => {
      if (clientRef.current !== client) return;
      authUser.current = next?.user.id ?? null;
      setSession(next);
      if (next && (event === "SIGNED_IN" || event === "INITIAL_SESSION") && readyUser.current !== next.user.id) {
        // Supabase auth callbacks must not await other client calls.
        setTimeout(() => { if (clientRef.current === client && authUser.current === next.user.id) void loadCloud(client, next.user.id); }, 0);
      }
      if (!next && event === "SIGNED_OUT") {
        ++fetchGeneration.current; readyUser.current = null; setMode("local");
        const cached = localStorage.getItem(CACHE_KEY("local")); setData(cached ? JSON.parse(cached) : emptyData());
        localStorage.setItem(MODE_KEY, "local");
      }
    });
    unsubscribe.current = () => listener.subscription.unsubscribe();
    return client;
  }, [loadCloud]);

  useEffect(() => {
    try {
      const storedMode = localStorage.getItem(MODE_KEY);
      const initialMode = storedMode === "local" ? "local" : "demo";
      const cached = localStorage.getItem(CACHE_KEY(initialMode));
      const initial = cached ? JSON.parse(cached) : initialMode === "demo" ? demoData() : emptyData();
      setMode(initialMode); setData(initial);
      const storedConfig = localStorage.getItem(CONFIG_KEY);
      const env = { url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" };
      const app = telegramApp();
      const connection = env.url && env.key ? env : storedConfig ? JSON.parse(storedConfig) as Connection : env;
      setConfig(connection);
      if (app?.initData) {
        setTelegramStatus("pending");
        void signInTelegram(connection);
      } else if (connection.url && connection.key) attachClient(connection);
    } catch { setData(demoData()); setError("Browser storage could not be read. Export your data before leaving this session."); }
    return () => { unsubscribe.current?.(); ++fetchGeneration.current; };
  }, [attachClient]);

  useEffect(() => {
    if (data && mode !== "cloud") {
      try { localStorage.setItem(CACHE_KEY(mode), JSON.stringify(data)); }
      catch { setError("Browser storage is full or unavailable. Your latest changes are only in memory; export a backup."); }
    }
  }, [data, mode]);

  async function mutate(action: () => Promise<void>, update: (current: Data) => Data) {
    if (mutationLock.current || !data) throw new Error("Please wait for the current operation.");
    if (mode === "cloud" && (!session || readyUser.current !== session.user.id)) throw new Error("Wait for your cloud data to finish loading.");
    const generation = fetchGeneration.current;
    mutationLock.current = true; setBusy(true);
    try {
      await action();
      if (generation !== fetchGeneration.current) throw new Error("Your workspace changed. Check the original workspace before retrying.");
      setData(current => current && generation === fetchGeneration.current ? update(current) : current);
    }
    finally { mutationLock.current = false; setBusy(false); }
  }
  async function save(kind: RecordKind, row: Row) {
    await mutate(async () => {
      if (mode === "cloud" && clientRef.current && session) {
        const { error: issue } = await clientRef.current.from(kind).upsert(encode(kind, row, session.user.id));
        if (issue) throw new Error(issue.message);
      }
    }, current => ({ ...current, [kind]: current[kind].some(r => r.id === row.id) ? current[kind].map(r => r.id === row.id ? row : r) : [...current[kind], row] }));
  }
  async function saveExpenses(rows: Expense[]) {
    if (!data) throw new Error("Wait for your workspace to finish loading.");
    if (rows.some(row => !Number.isSafeInteger(row.amount) || row.amount <= 0)) throw new Error("Expense amounts must be positive integer sen.");
    // Validate again at the persistence boundary, including after a category change.
    const checked = prepareExpenseBatch(rows.map(row => ({ ...row, amount: (row.amount / 100).toFixed(2) })), data.categories, today(), rows[0]?.createdAt ?? "");
    const generation = fetchGeneration.current;
    const owner = session?.user.id;
    await mutate(async () => {
      if (mode === "cloud") {
        const client = clientRef.current;
        if (!client || !owner) throw new Error("Please sign in again.");
        await writeCloudExpenseBatch(checked, owner, (payload, options) => client.from("expenses").upsert(payload, options));
      } else {
        // Commit the complete local batch before showing success. Storage errors keep the draft.
        localStorage.setItem(CACHE_KEY(mode), JSON.stringify({ ...data, expenses: mergeExpenseBatch(data.expenses, checked) }));
      }
      if (generation !== fetchGeneration.current || (mode === "cloud" && authUser.current !== owner)) throw new Error("Your workspace changed. Check the original workspace before retrying.");
    }, current => ({ ...current, expenses: mergeExpenseBatch(current.expenses, checked) }));
  }
  async function remove(kind: RecordKind, id: string) {
    await mutate(async () => {
      if (mode === "cloud" && clientRef.current && session) {
        const { error: issue } = await clientRef.current.from(kind).delete().eq("id", id).eq("user_id", session.user.id);
        if (issue) throw new Error(issue.message);
      }
    }, current => ({ ...current, [kind]: current[kind].filter(r => r.id !== id) }));
  }
  async function saveSettings(settings: Settings) {
    await mutate(async () => {
      if (mode === "cloud" && clientRef.current && session) {
        const { error: issue } = await clientRef.current.from("settings").upsert({ user_id: session.user.id, monthly_budget: settings.monthlyBudget, monthly_income: settings.monthlyIncome });
        if (issue) throw new Error(issue.message);
      }
    }, current => ({ ...current, settings }));
  }
  function startLocal() {
    ++fetchGeneration.current; readyUser.current = null;
    unsubscribe.current?.(); clientRef.current = null; setSession(null); setCloudLoading(false);
    setMode("local"); localStorage.setItem(MODE_KEY, "local");
    const cached = localStorage.getItem(CACHE_KEY("local")); setData(cached ? JSON.parse(cached) : emptyData()); setError("");
  }
  async function signInAdmin(recipient?: string) {
    if (!canRequestAdminLink(session?.user)) throw new Error("Email sign-in is available only to the administrator.");
    if (recipient !== undefined && !isAdminIdentity(session?.user)) throw new Error("Sign in as the administrator to choose a recipient.");
    const email = recipient === undefined ? undefined : normalizeRecipientEmail(recipient);
    if (email === null) throw new Error("Enter a valid recipient email address.");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session) {
      const current = await clientRef.current?.auth.getSession();
      const token = current?.data.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch("/api/auth/admin", { method: "POST", headers, body: JSON.stringify(email === undefined ? {} : { email }), cache: "no-store" });
    const result = await response.json();
    if (!response.ok || result.ok !== true) throw new Error(result.error ?? "Could not request the sign-in email. Please try again.");
  }
  async function signOut() { const { error: issue } = await clientRef.current!.auth.signOut(); if (issue) throw new Error(issue.message); }
  async function signInTelegram(connection = config) {
    setTelegramStatus("pending"); setError("");
    try {
      const app = telegramApp();
      if (!app?.initData) throw new Error("Open pocketbee using the bot's Open app button.");
      const client = attachClient(connection);
      launchRequest.current ??= fetch("/api/auth/telegram", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData: app.initData }), cache: "no-store" }).then(async response => {
        const result = await response.json();
        if (!response.ok || !result.access_token || !result.refresh_token) throw new Error(result.error ?? "Telegram sign-in failed.");
        return result;
      });
      const tokens = await launchRequest.current;
      // Always verify this launch, even if another identity is cached on this device.
      ++fetchGeneration.current; readyUser.current = null; setData(null);
      const { error: issue } = await client.auth.setSession(tokens);
      if (issue) throw issue;
      setTelegramStatus("ready");
    } catch (issue) {
      launchRequest.current = null;
      setError(issue instanceof Error ? issue.message : "Telegram sign-in failed.");
      setTelegramStatus("error");
    }
  }
  async function importBackup(payload: Data) {
    if (mode !== "cloud" || !session || readyUser.current !== session.user.id || !clientRef.current || mutationLock.current) throw new Error("Wait for your signed-in cloud workspace.");
    mutationLock.current = true; setBusy(true);
    try {
      const client = clientRef.current;
      const { error: issue } = await client.rpc("import_pocket_backup", { payload });
      if (issue) throw new Error(issue.message);
      await loadCloud(client, session.user.id);
    } finally { mutationLock.current = false; setBusy(false); }
  }
  function refresh() { if (clientRef.current && session) void loadCloud(clientRef.current, session.user.id); }
  return { data, mode, session, config, error, busy, cloudLoading, telegramStatus, signInTelegram, importBackup, save, saveExpenses, remove, saveSettings, startLocal, signInAdmin, signOut, refresh, clearError: () => setError("") };
}
