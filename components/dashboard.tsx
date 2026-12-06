"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Home, ReceiptText, Eye, EyeOff, Link2, RefreshCw, ShoppingBasket, ArrowDownToLine, Check, ChevronLeft, ChevronRight, CircleHelp, Coffee, CreditCard, Ellipsis, Fuel, Gift, LayoutDashboard, Leaf, LogOut, Menu, Pencil, PieChart, Plane, Plus, Repeat, Search, Settings2, ShieldCheck, ShoppingBag, Sparkles, Target, Trash2, Utensils, Wallet, X } from "lucide-react";
import { chartData, csv, dateObject, inPeriod, money, movePeriod, percent, periodLabel, sum, toCents, today, validDate, type Asset, type Category, type Expense, type Goal, type GoalSource, type Period } from "@/lib/model";
import { usePocket } from "@/lib/store";
import { useExchangeRate } from "@/lib/use-exchange-rate";
import { addValuations, assetMyrValue, goalSourceLabel, goalValue, nativeMoney, portfolioMyrValue } from "@/lib/portfolio";
import { AssetFields, GoalProgressFields } from "@/components/portfolio-fields";
import SavingsBottle from "@/components/savings-bottle";
import PocketBeeMark from "@/components/pocketbee-mark";
import AdminEmailSignIn from "@/components/admin-email-sign-in";
import Modal from "@/components/modal";
import ExpenseEntry, { type ExpenseEntryHandle } from "@/components/expense-entry";
import BackupImport from "@/components/backup-import";
import { telegramApp } from "@/lib/telegram";
import { HONEY_COLORS, HONEY_COLOR_NAMES, themeColor } from "@/lib/theme";

type View = "Overview" | "Transactions" | "Budgets" | "Savings goals" | "Portfolio" | "Settings";
type ModalState = { type: "expense"; record?: Expense; repeat?: Expense } | { type: "category"; record?: Category } | { type: "goal"; record?: Goal } | { type: "contribute"; record: Goal } | { type: "asset"; record?: Asset } | { type: "delete"; record: Expense | Asset | Goal; kind: "expenses" | "assets" | "goals" };
const icons = { Repeat, House: ShoppingBasket, ShoppingBasket, Utensils, Fuel, Gift, Plane, ShoppingBag };
const colorOptions = HONEY_COLORS;
const navItems = [ { name: "Overview", icon: LayoutDashboard }, { name: "Transactions", icon: CreditCard }, { name: "Budgets", icon: PieChart }, { name: "Savings goals", icon: Target }, { name: "Portfolio", icon: Wallet } ] as const;
const periods: Period[] = ["Daily", "Weekly", "Monthly", "Yearly"];

function Icon({ name, size = 19 }: { name: string; size?: number }) { const Component = icons[name as keyof typeof icons] ?? ShoppingBag; return <Component size={size} strokeWidth={1.7} />; }
function Progress({ value, color = "#FFC107" }: { value: number; color?: string }) { return <div className="progress" role="progressbar" aria-label="Progress" aria-valuenow={Math.max(0, Math.min(Math.round(value), 100))} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${Math.max(0, Math.min(value, 100))}%`, background: color }} /></div>; }
function CategoryBadge({ category }: { category?: Category }) { return <span className="category-icon" style={{ background: `${themeColor(category?.color)}18`, color: "#895129" }}><Icon name={category?.icon ?? "ShoppingBag"} /></span>; }
function valuedMoney(value: number | null, decimals = 2) { return value === null ? "—" : money(value, decimals); }
function download(name: string, content: string, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) { return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>; }
function TrendChart({ points, period }: { points: { label: string; value: number }[]; period: Period }) {
  const [selectedBar, setSelectedBar] = useState<number | null>(null);
  const max = Math.max(...points.map(p => p.value), 10000) * 1.1;
  return <div className="trend-chart"><div className="chart-axis">{[1, .5, 0].map(x => <span key={x}>{money(max * x, 0)}</span>)}</div><div className="bar-chart" role="group" aria-label={period + " spending in MYR"} onKeyDown={event => { if (event.key === "Escape") setSelectedBar(null); }}>{points.map((p, i) => <div className="chart-column" key={i}><button type="button" className="bar-track" aria-label={p.label + ": " + money(p.value)} aria-expanded={selectedBar === i} onClick={() => setSelectedBar(i)} onPointerEnter={() => setSelectedBar(i)} onPointerLeave={() => setSelectedBar(null)} onFocus={() => setSelectedBar(i)} onBlur={() => setSelectedBar(null)}><span className="chart-bar" style={{ height: (p.value / max * 100) + "%" }}/><span className="chart-tooltip" role="tooltip" style={{ bottom: `calc(${p.value / max * 100}% + 8px)` }}><span>{p.label}</span><strong>{money(p.value)}</strong></span></button><span style={{ visibility: points.length > 15 && i % 5 !== 0 && i !== points.length - 1 ? "hidden" : "visible" }}>{p.label}</span></div>)}</div></div>;
}

export default function Dashboard() {
  const pocket = usePocket();
  const fx = useExchangeRate();
  const { data, mode, session, busy, cloudLoading } = pocket;
  const [view, setView] = useState<View>("Overview");
  const [period, setPeriod] = useState<Period>("Monthly");
  const [anchor, setAnchor] = useState("");
  const [modal, setModal] = useState<ModalState | null>(null);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [limit, setLimit] = useState(15);
  const [mobileMore, setMobileMore] = useState(false);
  const [working, setWorking] = useState(false);
  const [netWorthVisible, setNetWorthVisible] = useState(false);
  const expenseEntry = useRef<ExpenseEntryHandle>(null);
  useEffect(() => { setModal(null); }, [mode, session?.user.id]);
  useEffect(() => { setAnchor(today()); }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [view]);
  useEffect(() => { if (notice) { const id = setTimeout(() => setNotice(""), 5000); return () => clearTimeout(id); } }, [notice]);
  useEffect(() => {
    const app = telegramApp(); if (!app?.initData) return;
    app.ready(); app.expand();
    if (app.isVersionAtLeast("6.1")) { app.setHeaderColor("#fffef8"); app.setBackgroundColor("#fffef8"); }
    if (app.isVersionAtLeast("7.10")) app.setBottomBarColor?.("#fffef8");
  }, []);
  useEffect(() => {
    const app = telegramApp(); if (!app?.initData) return;
    const back = () => { if (modal) { if (!working) { if (modal.type === "expense" && !modal.record) expenseEntry.current?.requestClose(); else setModal(null); } } else if (mobileMore) { setMobileMore(false); } else { setView("Overview"); setMenuOpen(false); } };
    if (view === "Overview" && !modal && !mobileMore) app.BackButton.hide(); else app.BackButton.show();
    app.BackButton.onClick(back);
    return () => app.BackButton.offClick(back);
  }, [view, modal, working, mobileMore]);
  function open(next: ModalState) { setFormError(""); setMobileMore(false); setModal(next); }
  function go(next: View) { setView(next); setMenuOpen(false); setMobileMore(false); setLimit(15); }
  async function action(task: () => Promise<void>, success: string, close = true) {
    setFormError(""); setWorking(true);
    try { await task(); if (close) setModal(null); setNotice(success); }
    catch (issue) { setFormError(issue instanceof Error ? issue.message : "Something went wrong. Please try again."); }
    finally { setWorking(false); }
  }
  if (pocket.telegramStatus === "pending" || pocket.telegramStatus === "error") return <div className="loading"><span className="brand-mark"><PocketBeeMark size={34}/></span><h1>pocketbee</h1><p>{pocket.telegramStatus === "pending" ? "Opening your private Telegram workspace…" : pocket.error}</p>{pocket.telegramStatus === "error" && <button className="button primary" onClick={() => void pocket.signInTelegram()}>Retry Telegram sign-in</button>}</div>;
  if (!data || !anchor) return <div className="loading"><span className="brand-mark"><PocketBeeMark size={34}/></span><h1>pocketbee</h1><p>{cloudLoading ? "Loading your private workspace…" : "Finding a little clarity…"}</p>{pocket.error && <div className="error-box"><p>{pocket.error}</p><button className="button primary" onClick={pocket.refresh}>Retry cloud connection</button><button className="button" onClick={pocket.startLocal}>Use this device instead</button></div>}</div>;
  const selected = inPeriod(data.expenses, period, anchor);
  const total = sum(selected);
  const monthlySpend = sum(inPeriod(data.expenses, "Monthly", today()));
  const remaining = data.settings.monthlyBudget - monthlySpend;
  const assetsTotal = portfolioMyrValue(data.assets, fx.rate);
  const categoryTotals = data.categories.map(c => ({ ...c, spent: sum(selected.filter(e => e.categoryId === c.id)) })).sort((a, b) => b.spent - a.spent);
  const recent = [...selected].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const filtered = recent.filter(e => (categoryFilter === "all" || e.categoryId === categoryFilter) && `${e.note} ${data.categories.find(c => c.id === e.categoryId)?.name}`.toLowerCase().includes(search.toLowerCase()));
  const goalsSaved = addValuations(data.goals.map(g => goalValue(g, data.assets, fx.rate)));
  const hasLinkedGoals = data.goals.some(g => g.source && g.source !== "manual");
  const hasUsdAssets = data.assets.some(a => a.currency === "USD" && a.value > 0);
  const hasUsdLinkedGoals = data.goals.some(g => g.source === "net_worth" ? hasUsdAssets : g.source === "assets" && data.assets.some(a => a.currency === "USD" && g.assetIds?.includes(a.id)));
  const rateNote = fx.rate ? `USD estimates use the ${fx.rate.date} reference rate${fx.cached ? " (last available rate)" : ""}.` : "USD conversion is unavailable until a reference rate can be loaded.";
  const goalsTarget = data.goals.reduce((n, g) => n + g.target, 0);
  const greetings: Record<View, string> = { Overview: "Your money, at a glance.", Transactions: "The everyday details.", Budgets: "A little room for everything.", "Savings goals": "Make someday a plan.", Portfolio: "See the bigger picture.", Settings: "Make it feel like yours." };
  const subtitles: Record<View, string> = { Overview: "A little clarity for your everyday.", Transactions: "Your spending, thoughtfully kept in one place.", Budgets: "Give your spending a plan that feels right for you.", "Savings goals": "Every little contribution fills a bigger possibility.", Portfolio: "Your savings and investments, together at a glance.", Settings: "Your budget, your preferences, your own private space." };

  async function submitRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!modal || working || busy) return;
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    await action(async () => {
      if (modal.type === "expense") {
        const amount = toCents(text("amount")); if (amount <= 0) throw new Error("Expense amount must be greater than zero.");
        const date = text("date"); if (!validDate(date) || date > today()) throw new Error("Choose a valid date up to today.");
        const categoryId = text("categoryId"); if (!data!.categories.some(c => c.id === categoryId)) throw new Error("Choose a category.");
        const note = text("note"); if (!note) throw new Error("Add a short description.");
        await pocket.save("expenses", { id: modal.record?.id ?? crypto.randomUUID(), amount, date, categoryId, note, createdAt: modal.record?.createdAt ?? new Date().toISOString() });
      } else if (modal.type === "category") {
        const name = text("name"); if (!name) throw new Error("Enter a category name.");
        if (data!.categories.some(c => c.name.toLowerCase() === name.toLowerCase() && c.id !== modal.record?.id)) throw new Error("That category already exists.");
        await pocket.save("categories", { id: modal.record?.id ?? crypto.randomUUID(), name, budget: toCents(text("budget")), color: text("color"), icon: text("icon") });
      } else if (modal.type === "goal") {
        if (!text("name")) throw new Error("Give your goal a name.");
        if (text("deadline") && !validDate(text("deadline"))) throw new Error("Choose a valid target date.");
        const target = toCents(text("target")); if (target <= 0) throw new Error("Your goal target must be greater than zero.");
        const source = text("goalSource") as GoalSource;
        if (!["manual", "net_worth", "assets"].includes(source)) throw new Error("Choose a savings progress source.");
        const assetIds = source === "assets" ? [...new Set(form.getAll("assetIds").map(String))] : [];
        if (source === "assets" && (!assetIds.length || assetIds.length > 100 || assetIds.some(id => !data!.assets.some(a => a.id === id)))) throw new Error("Choose between 1 and 100 available portfolio assets.");
        await pocket.save("goals", { id: modal.record?.id ?? crypto.randomUUID(), name: text("name"), target, saved: source === "manual" ? toCents(text("saved")) : modal.record?.saved ?? 0, deadline: text("deadline"), color: text("color"), source, assetIds });
      } else if (modal.type === "contribute") {
        if (modal.record.source && modal.record.source !== "manual") throw new Error("This goal follows your portfolio. Update the linked assets instead.");
        const amount = toCents(text("amount")); if (!amount) throw new Error("Enter an amount greater than zero.");
        const saved = modal.record.saved + amount; if (!Number.isSafeInteger(saved) || saved > 999999999999) throw new Error("The resulting balance is too large.");
        await pocket.save("goals", { ...modal.record, saved });
      } else if (modal.type === "asset") {
        if (!text("name")) throw new Error("Give your asset a name.");
        const currency = text("currency");
        if (currency !== "MYR" && currency !== "USD") throw new Error("Choose MYR or USD.");
        if (!["Cash & savings", "Stocks & ETFs", "Crypto", "Other"].includes(text("type"))) throw new Error("Choose an asset type.");
        await pocket.save("assets", { id: modal.record?.id ?? crypto.randomUUID(), name: text("name"), type: text("type") as Asset["type"], value: toCents(text("value")), currency });
      }
    }, modal.type === "contribute" ? "A little closer to your goal. Nicely done." : "Saved. You're all caught up.");
  }

  const periodControls = <div className="period-controls"><div className="segmented" aria-label="Spending period">{periods.map(p => <button key={p} className={period === p ? "active" : ""} onClick={() => { setPeriod(p); setLimit(15); }}>{{Daily:"Day",Weekly:"Week",Monthly:"Month",Yearly:"Year"}[p]}</button>)}</div><div className="date-navigator"><button className="icon-button" aria-label="Previous period" onClick={() => setAnchor(movePeriod(period, anchor, -1))}><ChevronLeft size={17}/></button><button className="date-label" title="Return to current period" onClick={() => setAnchor(today())}>{periodLabel(period, anchor)}</button><button className="icon-button" aria-label="Next period" onClick={() => setAnchor(movePeriod(period, anchor, 1))}><ChevronRight size={17}/></button></div></div>;
  const goalCards = (compact = false) => data.goals.slice(0, compact ? 3 : undefined).map(g => {
    const saved = goalValue(g, data.assets, fx.rate);
    const linked = !!g.source && g.source !== "manual";
    return <article className={"goal-card " + (compact ? "compact" : "")} key={g.id}>
      {!compact && <div className="goal-top"><div><h3>{g.name}</h3><p>{linked ? "Progress follows your portfolio." : "A little closer, one step at a time."}</p></div><button className="icon-button" aria-label={"Edit " + g.name} onClick={() => open({ type: "goal", record: g })}><Ellipsis size={20}/></button></div>}
      <SavingsBottle saved={saved} target={g.target} color={g.color} name={g.name} compact={compact}/>
      {compact ? <><h3>{g.name}</h3><p className="mini-amount">{valuedMoney(saved, 0)}{linked && <Link2 size={11} aria-label="Linked to portfolio"/>}</p></> : <><div className="goal-amount"><strong>{valuedMoney(saved, 0)}</strong><span>{saved === null ? "Awaiting linked asset value" : "saved of " + money(g.target, 0)}</span></div>{linked && <p className="goal-link-label"><Link2 size={13}/>{goalSourceLabel(g, data.assets)}</p>}<div className="goal-actions"><button className="button" onClick={() => open(linked ? { type: "goal", record: g } : { type: "contribute", record: g })}>{linked ? <><Link2 size={15}/>Manage link</> : <><Plus size={15}/>Add savings</>}</button><button className="icon-button danger-text" aria-label={"Delete " + g.name} onClick={() => open({ type: "delete", kind: "goals", record: g })}><Trash2 size={16}/></button></div><div className="goal-foot"><span>Target date</span><span>{g.deadline ? dateObject(g.deadline).toLocaleDateString("en-MY", { month: "short", year: "numeric", timeZone: "UTC" }) : "At your own pace"}</span></div></>}
    </article>;
  });
  const empty = (title: string, description: string, button: string, onClick: () => void) => <div className="empty-state"><Leaf size={30}/><h3>{title}</h3><p>{description}</p><button className="button primary" onClick={onClick}><Plus size={16}/>{button}</button></div>;
  const transactionTable = (full = false) => <div className={"transaction-wrap " + (full ? "full-transactions" : "recent-transactions")}>{(full ? filtered : recent).length === 0 ? empty(full && (search || categoryFilter !== "all") ? "No matching expenses" : "A fresh page for your spending", "Log an expense and your dashboard will come to life.", "Add an expense", () => open({ type: "expense" })) : <><table className="transactions"><thead><tr><th>Description</th><th className="hide-mobile">Category</th><th className="hide-mobile">Date</th><th className="amount-cell">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{(full ? filtered.slice(0, limit) : recent.slice(0, 4)).map(e => { const c = data.categories.find(c => c.id === e.categoryId); return <tr key={e.id}><td><div className="transaction-name"><CategoryBadge category={c}/><div><strong>{e.note}</strong><small className="transaction-meta">{c?.name} · {dateObject(e.date).toLocaleDateString("en-MY", { day: "numeric", month: "short", timeZone: "UTC" })}</small></div></div></td><td className="hide-mobile"><span className="category-tag" style={{ background: themeColor(c?.color) + "18" }}>{c?.name}</span></td><td className="hide-mobile date-cell">{dateObject(e.date).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</td><td className="amount-cell">−{money(e.amount)}</td><td><div className="row-actions"><button className="icon-button" aria-label={`Edit ${e.note}`} onClick={() => open({ type: "expense", record: e })}><Pencil size={15}/></button>{full && <button className="icon-button danger-text" aria-label={`Delete ${e.note}`} onClick={() => open({ type: "delete", kind: "expenses", record: e })}><Trash2 size={15}/></button>}</div></td></tr>; })}</tbody></table>{full && <div className="table-footer"><span>Showing {Math.min(limit, filtered.length)} of {filtered.length} expenses</span>{filtered.length > limit && <button className="button small" onClick={() => setLimit(limit + 25)}>Show more ({filtered.length - limit} left)</button>}</div>}</>}</div>;

  return <div className={"app-shell view-" + view.toLowerCase().replaceAll(" ", "-")}>
    {menuOpen && <button className="nav-overlay" aria-label="Close navigation" onClick={() => setMenuOpen(false)}/>}
    <aside className={`sidebar ${menuOpen ? "open" : ""}`}><a className="brand" href="#" onClick={e => { e.preventDefault(); go("Overview"); }}><span className="brand-mark"><PocketBeeMark size={34}/></span><span>pocketbee</span></a><div className="workspace-label">PERSONAL FINANCE</div><nav>{navItems.map(item => <button key={item.name} className={`nav-item ${view === item.name ? "active" : ""}`} onClick={() => go(item.name)} aria-current={view === item.name ? "page" : undefined}><item.icon size={20}/><span>{item.name}</span>{view === item.name && <span className="nav-indicator"/>}</button>)}</nav><div className="sidebar-bottom"><button className={`nav-item ${view === "Settings" ? "active" : ""}`} onClick={() => go("Settings")}><Settings2 size={19}/>Settings</button><div className="profile"><span className="avatar">{session ? session.user.email?.slice(0, 2).toUpperCase() : "MY"}</span><div><strong>My workspace</strong><small>{mode === "cloud" ? "Cloud connected" : mode === "demo" ? "Demo workspace" : "Saved on this device"}</small></div><button className="icon-button" aria-label="Workspace settings" onClick={() => go("Settings")}><ChevronRight size={17}/></button></div></div></aside>
    <main className="main-content"><header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-only" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={22}/></button><span>Your workspace</span><ChevronRight size={13}/><strong>{view}</strong><span className="mobile-brand"><PocketBeeMark size={30}/><span>pocketbee</span></span></div><div className="topbar-right"><span className={"workspace-status " + mode}>{mode === "cloud" ? "Cloud connected" : mode === "demo" ? "Sample workspace" : "On this device"}</span><span className="currency-pill">MYR</span><button className="icon-button" title="Settings and cloud setup" aria-label="Help and settings" onClick={() => go("Settings")}><CircleHelp size={19}/></button></div></header>
    <div className="page-content">
      {mode === "local" && <div className="mode-banner"><span>Saved on this browser. Connect your account to sync across devices.</span><button onClick={() => go("Settings")}>Connect cloud<ChevronRight size={14}/></button></div>}
      {pocket.error && <div className="error-box" role="alert">{pocket.error}<button className="icon-button" onClick={pocket.clearError} aria-label="Dismiss error"><X size={16}/></button></div>}
      <section className="page-heading"><div><h1>{greetings[view]}</h1><p>{subtitles[view]}</p></div><div className="heading-actions">{view === "Overview" || view === "Transactions" ? <button className="button primary" onClick={() => open({ type: "expense" })}><Plus size={18}/>Add expense</button> : view === "Savings goals" ? <button className="button primary" onClick={() => open({ type: "goal" })}><Plus size={17}/>New goal</button> : view === "Portfolio" ? <button className="button primary" onClick={() => open({ type: "asset" })}><Plus size={17}/>Add asset</button> : view === "Budgets" ? <button className="button primary" onClick={() => go("Settings")}>Edit monthly plan</button> : null}</div></section>

      {view === "Overview" && <>
        <section className="overview-stats">
          <div className="summary-card accent net-worth-card"><span>Total net worth</span><button type="button" className="icon-button net-worth-toggle" aria-label={netWorthVisible ? "Hide net worth" : "Show net worth"} aria-pressed={netWorthVisible} title={netWorthVisible ? "Hide net worth" : "Show net worth"} onClick={() => setNetWorthVisible(visible => !visible)}>{netWorthVisible ? <EyeOff size={17}/> : <Eye size={17}/>}</button><button type="button" className="net-worth-value" onClick={() => go("Portfolio")} aria-label={netWorthVisible ? "Open portfolio, total net worth " + valuedMoney(assetsTotal, 0) : "Open portfolio, net worth hidden"}>{netWorthVisible ? valuedMoney(assetsTotal, 0) : <span aria-hidden="true">****</span>}</button><small>Cash and manually tracked assets</small></div>
          <button className="summary-card" onClick={() => go("Transactions")}><span>Spent this month</span><strong>{money(monthlySpend, 0)}</strong><small>{periodLabel("Monthly", today())} · {inPeriod(data.expenses, "Monthly", today()).length} expenses</small></button>
          <button className="summary-card" onClick={() => go("Budgets")}><span>Left in your budget</span><strong className={remaining < 0 ? "danger-text" : ""}>{money(remaining, 0)}</strong><small>Of your {money(data.settings.monthlyBudget, 0)} monthly plan</small></button>
          <button className="summary-card soft" onClick={() => go("Savings goals")}><span>{hasLinkedGoals ? "Goal progress tracked" : "Saved toward goals"}</span><strong>{valuedMoney(goalsSaved, 0)}</strong><small>Across {data.goals.length} little possibilities</small></button>
        </section>
        {hasUsdAssets && <p className="valuation-note">{rateNote} <button className="text-button" onClick={() => go("Portfolio")}>View rate</button></p>}
        <div className="overview-grid">
          <section className="panel trend-panel"><div className="panel-heading"><div><h3>Your spending rhythm</h3><p>{money(total)} · {periodLabel(period, anchor)}</p></div></div>{periodControls}<TrendChart key={`${period}-${anchor}`} points={chartData(data.expenses, period, anchor, data.categories).slice(0, period === "Monthly" && anchor.slice(0, 7) === today().slice(0, 7) ? Number(today().slice(-2)) : undefined)} period={period}/></section>
          <section className="panel category-panel"><div className="panel-heading"><div><h3>Where it goes</h3><p>A little attention to every category</p></div></div><div className="category-legend">{categoryTotals.filter(c => c.spent > 0).slice(0, 4).map(c => <div className="category-breakdown" key={c.id}><div><Icon name={c.icon} size={14}/><span>{c.name}</span><strong>{money(c.spent, 0)}</strong></div><Progress value={percent(c.spent, total)} color={themeColor(c.color)}/></div>)}{total === 0 && <p className="muted">No spending in this period.</p>}{categoryTotals.filter(c => c.spent > 0).length > 4 && <button className="text-button" onClick={() => go("Budgets")}>View all categories<ChevronRight size={14}/></button>}</div></section>
          <section className="panel transactions-panel"><div className="panel-heading"><h3>The everyday details</h3><button className="text-button" onClick={() => go("Transactions")}>View transactions<ChevronRight size={14}/></button></div>{transactionTable()}</section>
          <section className="panel overview-goals"><div className="panel-heading"><h3>A little closer to your goals</h3><button className="text-button" onClick={() => go("Savings goals")}>View all<ChevronRight size={14}/></button></div><div className="goals-grid">{data.goals.length ? goalCards(true) : empty("What's your next big thing?", "Give it a goal and a little room to grow.", "Create a goal", () => open({ type: "goal" }))}</div></section>
        </div>
      </>}

      {view === "Transactions" && <>
        <section className="summary-strip transaction-summary"><div><span>{periodLabel(period, anchor)}</span><strong>{money(total, 0)}</strong></div><div><span>Expenses recorded</span><strong>{selected.length}</strong></div></section>
        <div className="history-controls">{periodControls}</div>
        <div className="transaction-filters"><label className="search-field"><Search size={20}/><input aria-label="Search transactions" placeholder="Search your expenses" value={search} onChange={e => { setSearch(e.target.value); setLimit(15); }}/></label><select aria-label="Filter by category" value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setLimit(15); }}><option value="all">All categories</option>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <section className="panel all-transactions">{transactionTable(true)}</section>
      </>}

      {view === "Budgets" && <>
        <section className="panel budget-summary"><div className="summary-strip"><div><span>Monthly budget</span><strong>{money(data.settings.monthlyBudget, 0)}</strong></div><div><span>Spent so far</span><strong>{money(monthlySpend, 0)}</strong></div><div><span>Still available</span><strong className={remaining < 0 ? "danger-text" : ""}>{money(remaining, 0)}</strong></div></div><Progress value={percent(monthlySpend, data.settings.monthlyBudget)}/><div className="snapshot-foot"><span>{data.settings.monthlyBudget ? percent(monthlySpend, data.settings.monthlyBudget) + "% of your monthly budget used" : "Set your monthly plan in Settings"}</span><span>{periodLabel("Monthly", today())}</span></div></section>
        <section className="panel budget-table"><div className="panel-heading"><h3>A place for every little expense</h3><button className="text-button" onClick={() => open({ type: "category" })}><Plus size={14}/>Add category</button></div><div className="budget-table-head"><span>Category</span><span>Budget usage</span><span>Spent / budget</span><span>Remaining</span><span/></div>{data.categories.map(c => { const spent = sum(inPeriod(data.expenses.filter(e => e.categoryId === c.id), "Monthly", today())); const usage = percent(spent, c.budget); return <div className="category-budget" key={c.id}><div className="budget-category-name"><CategoryBadge category={c}/><h3>{c.name}</h3></div><div className="budget-usage"><Progress value={usage} color={spent > c.budget ? "#AB4D32" : themeColor(c.color)}/><span>{c.budget === 0 ? "Unset" : usage + "%"}</span></div><p className="budget-spent">{money(spent, 0)}<span> / {money(c.budget, 0)}</span></p><p className={"budget-remaining " + (spent > c.budget ? "danger-text" : "")}>{money(c.budget - spent, 0)}</p><button className="icon-button" aria-label={"Edit " + c.name} onClick={() => open({ type: "category", record: c })}><Pencil size={16}/></button></div>; })}</section>
        <p className="footnote">Category budgets total {money(data.categories.reduce((n, c) => n + c.budget, 0))}. Your overall monthly plan is {money(data.settings.monthlyBudget)}.</p>
      </>}

      {view === "Savings goals" && <>
        <section className="summary-strip savings-summary"><div><span>{hasLinkedGoals ? "Tracked across goals" : "Total earmarked"}</span><strong>{valuedMoney(goalsSaved, 0)}<small>of {money(goalsTarget, 0)}</small></strong></div><div><span>Active goals</span><strong>{data.goals.length}</strong></div><div><span>Overall progress</span><strong>{goalsSaved === null ? "Awaiting values" : percent(goalsSaved, goalsTarget) + "% there"}</strong></div></section>
        {hasUsdLinkedGoals && <p className="valuation-note">{rateNote} <button className="text-button" onClick={() => go("Portfolio")}>View rate</button></p>}<section className="goals-grid full-goals">{data.goals.length ? goalCards() : empty("Start with something that matters", "Set a target and watch your little steps add up.", "New savings goal", () => open({ type: "goal" }))}</section>
        <div className="info-note"><Leaf size={17}/><p>Progress tracking does not move money or increase your net worth.{hasLinkedGoals && " Linked goals can use the same assets, so tracked totals may overlap and are not separate savings balances."}</p></div>
      </>}

      {view === "Portfolio" && <>
        <section className="fx-status" aria-live="polite"><div><strong>{fx.rate ? "1 USD = " + fx.rate.rate + " MYR" : fx.loading ? "Fetching USD/MYR reference rate…" : "USD/MYR rate unavailable"}</strong><p>{fx.rate ? "Frankfurter · Reference date " + fx.rate.date + " · " + (fx.cached ? "Last checked " : "Checked ") + new Date(fx.rate.checkedAt).toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" }) : "MYR balances still work. USD conversions will appear when a rate is available."}</p><small>Reference rates are published once or a few times daily. Checks automatically every minute; conversion estimates exclude exchange fees.</small>{fx.error && <p className="danger-text">{fx.error}{fx.rate ? " Using the last available reference rate." : " Totals involving USD are unavailable."}</p>}</div><button className="button small" onClick={() => void fx.refresh()} disabled={fx.loading}><RefreshCw size={15}/>{fx.loading ? "Checking…" : "Refresh rate"}</button></section>
        <section className="panel portfolio-summary"><div><span className="eyebrow">THE BIGGER PICTURE</span><h2>{valuedMoney(assetsTotal)}</h2><p>{assetsTotal === null ? "Total unavailable until all assets can be valued in MYR" : "Your total net worth · MYR"}</p></div><div className="portfolio-allocation">{(["Cash & savings", "Stocks & ETFs", "Crypto", "Other"] as const).map((type, i) => { const value = portfolioMyrValue(data.assets.filter(a => a.type === type), fx.rate); return <div key={type}><span className="legend-dot" style={{ background: colorOptions[i] }}/><span>{type}</span><strong>{valuedMoney(value)}</strong><small>{value === null || assetsTotal === null ? "—" : percent(value, assetsTotal) + "%"}</small></div>; })}</div></section>
        <section className="panel"><div className="panel-heading"><div><h3>Your assets</h3><p>Original balances in MYR or USD. USD values update with the latest available reference rate.</p></div></div>{data.assets.length ? <div className="asset-list">{data.assets.map(a => <div className="asset-row" key={a.id}><span className="soft-icon"><Wallet size={21}/></span><div className="asset-name"><strong>{a.name}</strong><small>{a.type} · {a.currency ?? "MYR"}</small></div><div className="asset-valuation"><strong>{valuedMoney(assetMyrValue(a, fx.rate))}</strong>{a.currency === "USD" && <small>{nativeMoney(a.value, "USD")}{assetMyrValue(a, fx.rate) === null ? " · Awaiting rate" : " · converted"}</small>}</div><button className="icon-button" aria-label={"Edit " + a.name} onClick={() => open({ type: "asset", record: a })}><Pencil size={16}/></button><button className="icon-button danger-text" aria-label={"Delete " + a.name} onClick={() => open({ type: "delete", kind: "assets", record: a })}><Trash2 size={16}/></button></div>)}</div> : empty("Bring your balances together", "Add a savings account, investment or other asset.", "Add an asset", () => open({ type: "asset" }))}</section>
      </>}

      {view === "Settings" && <div className="settings-grid"><section className="panel"><div className="panel-heading"><div><h3>Your monthly plan</h3><p>A simple starting point for mindful spending.</p></div><PieChart size={20}/></div><form className="settings-form" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void action(async () => pocket.saveSettings({ monthlyBudget: toCents(String(f.get("budget"))), monthlyIncome: toCents(String(f.get("income"))) }), "Your monthly plan has been updated.", false); }}><Field label="Monthly spending budget (MYR)"><input name="budget" required inputMode="decimal" defaultValue={(data.settings.monthlyBudget / 100).toFixed(2)}/></Field><Field label="Monthly income (MYR)" hint="For your own reference; income isn't included in portfolio balances."><input name="income" required inputMode="decimal" defaultValue={(data.settings.monthlyIncome / 100).toFixed(2)}/></Field><button className="button primary" disabled={working || busy}>Save monthly plan</button></form></section><section className="panel">
          <div className="panel-heading"><div><h3>Private cloud sync</h3><p>Your own private pocketbee workspace.</p></div><ShieldCheck size={21}/></div>
          <div className="settings-form">
            {session ? <>
              <p className="connection-status"><Check size={18}/>Signed in as {session.user.app_metadata.pocket_provider === "telegram" ? "your Telegram account" : session.user.email}</p>
              <p className="muted">Cloud records stay separate from device and sample data.</p>
              <div className="flex-buttons"><button className="button" onClick={pocket.refresh} disabled={cloudLoading}>Refresh data</button><button className="button" onClick={() => void action(pocket.signOut, "Signed out of cloud sync.", false)}><LogOut size={16}/>Sign out</button></div>
              <AdminEmailSignIn key={session.user.id} user={session.user} onRequest={pocket.signInAdmin}/>
            </> : <>
              <p className="muted">Telegram accounts sign in when you open the Mini App from the bot. Email sign-in links are sent by the administrator.</p>
              <AdminEmailSignIn key="signed-out" user={null} onRequest={pocket.signInAdmin}/>
              <p className="footnote">Device records stay on this browser. They are not uploaded automatically when you sign in.</p>
            </>}
          </div>
        </section><section className="panel"><div className="panel-heading"><div><h3>A copy for peace of mind</h3><p>Your data should always be yours.</p></div><ArrowDownToLine size={20}/></div><div className="settings-form"><button className="button" onClick={() => download(`pocketbee-backup-${today()}.json`, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), mode, data }, null, 2), "application/json")}><ArrowDownToLine size={16}/>Download full JSON backup</button><button className="button" onClick={() => download(`pocketbee-all-expenses-${today()}.csv`, csv(data.expenses, data.categories), "text/csv;charset=utf-8")}><ArrowDownToLine size={16}/>Export all expenses as CSV</button><p className="footnote">Currency: MYR · Reporting timezone: Asia/Kuala_Lumpur · Weeks start Monday. Import a reviewed backup once into an empty signed-in cloud workspace.</p></div></section><BackupImport cloud={mode === "cloud"} empty={!data.expenses.length && !data.assets.length && !data.goals.length} busy={busy || working} onImport={pocket.importBackup}/><section className="panel"><div className="panel-heading"><div><h3>Built for your everyday</h3><p>Less friction. A little more consistency.</p></div><Coffee size={20}/></div><div className="settings-form"><p className="muted">On your phone, use your browser's “Add to Home Screen” option for a more app-like experience.</p><p className="muted">Use the + button to record an expense. Choose a category, check the date, and save.</p>{mode === "demo" && <button className="button primary" onClick={pocket.startLocal}>Leave demo & start fresh</button>}</div></section>{formError && <div className="error-box" role="alert">{formError}</div>}</div>}
    </div></main>
    <nav className="mobile-nav" aria-label="Main navigation">
      <button type="button" className={!mobileMore && view === "Overview" ? "active" : ""} onClick={() => go("Overview")} aria-label="Overview" title="Overview" aria-current={view === "Overview" ? "page" : undefined}><Home size={25}/></button>
      <button type="button" className={!mobileMore && view === "Transactions" ? "active" : ""} onClick={() => go("Transactions")} aria-label="Transactions" title="Transactions" aria-current={view === "Transactions" ? "page" : undefined}><ReceiptText size={25}/></button>
      <button type="button" className="mobile-add" onClick={event => { event.currentTarget.focus({ preventScroll: true }); open({ type: "expense" }); }} aria-label="Add an expense" title="Add an expense" aria-haspopup="dialog"><span className="mobile-add-icon"><Plus size={26}/></span></button>
      <button type="button" className={!mobileMore && view === "Savings goals" ? "active" : ""} onClick={() => go("Savings goals")} aria-label="Savings" title="Savings" aria-current={view === "Savings goals" ? "page" : undefined}><Target size={25}/></button>
      <button type="button" className={mobileMore || ["Budgets", "Portfolio", "Settings"].includes(view) ? "active" : ""} aria-label="More" title="More" aria-expanded={mobileMore} aria-haspopup="dialog" aria-controls="mobile-more-sheet" onClick={event => { event.currentTarget.focus({ preventScroll: true }); setMobileMore(true); }}><Ellipsis size={26}/></button>
    </nav>
    {mobileMore && <Modal title="More from pocketbee" id="mobile-more-sheet" className="navigation-sheet" onClose={() => setMobileMore(false)}>
      <p className="muted">Your plan, your balances, your preferences.</p>
      <div className="mobile-more-links">{[
        { name: "Budgets" as const, icon: PieChart, description: "Plan your monthly spending" },
        { name: "Portfolio" as const, icon: Wallet, description: "Your assets and balances" },
        { name: "Settings" as const, icon: Settings2, description: "Your account and preferences" },
      ].map(item => <button type="button" key={item.name} onClick={() => go(item.name)} aria-current={view === item.name ? "page" : undefined}><span className="navigation-icon"><item.icon size={23}/></span><span><strong>{item.name}</strong><small>{item.description}</small></span><ChevronRight size={18}/></button>)}</div>
    </Modal>}
    {notice && <div className="toast" role="status"><Check size={18}/>{notice}<button className="icon-button" onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={16}/></button></div>}
    {modal?.type === "expense" && !modal.record && <ExpenseEntry ref={expenseEntry} categories={data.categories} initial={modal.repeat} busy={busy} onSave={pocket.saveExpenses} onClose={() => setModal(null)} onSingleSaved={() => { setModal(null); setNotice("Saved. You're all caught up."); }} onSavingChange={setWorking} onViewTransactions={date => { setModal(null); go("Transactions"); setSearch(""); setCategoryFilter("all"); setPeriod("Monthly"); setAnchor(date ?? today()); if (mode === "cloud") pocket.refresh(); }}/>}
    {modal && !(modal.type === "expense" && !modal.record) && <Modal key={`${modal.type}-${"record" in modal ? modal.record?.id ?? "new" : "new"}`} busy={working || busy} title={modal.type === "expense" ? "Edit expense" : modal.type === "category" ? modal.record ? "Edit category & budget" : "Make room for a new category" : modal.type === "goal" ? modal.record ? "Edit your goal" : "What are you saving for?" : modal.type === "contribute" ? "One step closer." : modal.type === "asset" ? modal.record ? "Update your asset" : "Add to your bigger picture" : "Remove this record?"} onClose={() => { if (!working) setModal(null); }}>
      {modal.type === "delete" ? <div className="modal-form"><p>Remove “{"note" in modal.record ? modal.record.note : modal.record.name}” from your {mode === "cloud" ? "cloud workspace" : "workspace"}? This cannot be undone.</p>{formError && <div className="error-box" role="alert">{formError}</div>}<div className="modal-actions"><button className="button" disabled={working} onClick={() => setModal(null)}>Keep it</button><button className="button danger-button" disabled={working || busy} onClick={() => void action(() => pocket.remove(modal.kind, modal.record.id), "Record removed.")}>{working ? "Removing…" : "Remove record"}</button></div></div> : <form onSubmit={submitRecord} className="modal-form">
      {modal.type === "expense" && <><p className="modal-subtitle">A few seconds now. A clearer picture later.</p><Field label="Amount (MYR)"><div className="amount-input"><span>RM</span><input name="amount" aria-label="Expense amount" required inputMode="decimal" placeholder="0.00" autoFocus defaultValue={modal.record ? (modal.record.amount / 100).toFixed(2) : modal.repeat ? (modal.repeat.amount / 100).toFixed(2) : ""}/></div></Field><Field label="What was it for?"><input name="note" required maxLength={160} placeholder="Coffee, groceries, a little treat…" defaultValue={modal.record?.note ?? modal.repeat?.note}/></Field><Field label="Category"><select name="categoryId" required defaultValue={modal.record?.categoryId ?? modal.repeat?.categoryId ?? data.categories.find(c => c.icon === "Utensils")?.id}>{data.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Date"><input name="date" required type="date" max={today()} defaultValue={modal.record?.date ?? today()}/></Field></>}
      {modal.type === "category" && <><Field label="Category name"><input name="name" required autoFocus maxLength={60} placeholder="Something that fits your life" defaultValue={modal.record?.name}/></Field><Field label="Monthly budget (MYR)"><input name="budget" required inputMode="decimal" defaultValue={((modal.record?.budget ?? 0) / 100).toFixed(2)}/></Field><div className="form-columns"><Field label="Colour"><select name="color" defaultValue={themeColor(modal.record?.color ?? colorOptions[0])}>{modal.record?.color && !colorOptions.includes(themeColor(modal.record.color)) && <option value={modal.record.color}>Custom colour</option>}{colorOptions.map((c, i) => <option key={c} value={c}>{HONEY_COLOR_NAMES[i]}</option>)}</select></Field><Field label="Icon"><select name="icon" defaultValue={modal.record?.icon ?? "ShoppingBag"}>{Object.keys(icons).map(icon => <option key={icon} value={icon}>{icon === "House" ? "Basket (necessities)" : icon}</option>)}</select></Field></div></>}
      {modal.type === "goal" && <><Field label="Goal name"><input name="name" required autoFocus maxLength={80} placeholder="A safety net, a dream trip…" defaultValue={modal.record?.name}/></Field><div className="form-columns"><Field label="Target (MYR)"><input name="target" required inputMode="decimal" placeholder="10000.00" defaultValue={modal.record ? (modal.record.target / 100).toFixed(2) : ""}/></Field></div><GoalProgressFields record={modal.record} assets={data.assets} rate={fx.rate}/><Field label="Target date (optional)"><input name="deadline" type="date" defaultValue={modal.record?.deadline ?? ""}/></Field><Field label="Colour"><select name="color" defaultValue={themeColor(modal.record?.color ?? colorOptions[1])}>{modal.record?.color && !colorOptions.includes(themeColor(modal.record.color)) && <option value={modal.record.color}>Custom colour</option>}{colorOptions.map((c, i) => <option key={c} value={c}>{HONEY_COLOR_NAMES[i]}</option>)}</select></Field></>}
      {modal.type === "contribute" && <><p className="modal-subtitle">For <strong>{modal.record.name}</strong>. You've already saved {money(modal.record.saved)}.</p><Field label="Amount to add (MYR)"><input name="amount" required inputMode="decimal" placeholder="0.00" autoFocus/></Field><p className="footnote">Progress tracking only. No money is transferred.</p></>}
      {modal.type === "asset" && <AssetFields record={modal.record} rate={fx.rate}/>}
      {formError && <div className="error-box" role="alert">{formError}</div>}<div className="modal-actions"><button type="button" className="button" disabled={working} onClick={() => setModal(null)}>Cancel</button><button className="button primary" disabled={working || busy}>{working ? "Saving…" : modal.type === "expense" ? "Save expense" : modal.type === "contribute" ? "Add savings" : "Save changes"}<Check size={16}/></button></div></form>}
    </Modal>}
  </div>;
}
