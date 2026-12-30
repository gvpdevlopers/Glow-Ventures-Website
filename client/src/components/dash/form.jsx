import { AlertCircle, Check, Loader2 } from "lucide-react";

/* The line beside a save button: Saving…, then Saved (or what went wrong). Takes useSaveStatus()'s status.
   It is always in the page, empty when idle, so screen readers hear each change. */
export function SaveStatus({ status, className = "" }) {
  const { state, message } = status || {};
  return (
    <p className={`dash-save-status ${className}`} data-state={state} role="status">
      {state === "saving" && <><Loader2 size={14} className="animate-spin" aria-hidden="true" /><span>Saving…</span></>}
      {state === "saved" && <><Check size={14} aria-hidden="true" /><span>{message || "Saved"}</span></>}
      {state === "failed" && <><AlertCircle size={14} aria-hidden="true" /><span>{message || "Couldn't save. Try again."}</span></>}
    </p>
  );
}

/* The message under a field. Its id is "<name>-error", which fieldProps(name) points the field at. */
export function FieldError({ name, errors }) {
  const message = errors?.[name];
  if (!message) return null;
  return (
    <p id={`${name}-error`} className="dash-field-error">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

/* One group of a form: a short title, an optional line on what it decides, then its fields. */
export function FormSection({ title, description, children, className = "", ...rest }) {
  return (
    <fieldset className={`dash-form-section ${className}`} {...rest}>
      <legend className="dash-form-section__title">{title}</legend>
      {description && <p className="dash-form-section__note">{description}</p>}
      <div className="dash-form-section__body">{children}</div>
    </fieldset>
  );
}
