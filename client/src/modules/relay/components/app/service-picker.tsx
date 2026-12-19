import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import type { Service } from "@relay/lib/services";

export function ServicePicker({ services, value, onChange, disabled }: { services: Service[]; value: string; onChange: (id: string) => void; disabled?: boolean }) {
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const selected = services.find(service => service.id === value);
  const matches = services.filter(service => `${service.serviceId} ${service.name}`.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(() => { if (!open) return; const close = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close); }, [open]);
  useEffect(() => { if (open) document.getElementById(`${id}-${highlighted}`)?.scrollIntoView({ block: "nearest" }); }, [open, highlighted, id]);
  function choose(service: Service) { onChange(service.id); setQuery(""); setOpen(false); setHighlighted(0); }
  return <div ref={wrapper} className="relative">
    <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
      <input id="service-search" role="combobox" aria-label="Service" aria-expanded={open} aria-controls={id} aria-autocomplete="list" aria-activedescendant={open && matches[highlighted] ? `${id}-${highlighted}` : undefined} autoComplete="off" disabled={disabled} placeholder="Search service ID or name" value={open ? query : selected ? `${selected.serviceId} - ${selected.name}` : query} onFocus={() => { setOpen(true); setQuery(""); }} onChange={event => { if (value) onChange(""); setQuery(event.target.value); setHighlighted(0); setOpen(true); }} onKeyDown={event => {
        if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setHighlighted(index => Math.max(0, Math.min(index + 1, matches.length - 1))); }
        if (event.key === "ArrowUp") { event.preventDefault(); setHighlighted(index => Math.max(index - 1, 0)); }
        if (event.key === "Enter" && open) { event.preventDefault(); if (matches[highlighted]) choose(matches[highlighted]); }
        if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); setQuery(""); }
      }} className="h-11 w-full rounded-md border border-border bg-surface pl-9 pr-10 text-sm text-fg outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50" />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </div>
    {open && <div id={id} role="listbox" aria-label="Matching services" className="mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border bg-surface p-1 shadow-lg">
      {matches.length ? matches.map((service, index) => <div key={service.id} id={`${id}-${index}`} role="option" aria-selected={service.id === value} onMouseDown={event => event.preventDefault()} onClick={() => choose(service)} onMouseMove={() => setHighlighted(index)} className={`flex cursor-pointer items-start gap-2 rounded-md px-3 py-2 text-sm ${index === highlighted ? "bg-surface-2" : ""}`}><span className="shrink-0 font-mono text-xs text-muted">{service.serviceId}</span><span className="min-w-0 flex-1 break-words">{service.name}</span>{service.id === value && <Check aria-hidden="true" className="size-4 shrink-0" />}</div>) : <p className="px-3 py-4 text-sm text-muted">No services match your search.</p>}
    </div>}
  </div>;
}
