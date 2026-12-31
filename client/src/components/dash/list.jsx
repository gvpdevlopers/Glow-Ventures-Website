import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, SlidersHorizontal, X } from "lucide-react";
import useEdgeFade from "../../hooks/useEdgeFade";
import { SidePanel, SkeletonRows } from "./index";
import { usePhoneLayout } from "./listState";

// The list kit: the parts every admin list shares, with Orders as the model.
// Order on the page: CompactBand (start) → QuickViews → filters (ListSearch + menus, ActiveFilters)
// → the list, or ListLoading / EmptyState → Pagination.

/**
 * One-click views over the list, each with its count. views: [{ key, label, count, active, onSelect }].
 * The first view (everything) always shows; a view with nothing in it is left out unless it is the
 * one picked, and when only the first would be left there is nothing to choose, so the row goes.
 */
export function QuickViews({ views, loading = false, label = "Quick views" }) {
  const fade = useEdgeFade();
  const shown = loading ? views : views.filter((view, index) => index === 0 || view.active || view.count > 0);
  if (!loading && shown.length < 2) return null;
  return <div ref={fade} className="dash-views" role="group" aria-label={label}>
    {shown.map((view) => <button key={view.key} type="button" aria-pressed={Boolean(view.active)} onClick={view.onSelect} className="dash-view">
      {view.label}<span className="dash-view__count">{loading ? "–" : view.count.toLocaleString("en-IN")}</span>
    </button>)}
  </div>;
}

/** The one search box of the hub: an icon inside one bordered field, the same height, corners and
    focus ring as the menus and date fields beside it. className sizes it for its bar. */
export function ListSearch({ value, onChange, label, placeholder, className = "", ...rest }) {
  return <div className={className ? `dash-search ${className}` : "dash-search"}>
    <Search size={16} aria-hidden="true" className="dash-search__icon" />
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} placeholder={placeholder}
      className="dash-search__input" autoComplete="off" {...rest} />
    {value ? <button type="button" className="dash-search__clear" aria-label="Clear the search"
      onClick={(event) => { onChange(""); event.currentTarget.previousElementSibling?.focus(); }}><X size={15} aria-hidden="true" /></button> : null}
  </div>;
}

/**
 * A column heading that sorts. state: "ascending", "descending" or null. Most lists are grids of links,
 * not tables, so the state is spoken with the button; in a real table pass inTable and put
 * aria-sort={state || "none"} on the th instead.
 */
export function SortButton({ label, state, onSort, ascending = "A to Z", descending = "Z to A", inTable = false }) {
  const Icon = state === "descending" ? ArrowDown : state === "ascending" ? ArrowUp : ArrowUpDown;
  const spoken = inTable ? "" : state ? `, sorted ${state === "descending" ? descending : ascending}` : ", sort";
  return <span>
    <button type="button" onClick={onSort} className="dash-sort" data-active={state ? "" : undefined}>
      {label}{spoken && <span className="sr-only">{spoken}</span>}<Icon size={13} aria-hidden="true" />
    </button>
  </span>;
}

/** Placeholder rows in the list's own panel while it loads, so nothing jumps when it arrives. */
export function ListLoading({ label = "Loading", rows = 6 }) {
  return <div className="dash-panel dash-list-loading"><SkeletonRows rows={rows} label={label} /></div>;
}


/*
 * The filter menus of a list. Wider screens show them in the filter row; phones get one Filters
 * button (with how many are set) that opens them in a bottom sheet. count: menus set away from default.
 */
export function PhoneFilters({ count = 0, label = "Filters", children }) {
  const phone = usePhoneLayout();
  const [open, setOpen] = useState(false);
  if (!phone) return children;
  return <>
    <div className="col-span-2 min-w-0">
      <button type="button" className="dash-filter-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        <span>{label}</span>
        {count > 0 && <span className="dash-filter-button__count">{count}<span className="sr-only"> set</span></span>}
      </button>
    </div>
    <SidePanel open={open} onClose={() => setOpen(false)} title={label} size="md"
      footer={<button type="button" className="dashboard-action dashboard-action--primary w-full" onClick={() => setOpen(false)}>Show results</button>}>
      <div className="dash-filter-sheet">{children}</div>
    </SidePanel>
  </>;
}
