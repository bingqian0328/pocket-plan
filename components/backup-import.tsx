"use client";
import { useState } from "react";
import { prepareImport } from "@/lib/import";
import { money, type Data } from "@/lib/model";

export default function BackupImport({ cloud, empty, busy, onImport }: { cloud: boolean; empty: boolean; busy: boolean; onImport: (data: Data) => Promise<void> }) {
  const [preview, setPreview] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [success, setSuccess] = useState(false);
  return <section className="panel"><div className="panel-heading"><div><h3>Bring your records with you</h3><p>Review a backup before copying it to your private cloud.</p></div></div><div className="settings-form">
    {!cloud ? <p className="muted">Download your full JSON backup from this browser first. Open Pocket Plan in Telegram, then choose that file here in your signed-in cloud workspace. Device data stays in this browser until you import it.</p> : <>
      <p className="muted">Import once into an empty cloud workspace. This copies expenses, goals and original MYR/USD balances, and replaces the starting categories, budgets and monthly plan. Your backup file stays unchanged.</p>
      <label className="field"><span>Pocket Plan JSON backup</span><input type="file" accept="application/json,.json" disabled={busy || working || !empty || success} onChange={async e => {
        setError(""); setPreview(null); const file = e.target.files?.[0]; if (!file) return;
        try { if (file.size > 5_000_000) throw new Error("Choose a backup smaller than 5 MB."); setPreview(prepareImport(await file.text())); }
        catch (issue) { setError(issue instanceof Error ? issue.message : "Could not read this backup."); }
      }}/></label>
      {!empty && !success && <p className="footnote">This workspace already has records. Import is disabled to protect them.</p>}
      {preview && <div className="setup-note"><strong>Ready to copy to this cloud account</strong><p>{preview.expenses.length} expenses · {preview.assets.length} assets · {preview.goals.length} goals · {preview.categories.length} categories</p><p>Monthly budget: {money(preview.settings.monthlyBudget)} · Monthly income: {money(preview.settings.monthlyIncome)}</p><details><summary>Review records and balances</summary>{preview.categories.map(c => <p key={c.id}>{c.name} · budget {money(c.budget)}</p>)}{preview.assets.map(a => <p key={a.id}>{a.name} · {a.currency ?? "MYR"} {(a.value / 100).toFixed(2)}</p>)}{preview.goals.map(g => <p key={g.id}>{g.name} · target {money(g.target)} · {g.source === "manual" ? `saved ${money(g.saved)}` : g.source === "net_worth" ? "tracks total net worth" : "tracks selected assets"}</p>)}{preview.expenses.map(e => <p key={e.id}>{e.date} · {e.note} · {money(e.amount)}</p>)}</details></div>}
      {preview && <button className="button primary" disabled={busy || working || !empty} onClick={async () => { setWorking(true); setError(""); try { await onImport(preview); setPreview(null); setSuccess(true); } catch (issue) { setError(issue instanceof Error ? issue.message : "Import failed. No partial changes were saved."); } finally { setWorking(false); } }}>{working ? "Copying records…" : "Copy reviewed backup to cloud"}</button>}
      {success && <p role="status">Your records have been copied to cloud. The original backup and device records are unchanged.</p>}
    </>}
    {error && <div className="error-box" role="alert">{error}</div>}
  </div></section>;
}
