"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CalendarDays, Check, ChevronLeft, Fuel, Gift, Pencil, Plane, Plus, Repeat, ShoppingBag, ShoppingBasket, Trash2, Utensils } from "lucide-react";
import Modal from "@/components/modal";
import { MAX_EXPENSE_BATCH, draftTotal, prepareExpenseBatch, validateExpenseDraft, type ExpenseDraft, type ExpenseErrors } from "@/lib/expense-batch";
import { dateObject, money, today, validDate, type Category, type Expense } from "@/lib/model";

export type ExpenseEntryHandle = { requestClose: () => void };
type Props = { categories: Category[]; initial?: Expense; busy: boolean; onSave: (rows: Expense[]) => Promise<void>; onClose: () => void; onSingleSaved: () => void; onViewTransactions: (date?: string) => void; onSavingChange: (saving: boolean) => void };
const categoryIcons = { Repeat, House: ShoppingBasket, ShoppingBasket, Utensils, Fuel, Gift, Plane, ShoppingBag };
function CategoryIcon({ category }: { category?: Category }) { const Icon = categoryIcons[category?.icon as keyof typeof categoryIcons] ?? ShoppingBag; return <Icon size={19} strokeWidth={1.7}/>; }
const dateLabel = (date: string) => dateObject(date).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
function freshDraft(date: string, categoryId = ""): ExpenseDraft { return { id: crypto.randomUUID(), amount: "", note: "", categoryId, date }; }

export default forwardRef<ExpenseEntryHandle, Props>(function ExpenseEntry({ categories, initial, busy, onSave, onClose, onSingleSaved, onViewTransactions, onSavingChange }, ref) {
  const [entryMode, setEntryMode] = useState<"single" | "multiple">("single");
  const [single, setSingle] = useState<ExpenseDraft>(() => ({ ...freshDraft(today(), initial?.categoryId ?? categories.find(category => category.icon === "Utensils")?.id), ...(initial ? { note: initial.note, amount: (initial.amount / 100).toFixed(2) } : {}) }));
  const [rows, setRows] = useState<ExpenseDraft[]>([]);
  const [defaultDate, setDefaultDate] = useState(today);
  const [stage, setStage] = useState<"entry" | "review" | "success" | "discard">("entry");
  const [previousStage, setPreviousStage] = useState<"entry" | "review">("entry");
  const [review, setReview] = useState<Expense[]>([]);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const saveLock = useRef(false);
  const editFocus = useRef<string | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const activeRows = entryMode === "multiple" ? rows : [single];
  const total = stage === "entry" ? draftTotal(activeRows) : review.reduce((value, row) => value + row.amount, 0);
  const dirty = !!initial || [single, ...rows].some(row => row.note.trim() || row.amount.trim());
  const locked = saving || busy;
  const count = stage === "entry" ? activeRows.length : review.length;
  const noun = `${count} expense${count === 1 ? "" : "s"}`;
  const viewTransactions = () => onViewTransactions(review.map(row => row.date).sort().at(-1));

  function requestClose() {
    if (saveLock.current || locked) return;
    if (stage === "discard") { setStage(previousStage); return; }
    if (stage === "success" || !dirty) { onClose(); return; }
    setPreviousStage(stage); setStage("discard");
  }
  useImperativeHandle(ref, () => ({ requestClose }));
  useEffect(() => {
    if (!dirty || stage === "success") return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, stage]);
  useEffect(() => {
    const dialog = content.current?.closest("dialog");
    if (stage !== "entry") {
      dialog?.scrollTo({ top: 0, behavior: "instant" });
      dialog?.querySelector<HTMLHeadingElement>("h2")?.focus({ preventScroll: true });
    }
    if (stage === "entry" && editFocus.current) {
      content.current?.querySelector<HTMLInputElement>(`[id="${editFocus.current}"]`)?.focus();
      editFocus.current = null;
    }
  }, [stage, rows.length]);

  function changeMode(next: "single" | "multiple") {
    if (locked) return;
    if (next === "multiple" && !rows.length) setRows([{ ...single }, freshDraft(defaultDate)]);
    setEntryMode(next); setShowErrors(false); setError("");
  }
  function update(id: string, field: keyof ExpenseErrors, value: string) {
    if (entryMode === "single") setSingle(current => ({ ...current, [field]: value }));
    else setRows(current => current.map(row => row.id === id ? { ...row, [field]: value } : row));
    setError("");
  }
  function reviewEntries() {
    setShowErrors(true); setError("");
    const invalid = activeRows.find(row => Object.keys(validateExpenseDraft(row, categories, today())).length);
    if (invalid) {
      const firstField = Object.keys(validateExpenseDraft(invalid, categories, today()))[0];
      content.current?.querySelector<HTMLInputElement>(`[id="expense-${invalid.id}-${firstField}"]`)?.focus();
      return;
    }
    try {
      const prepared = prepareExpenseBatch(activeRows, categories, today(), new Date().toISOString());
      setReview(prepared); setStage("review");
      if (entryMode === "single") void saveAll(prepared);
    }
    catch (issue) { setError(issue instanceof Error ? issue.message : "Check your expenses."); }
  }
  async function saveAll(records = review) {
    if (saveLock.current || locked) return;
    saveLock.current = true; setSaving(true); onSavingChange(true); setAttempted(true); setError("");
    try { await onSave(records); if (entryMode === "single") onSingleSaved(); else setStage("success"); }
    catch (issue) { setError(`${issue instanceof Error ? issue.message : "Could not confirm saving."} Your entries are kept here. Retry to confirm this same batch without adding duplicates.`); }
    finally { saveLock.current = false; setSaving(false); onSavingChange(false); }
  }
  function restart() {
    setSingle(freshDraft(today(), categories.find(category => category.icon === "Utensils")?.id));
    setRows(entryMode === "multiple" ? [freshDraft(today()), freshDraft(today())] : []);
    setDefaultDate(today()); setReview([]); setAttempted(false); setError(""); setShowErrors(false); setStage("entry");
  }
  function field(row: ExpenseDraft, name: keyof ExpenseErrors, label: string, errors: ExpenseErrors) {
    const id = `expense-${row.id}-${name}`;
    const props = { id, value: row[name], disabled: locked, "aria-label": label, "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `${id}-error` : undefined, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => update(row.id, name, event.target.value) };
    return <label className={`field expense-field expense-${name}`}><span>{label}</span>{name === "categoryId" ? <select {...props}><option value="">Choose category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select> : <input {...props} type={name === "date" ? "date" : "text"} onInput={name === "date" ? event => update(row.id, name, event.currentTarget.value) : undefined} inputMode={name === "amount" ? "decimal" : undefined} max={name === "date" ? today() : undefined} maxLength={name === "note" ? 160 : undefined} placeholder={name === "amount" ? "0.00" : name === "note" ? "What was it for?" : undefined} autoComplete="off"/>}{errors[name] && <small className="danger-text" id={`${id}-error`}>{errors[name]}</small>}</label>;
  }

  return <Modal id="expense-entry" className={`expense-entry-dialog ${entryMode === "multiple" && stage === "entry" ? "expense-entry-wide" : ""}`} title={stage === "review" ? "Review expenses" : stage === "success" ? "All caught up." : stage === "discard" ? attempted ? "Leave this batch?" : "Discard this draft?" : "Add expenses"} busy={locked} onClose={requestClose}>
    <div ref={content} className="expense-entry-content">
      {stage === "entry" && <form noValidate onSubmit={event => { event.preventDefault(); reviewEntries(); }}>
        <div className="expense-entry-body"><p className="modal-subtitle">{entryMode === "multiple" ? "Catch up on a few little spendings." : "A few seconds now. A clearer picture later."}</p>
          <div className="segmented expense-mode" role="group" aria-label="Expense entry mode"><button type="button" disabled={locked} aria-pressed={entryMode === "single"} className={entryMode === "single" ? "active" : ""} onClick={() => changeMode("single")}>Single</button><button type="button" disabled={locked} aria-pressed={entryMode === "multiple"} className={entryMode === "multiple" ? "active" : ""} onClick={() => changeMode("multiple")}>Multiple</button></div>
          {entryMode === "multiple" && <div className="batch-date"><CalendarDays size={20}/><label className="field"><span>Default date</span><input type="date" aria-label="Default date" value={defaultDate} max={today()} disabled={locked} onInput={event => setDefaultDate(event.currentTarget.value)} onChange={event => setDefaultDate(event.target.value)}/></label><p>New rows use this date. Existing dates stay as entered.</p></div>}
          <div className={`expense-drafts ${entryMode}`}>
            {activeRows.map((row, index) => {
              const errors = showErrors ? validateExpenseDraft(row, categories, today()) : {};
              return <fieldset className="expense-draft" key={row.id} disabled={locked}><legend className="sr-only">Expense {index + 1}</legend>{entryMode === "multiple" && <div className="expense-row-heading"><span>{String(index + 1).padStart(2, "0")}</span><button type="button" className="icon-button" aria-label={`Remove expense ${index + 1}`} disabled={locked || rows.length === 1} onClick={() => setRows(current => current.filter(item => item.id !== row.id))}><Trash2 size={17}/></button></div>}
                {field(row, "note", "What was it for?", errors)}{field(row, "amount", "Amount (MYR)", errors)}{field(row, "categoryId", "Category", errors)}{field(row, "date", "Date", errors)}
              </fieldset>;
            })}
          </div>
          {entryMode === "multiple" && <><button type="button" className="button expense-add-row" disabled={locked || rows.length >= MAX_EXPENSE_BATCH || !validDate(defaultDate) || defaultDate > today()} onClick={() => { const row = freshDraft(defaultDate); editFocus.current = `expense-${row.id}-note`; setRows(current => [...current, row]); }}><Plus size={19}/>Add another expense</button><p className="footnote">{rows.length} of {MAX_EXPENSE_BATCH} entries · All amounts are in MYR.</p></>}
          {error && <p className="error-box" role="alert">{error}</p>}
        </div>
        <div className="expense-entry-footer"><div className="expense-total" aria-live="polite"><span>{noun}</span><strong>{money(total)}</strong></div><div className="expense-entry-actions"><button type="button" className="button" disabled={locked} onClick={requestClose}>Cancel</button><button type="submit" className="button primary" disabled={locked}>{entryMode === "single" ? "Save expense" : `Review ${noun}`}</button></div></div>
      </form>}
      {stage === "review" && <>
        <div className="expense-entry-body"><button type="button" className="text-button expense-back" disabled={locked || attempted} onClick={() => setStage("entry")}><ChevronLeft size={18}/>Back to editing</button><p className="modal-subtitle">One final look before you save.</p><div className="expense-review-total"><span>{noun.toUpperCase()}</span><strong>{money(total)}</strong><small>{review.length && dateLabel([...review].sort((a, b) => a.date.localeCompare(b.date))[0].date)}{new Set(review.map(row => row.date)).size > 1 && ` – ${dateLabel([...review].sort((a, b) => b.date.localeCompare(a.date))[0].date)}`} · MYR</small></div>
          <div className="expense-review-list">{review.map((row, index) => <div className="expense-review-row" key={row.id}><span className="expense-review-icon"><CategoryIcon category={categories.find(category => category.id === row.categoryId)}/></span><div><strong>{row.note}</strong><small>{categories.find(category => category.id === row.categoryId)?.name}</small><small>{dateLabel(row.date)}</small></div><div className="expense-review-amount"><strong>{money(row.amount)}</strong><button type="button" className="icon-button" disabled={locked || attempted} aria-label={`Edit expense ${index + 1}`} onClick={() => { editFocus.current = `expense-${row.id}-note`; setStage("entry"); }}><Pencil size={16}/></button></div></div>)}</div>
          <p className="footnote">Each entry is saved as a separate expense.{!attempted && " Nothing is saved until you confirm."}</p>{error && <p className="error-box" role="alert">{error}</p>}{error && <button type="button" className="text-button" disabled={locked} onClick={viewTransactions}>Check transactions instead</button>}
        </div><div className="expense-entry-footer"><div className="expense-total"><span>{noun}</span><strong>{money(total)}</strong></div><button type="button" className="button primary expense-save-all" disabled={locked} onClick={() => void saveAll()}>{saving ? "Saving…" : error ? `Retry saving ${noun}` : `Save ${noun}`}<Check size={18}/></button></div>
      </>}
      {stage === "success" && <div className="expense-entry-body expense-success"><span className="expense-success-mark"><Check size={40}/></span><h3>All {noun} saved.</h3><p>{money(total)}, thoughtfully tracked.</p><p className="footnote">Added to your transactions.</p><div className="expense-review-list">{review.map(row => <div className="expense-success-row" key={row.id}><CategoryIcon category={categories.find(category => category.id === row.categoryId)}/><div><strong>{row.note}</strong><small>{dateLabel(row.date)}</small></div><strong>{money(row.amount)}</strong></div>)}</div><button type="button" className="button primary" onClick={viewTransactions}>View transactions</button><button type="button" className="button" onClick={restart}>Add more expenses</button></div>}
      {stage === "discard" && <div className="expense-entry-body"><p>{attempted ? "A save was requested, but may not have been confirmed. Retry the same batch or check transactions before entering these expenses again." : "Your entries haven’t been saved. Keep editing, or discard this draft."}</p><div className="modal-actions"><button type="button" className="button" onClick={() => setStage(previousStage)}>{attempted ? "Return to review" : "Keep editing"}</button><button type="button" className="button primary" onClick={attempted ? viewTransactions : onClose}>{attempted ? "Check transactions" : "Discard draft"}</button></div></div>}
    </div>
  </Modal>;
});
