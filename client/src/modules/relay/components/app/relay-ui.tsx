import type { ReactNode } from "react";
import { cn } from "@relay/lib/utils";
import { statusTone } from "@relay/lib/labels";
import { STATUS_LABEL, type Status } from "@relay/lib/types";

// Shared pieces of the Dec 2026 SMM Support screens: the page head, initials, status pills and tabs.

/** The head of a screen: one line on where things stand, actions on the right. Every screen is a
    hub page tab that already shows its name, so the name is kept for screen readers only. */
export function PageHead({ title, actions }: { title: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
    <div className="min-w-0"><h1 className="sr-only">{title}</h1></div>
    {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
  </header>;
}

/** Two initials: "Emily Song" -> ES, "Neha" -> NE. */
export function initials(name: string | null | undefined) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase();
}

export function Avatar({ name, size = "md", className }: { name: string | null | undefined; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "sm" ? "size-8 text-[12px]" : size === "lg" ? "size-14 text-base" : "size-10 text-[13px]";
  return <span aria-hidden="true" className={cn("inline-grid shrink-0 place-items-center rounded-full bg-[var(--app-avatar)] font-semibold text-fg", box, className)}>{initials(name)}</span>;
}

const toneClass = {
  neutral: "bg-surface-2 text-muted",
  accent: "bg-[var(--app-tint-info)] text-fg",
  ok: "bg-ok/15 text-ok",
  warn: "bg-warn/15 text-warn",
  danger: "bg-danger/15 text-danger",
} as const;

export function Pill({ tone = "neutral", dot = false, children, className }: { tone?: keyof typeof toneClass; dot?: boolean; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-medium", toneClass[tone], className)}>
    {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}{children}
  </span>;
}

export function StatusPill({ status }: { status: Status }) {
  return <Pill tone={statusTone(status)}>{STATUS_LABEL[status]}</Pill>;
}

/** A row of underlined tabs with counts. */
export function Tabs<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; count?: number }[]; value: T; onChange: (id: T) => void; label: string }) {
  return <div role="tablist" aria-label={label} className="relay-tabs">
    {items.map((item) => <button key={item.id} type="button" role="tab" aria-selected={value === item.id} onClick={() => onChange(item.id)}>
      <span>{item.label}</span>{item.count != null && <><span className="sr-only">, </span><span className="relay-tabs__count">{item.count}</span></>}
    </button>)}
  </div>;
}

/** The bordered panel the lists sit in. */
export function Panel({ children, className, ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return <section {...rest} className={cn("overflow-hidden rounded-xl border border-border bg-surface", className)}>{children}</section>;
}

/** One choice from a few, as a row of buttons: quicker than a menu for the 3 to 6 options a
    support log uses (issue, source, flag). Arrow keys move between them, as in a radio group. */
export function Choice<T extends string>({ label, options, value, onChange, disabled, id }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; disabled?: boolean; id?: string }) {
  const move = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    const group = event.currentTarget.parentElement;
    (group?.querySelectorAll("button")[options.indexOf(next)] as HTMLButtonElement | undefined)?.focus();
  };
  return <div role="radiogroup" aria-label={label} id={id} className="relay-choice">
    {options.map((option, index) => <button key={option.value || "none"} type="button" role="radio" aria-checked={value === option.value} tabIndex={value === option.value || (!options.some((o) => o.value === value) && index === 0) ? 0 : -1}
      disabled={disabled} onClick={() => onChange(option.value)} onKeyDown={(event) => move(event, index)}>{option.label}</button>)}
  </div>;
}
