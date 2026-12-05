"use client";

import { useState } from "react";
import { Link2 } from "lucide-react";
import { money, toCents, type Asset, type Goal, type GoalSource } from "@/lib/model";
import { assetMyrValue, goalValue, type ExchangeRate } from "@/lib/portfolio";

export function AssetFields({ record, rate }: { record?: Asset; rate: ExchangeRate | null }) {
  const [currency, setCurrency] = useState<"MYR" | "USD">(record?.currency ?? "MYR");
  const [amount, setAmount] = useState(record ? (record.value / 100).toFixed(2) : "");
  let converted: number | null = null;
  try { converted = assetMyrValue({ value: toCents(amount), currency } as Asset, rate); } catch { /* Preview only. Submission validates the amount. */ }
  return <>
    <label className="field"><span>Asset name</span><input name="name" required autoFocus maxLength={80} placeholder="Savings account, index funds…" defaultValue={record?.name}/></label>
    <label className="field"><span>Asset type</span><select name="type" defaultValue={record?.type ?? "Cash & savings"}>{["Cash & savings", "Stocks & ETFs", "Crypto", "Other"].map(type => <option key={type}>{type}</option>)}</select></label>
    <div className="form-columns">
      <label className="field"><span>Currency</span><select name="currency" value={currency} onChange={event => setCurrency(event.target.value as "MYR" | "USD")}><option value="MYR">MYR · Malaysian ringgit</option><option value="USD">USD · US dollar</option></select></label>
      <label className="field"><span>Current value ({currency})</span><input name="value" required inputMode="decimal" placeholder="0.00" value={amount} onChange={event => setAmount(event.target.value)}/></label>
    </div>
    {currency === "USD" && <div className="valuation-preview" aria-live="polite"><span>Estimated value in MYR</span><strong>{converted === null ? "Awaiting value / rate" : money(converted)}</strong><small>{rate ? `1 USD = ${rate.rate} MYR · Reference date ${rate.date}` : "You can save the USD balance now. MYR totals will appear when the rate is available."}</small></div>}
    <p className="footnote">Keep the balance in its original currency. USD assets are automatically revalued in MYR using the latest available reference rate.</p>
  </>;
}

export function GoalProgressFields({ record, assets, rate }: { record?: Goal; assets: Asset[]; rate: ExchangeRate | null }) {
  const [source, setSource] = useState<GoalSource>(record?.source ?? "manual");
  const [assetIds, setAssetIds] = useState<string[]>(record?.assetIds ?? []);
  const [manualAmount, setManualAmount] = useState(((record?.saved ?? 0) / 100).toFixed(2));
  const linked = source !== "manual";
  const preview = goalValue({ source, assetIds, saved: 0 } as Goal, assets, rate);
  return <fieldset className="goal-source-fields">
    <legend>Already saved</legend>
    <input type="hidden" name="goalSource" value={source}/>
    <div className="source-toggle" role="group" aria-label="Savings progress source">
      <button type="button" aria-pressed={!linked} onClick={() => { if (linked && preview !== null) setManualAmount((preview / 100).toFixed(2)); setSource("manual"); }}>Enter amount</button>
      <button type="button" aria-pressed={linked} onClick={() => setSource(record?.source && record.source !== "manual" ? record.source : "net_worth")}><Link2 size={15}/>Link portfolio</button>
    </div>
    {linked && <>
      <label className="field"><span>Link to</span><select value={source} onChange={event => setSource(event.target.value as GoalSource)}><option value="net_worth">Total net worth · all assets</option><option value="assets">Choose portfolio assets</option></select></label>
      {source === "assets" && <div className="linked-asset-options" role="group" aria-label="Choose linked assets">
        {assets.length === 0 && <p className="muted">Add an asset to your portfolio first, or link total net worth.</p>}
        {assets.map(asset => <label key={asset.id}><input type="checkbox" name="assetIds" value={asset.id} checked={assetIds.includes(asset.id)} onChange={event => setAssetIds(ids => event.target.checked ? [...ids, asset.id] : ids.filter(id => id !== asset.id))}/><span>{asset.name}<small>{asset.currency ?? "MYR"} · {asset.type}</small></span><strong>{assetMyrValue(asset, rate) === null ? "Awaiting rate" : money(assetMyrValue(asset, rate)!)}</strong></label>)}
        {assetIds.some(id => !assets.some(asset => asset.id === id)) && <p className="danger-text small-text">A previously linked asset was removed. Choose the assets to use now.</p>}
      </div>}
    </>}
    <label className="field"><span>Already saved (MYR)</span><input name="saved" inputMode="decimal" required={!linked} readOnly={linked} value={linked ? preview === null ? "" : (preview / 100).toFixed(2) : manualAmount} onChange={event => setManualAmount(event.target.value)} placeholder={linked ? "Awaiting portfolio value" : "0.00"}/></label>
    <p className="footnote">{linked ? "Updates automatically when the linked balances or USD/MYR rate change. This tracks progress; it does not reserve or transfer money." : "Update this amount yourself or add savings to your goal later."}</p>
  </fieldset>;
}
