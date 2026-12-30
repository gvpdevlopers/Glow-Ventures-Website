import { useCallback, useEffect, useRef, useState } from "react";

/* Where a save stands, for <SaveStatus> or <SaveBar result>: idle, saving, saved (clears itself after a
   moment) or failed (stays until the next try). mark("saving"), mark("saved"), mark("failed", message). */
export function useSaveStatus(holdSaved = 2500) {
  const [status, setStatus] = useState({ state: "idle", message: "" });
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const mark = useCallback((state, message = "") => {
    clearTimeout(timer.current);
    setStatus({ state, message });
    if (state === "saved") timer.current = setTimeout(() => setStatus({ state: "idle", message: "" }), holdSaved);
  }, [holdSaved]);
  return [status, mark];
}

/* Plain words for the browser's own checks, so each field can say what to fix. */
const describe = (el) => {
  const v = el.validity;
  if (el.dataset.error) return el.dataset.error;
  if (v.valueMissing && el.dataset.errorMissing) return el.dataset.errorMissing;
  if (v.valueMissing) return el.type === "checkbox" ? "Tick this to continue." : "Fill this in.";
  if (v.typeMismatch && el.type === "email") return "Enter an email address, like name@example.com.";
  if (v.typeMismatch) return "Check the format.";
  if (v.badInput) return "Enter a number.";
  if (v.tooShort) return `Use at least ${el.minLength} characters.`;
  if (v.tooLong) return `Use ${el.maxLength} characters or fewer.`;
  if (v.rangeUnderflow) return `Enter ${el.min} or more.`;
  if (v.rangeOverflow) return `Enter ${el.max} or less.`;
  if (v.stepMismatch) return el.step === "1" ? "Enter a whole number." : "Use up to two decimal places.";
  if (v.patternMismatch) return el.title || "Check the format.";
  return el.validationMessage || "Check this field.";
};

const focusable = "input:not([type=hidden]):not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled),[tabindex]:not([tabindex='-1'])";

/*
 * Errors that sit beside their fields. The browser still checks required, type, min and so on;
 * this hook catches each failed field, keeps its message by the field's name, hides the
 * browser's popup and moves focus to the first one. A message goes once its field is fixed.
 * Checks the browser can't make go through showError(name, message), which focuses
 * the field or the element marked data-field="name".
 */
export function useFieldErrors() {
  const [errors, setErrors] = useState({});
  const formEl = useRef(null);
  const pending = useRef(null);
  const timer = useRef(0);
  const listeners = useRef(null);

  const focusField = useCallback((name) => {
    const form = formEl.current;
    if (!form) return;
    const target = form.querySelector(`[name="${CSS.escape(name)}"]`) || form.querySelector(`[data-field="${CSS.escape(name)}"]`);
    if (!target) return;
    const el = target.matches(focusable) ? target : target.querySelector(focusable) || target;
    el.scrollIntoView?.({ block: "center", behavior: "smooth" });
    el.focus?.({ preventScroll: true });
  }, []);

  const formRef = useCallback((node) => {
    if (formEl.current && listeners.current) {
      formEl.current.removeEventListener("invalid", listeners.current.invalid, true);
      formEl.current.removeEventListener("input", listeners.current.input, true);
      formEl.current.removeEventListener("change", listeners.current.input, true);
    }
    formEl.current = node;
    if (!node) return;
    const invalid = (event) => {
      const el = event.target;
      if (!el.name) return;
      event.preventDefault();
      const message = describe(el);
      setErrors((current) => (current[el.name] === message ? current : { ...current, [el.name]: message }));
      // Focus the earliest failed field once the browser has checked them all.
      // (A microtask would run after each field's check, so the last one would win.)
      pending.current = pending.current && pending.current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING ? el : pending.current || el;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const first = pending.current;
        pending.current = null;
        first?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        first?.focus?.({ preventScroll: true });
      });
    };
    const input = (event) => {
      const name = event.target.name || event.target.closest?.("[data-field]")?.dataset.field;
      if (!name) return;
      // Wait for React to take the typed value first: re-rendering inside this listener
      // would put the old value back before React's own change handler sees the new one.
      // A field the browser still rejects keeps its message until it is fixed.
      const el = event.target;
      setTimeout(() => el.validity && !el.validity.valid ? undefined : setErrors((current) => {
        if (!(name in current)) return current;
        const next = { ...current };
        delete next[name];
        return next;
      }));
    };
    listeners.current = { invalid, input };
    node.addEventListener("invalid", invalid, true);
    node.addEventListener("input", input, true);
    node.addEventListener("change", input, true);
  }, []);

  const showError = useCallback((name, message) => {
    setErrors((current) => ({ ...current, [name]: message }));
    setTimeout(() => focusField(name));
  }, [focusField]);

  const clearError = useCallback((name) => setErrors((current) => {
    if (!(name in current)) return current;
    const next = { ...current };
    delete next[name];
    return next;
  }), []);

  const clearErrors = useCallback(() => setErrors({}), []);

  /* Props for an input: its name, and the link to its message when there is one. */
  const fieldProps = useCallback((name, hintId) => {
    const ids = [errors[name] ? `${name}-error` : "", hintId || ""].filter(Boolean).join(" ");
    return { name, "aria-invalid": errors[name] ? true : undefined, "aria-describedby": ids || undefined };
  }, [errors]);

  return { errors, formRef, fieldProps, showError, clearError, clearErrors };
}

/*
 * Points a server message at the field it is about, by the words in it.
 * matchField("Email is already registered.", { email: /email/i }) gives "email".
 */
export function matchField(message, rules) {
  for (const [name, pattern] of Object.entries(rules)) if (pattern.test(String(message || ""))) return name;
  return "";
}
