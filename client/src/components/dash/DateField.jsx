// A drop-in replacement for <input type="date"> that looks the same in every browser and theme.
// The trigger stays a real (read-only) input, so it keeps whatever field styling the page gives inputs.
// value / min / max are "YYYY-MM-DD" strings; onChange receives { target: { value, name, id } }.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import "./date-field.css";

const pad = (n) => String(n).padStart(2, "0");
const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d, n) => {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
};
const sameDay = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const display = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const monthTitle = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short" });
const dayLabel = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDateValue(value) {
  const d = fromIso(value);
  return d ? display.format(d) : "";
}

export default function DateField({
  value = "", onChange, min, max, disabled = false, required = false, id, name,
  placeholder = "Select date", className = "", wrapperClassName = "", icon = false,
  "aria-label": ariaLabel, "aria-labelledby": ariaLabelledby, "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid, "aria-required": ariaRequired, clearable,
}) {
  const autoId = useId();
  const inputId = id || `date-${autoId}`;
  const gridId = `${inputId}-calendar`;
  const inputRef = useRef(null);
  const popRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("days");
  const selected = fromIso(value);
  const minDate = fromIso(min);
  const maxDate = fromIso(max);
  const clamp = (d) => (minDate && d < minDate ? minDate : maxDate && d > maxDate ? maxDate : d);
  const [focus, setFocus] = useState(() => clamp(selected || new Date()));
  const [pos, setPos] = useState(null);
  const [host, setHost] = useState(null);
  const canClear = (clearable ?? !required) && Boolean(value);

  const outOfRange = (d) => (minDate && d < minDate) || (maxDate && d > maxDate);
  const emit = (next) => onChange?.({ target: { value: next, name, id: inputId } });

  const show = () => {
    if (disabled) return;
    setFocus(clamp(fromIso(value) || new Date()));
    setView("days");
    // Inside a modal dialog everything outside it is inert, so the calendar opens within the dialog.
    setHost(inputRef.current?.closest("dialog[open], [role='dialog'], [role='alertdialog']") || document.body);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) inputRef.current?.focus();
  };
  const pick = (d) => {
    if (outOfRange(d)) return;
    emit(toIso(d));
    close();
  };

  // Place the popover under the field, or above it when there is no room below.
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      const pop = popRef.current;
      if (!rect || !pop) return;
      const h = pop.offsetHeight, w = pop.offsetWidth, gap = 6;
      const below = window.innerHeight - rect.bottom;
      const top = below < h + gap && rect.top > h + gap ? rect.top - h - gap : rect.bottom + gap;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8));
      // A transformed container becomes the reference box for position: fixed.
      const box = host && host !== document.body && getComputedStyle(host).transform !== "none"
        ? host.getBoundingClientRect() : { top: 0, left: 0 };
      setPos({ top: top - box.top, left: left - box.left });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, view, host]);

  // Close on a press outside the field and the popover.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => {
      if (popRef.current?.contains(event.target) || inputRef.current?.contains(event.target)) return;
      close(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);

  // Keep keyboard focus on the active day.
  useEffect(() => {
    if (!open || !pos) return;
    const target = popRef.current?.querySelector(view === "days" ? '[data-focus="true"]' : '[data-month-focus="true"]');
    target?.focus({ preventScroll: true });
  }, [open, pos, focus, view]);

  const weeks = useMemo(() => {
    const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
    const start = addDays(first, -first.getDay());
    return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  }, [focus]);

  const moveFocus = (next) => setFocus(clamp(next));
  const onGridKey = (event) => {
    const keys = {
      ArrowLeft: () => addDays(focus, -1), ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7), ArrowDown: () => addDays(focus, 7),
      Home: () => addDays(focus, -focus.getDay()), End: () => addDays(focus, 6 - focus.getDay()),
      PageUp: () => addMonths(focus, event.shiftKey ? -12 : -1), PageDown: () => addMonths(focus, event.shiftKey ? 12 : 1),
    };
    if (keys[event.key]) { event.preventDefault(); moveFocus(keys[event.key]()); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(focus); }
  };
  const onPopKey = (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Tab") {
      const items = [...popRef.current.querySelectorAll("button:not([disabled]):not([tabindex='-1'])")];
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  const onInputKey = (event) => {
    if (["Enter", " ", "ArrowDown"].includes(event.key)) { event.preventDefault(); show(); }
    if ((event.key === "Backspace" || event.key === "Delete") && canClear) { event.preventDefault(); emit(""); }
  };

  const today = new Date();
  const monthDisabled = (y, m) =>
    (minDate && new Date(y, m + 1, 0) < minDate) || (maxDate && new Date(y, m, 1) > maxDate);
  const prevDisabled = view === "days"
    ? minDate && new Date(focus.getFullYear(), focus.getMonth(), 0) < minDate
    : minDate && new Date(focus.getFullYear() - 1, 11, 31) < minDate;
  const nextDisabled = view === "days"
    ? maxDate && new Date(focus.getFullYear(), focus.getMonth() + 1, 1) > maxDate
    : maxDate && new Date(focus.getFullYear() + 1, 0, 1) > maxDate;
  const step = (dir) => moveFocus(view === "days" ? addMonths(focus, dir) : addMonths(focus, dir * 12));

  return (
    <span className={`date-field ${icon ? "date-field--icon" : ""} ${wrapperClassName}`}>
      {icon && <CalendarDays size={16} className="date-field__icon" aria-hidden="true" />}
      <input
        ref={inputRef}
        id={inputId}
        name={name}
        type="text"
        readOnly
        value={formatDateValue(value)}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? gridId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledby}
        aria-describedby={ariaDescribedby}
        aria-invalid={ariaInvalid}
        aria-required={ariaRequired}
        data-date-value={value || undefined}
        className={`date-field__input ${className}`}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onInputKey}
      />
      {open && host && createPortal(
        <div
          ref={popRef}
          role="dialog"
          aria-modal="false"
          aria-label="Choose date"
          className="date-pop"
          data-glow-popover=""
          style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}
          onKeyDown={onPopKey}
        >
          <div className="date-pop__head">
            <button type="button" className="date-pop__nav" onClick={() => step(-1)} disabled={prevDisabled}
              aria-label={view === "days" ? "Previous month" : "Previous year"}><ChevronLeft size={16} aria-hidden="true" /></button>
            <button type="button" className="date-pop__title" aria-live="polite"
              onClick={() => setView(view === "days" ? "months" : "days")}
              aria-label={view === "days" ? `${monthTitle.format(focus)}, choose month` : `${focus.getFullYear()}, back to days`}>
              {view === "days" ? monthTitle.format(focus) : focus.getFullYear()}
            </button>
            <button type="button" className="date-pop__nav" onClick={() => step(1)} disabled={nextDisabled}
              aria-label={view === "days" ? "Next month" : "Next year"}><ChevronRight size={16} aria-hidden="true" /></button>
          </div>

          {view === "days" ? (
            <table id={gridId} role="grid" className="date-pop__grid" aria-label={monthTitle.format(focus)} onKeyDown={onGridKey}>
              <thead><tr>{WEEKDAYS.map((d) => <th key={d} scope="col" abbr={d}>{d}</th>)}</tr></thead>
              <tbody>
                {weeks.map((week) => (
                  <tr key={toIso(week[0])}>
                    {week.map((day) => {
                      const isFocus = sameDay(day, focus);
                      const off = day.getMonth() !== focus.getMonth();
                      const blocked = outOfRange(day);
                      return (
                        <td key={toIso(day)} role="gridcell" aria-selected={sameDay(day, selected) || undefined}>
                          <button
                            type="button"
                            tabIndex={isFocus ? 0 : -1}
                            data-focus={isFocus || undefined}
                            disabled={blocked}
                            aria-label={dayLabel.format(day)}
                            aria-current={sameDay(day, today) ? "date" : undefined}
                            className={`date-pop__day${off ? " is-outside" : ""}${sameDay(day, selected) ? " is-selected" : ""}${sameDay(day, today) ? " is-today" : ""}`}
                            onClick={() => pick(day)}
                          >{day.getDate()}</button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="date-pop__months" role="group" aria-label={`Months of ${focus.getFullYear()}`}>
              {Array.from({ length: 12 }, (_, m) => {
                const y = focus.getFullYear();
                const current = m === focus.getMonth();
                return (
                  <button key={m} type="button" disabled={monthDisabled(y, m)} data-month-focus={current || undefined}
                    className={`date-pop__month${selected && selected.getFullYear() === y && selected.getMonth() === m ? " is-selected" : ""}`}
                    onClick={() => { moveFocus(addMonths(focus, m - focus.getMonth())); setView("days"); }}>
                    {monthShort.format(new Date(y, m, 1))}
                  </button>
                );
              })}
            </div>
          )}

          <div className="date-pop__foot">
            <button type="button" className="date-pop__link" disabled={outOfRange(today)} onClick={() => pick(today)}>Today</button>
            {canClear && <button type="button" className="date-pop__link" onClick={() => { emit(""); close(); }}>Clear</button>}
          </div>
        </div>,
        host,
      )}
    </span>
  );
}
