import { Check, Copy, ExternalLink } from "lucide-react";
import { inputClass } from "./editorUtils";
import { useCopy } from "./editorHooks";

// Components the HR editors share: the hiring process page and the billing form.

export function Field({ id, label, hint, value, onChange, max, multiline = false, rows = 2, required = false, placeholder, onRemove, removeLabel, type = "text", inputMode, autoComplete }) {
  const Control = multiline ? "textarea" : "input";
  const left = max - value.length;
  return <div className="min-w-0">
    <div className="flex items-baseline justify-between gap-3">
      <label htmlFor={id} className="text-sm font-medium text-zinc-800">{label}</label>
      {onRemove
        ? <button type="button" onClick={onRemove} aria-label={removeLabel} className="hr-remove-link">Remove</button>
        : !required && <span className="text-xs text-zinc-500">Optional</span>}
    </div>
    {hint && <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-zinc-500">{hint}</p>}
    <Control id={id} value={value} onChange={(event) => onChange(event.target.value)} maxLength={max} required={required}
      rows={multiline ? rows : undefined} type={multiline ? undefined : type} inputMode={inputMode} autoComplete={autoComplete}
      placeholder={placeholder} aria-describedby={hint ? `${id}-hint` : undefined}
      className={`${inputClass}${multiline ? " hr-input--grow" : " min-h-11"}`} />
    {left <= max * 0.15 && <p className="mt-1 text-right text-xs text-zinc-500">{left} {left === 1 ? "character" : "characters"} left</p>}
  </div>;
}

export function IconButton({ id, label, onClick, disabled, children, tone = "secondary" }) {
  return <button id={id} type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
    className={`dashboard-action dashboard-action--${tone} dashboard-action--icon dashboard-action--compact`}>{children}</button>;
}

export function ShareCard({ link, title, description, label }) {
  const [copied, copy] = useCopy();
  const id = `share-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return <section aria-labelledby={id} className="rounded-xl border border-zinc-200 bg-white p-5">
    <h2 id={id} className="text-sm font-semibold text-zinc-900">{title}</h2>
    <p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p>
    <input readOnly value={link} onFocus={(event) => event.target.select()} aria-label={label}
      className="mt-3 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700" />
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" onClick={() => copy(link)} className="dashboard-action dashboard-action--secondary">
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? "Copied" : "Copy link"}
      </button>
      <a href={link} target="_blank" rel="noopener" className="dashboard-action dashboard-action--tertiary">
        <ExternalLink size={15} aria-hidden="true" />Open page<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  </section>;
}

/** Shown when someone else saved first; their version replaces this one on reload. */
export function ConflictBanner({ what, onReload }) {
  return <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
    <p className="font-medium">Someone else saved {what} while you were editing.</p>
    <p className="mt-1">Load their version to continue. Your unsaved changes will be replaced, so copy anything you want to keep first.</p>
    <button type="button" className="dashboard-action dashboard-action--secondary mt-3" onClick={onReload}>Load the latest version</button>
  </div>;
}

// The save bar is shared with the rest of the hub.
export { SaveBar } from "../../components/dash";
