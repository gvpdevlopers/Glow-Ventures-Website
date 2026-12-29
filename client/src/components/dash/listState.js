import { useSyncExternalStore, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * A list's filters kept in the address bar, like Orders: a filtered list can be bookmarked or sent,
 * and a link such as ?role=client opens already filtered. defaults: { key: defaultValue };
 * allowed: { key: [values] } for menus (anything else falls back to the default). Search stays free text.
 */
export function useListParams(defaults, allowed = {}) {
  const [params, setParams] = useSearchParams();
  const read = () => Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
    const value = params.get(key);
    if (value == null) return [key, fallback];
    return [key, allowed[key] && !allowed[key].includes(value) ? fallback : value];
  }));
  const [filters, setFilters] = useState(read);
  useEffect(() => {
    const next = new URLSearchParams(params);
    Object.entries(filters).forEach(([key, value]) => { if (value === defaults[key] || value === "") next.delete(key); else next.set(key, value); });
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- defaults is a constant per page
  }, [filters, params, setParams]);
  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  // Clearing keeps the chosen sort: it is how the list is read, not what it shows.
  const clear = () => setFilters((current) => ("sort" in defaults ? { ...defaults, sort: current.sort } : { ...defaults }));
  const active = Object.entries(filters).some(([key, value]) => key !== "sort" && value !== defaults[key]);
  // Menus set away from their default (search and sort aside): the number on the phone Filters button.
  const filterCount = Object.entries(filters).filter(([key, value]) => key !== "sort" && key !== "q" && value !== defaults[key]).length;
  return { filters, setFilter, setFilters, clear, active, filterCount };
}

/**
 * Sorts by a spec such as "name" (A to Z) or "-joined" (newest first). by: { key: (item) => value }.
 * Text compares by locale; anything else as numbers. Ties keep the list's own order.
 */
export function sortItems(items, spec, by) {
  const desc = spec.startsWith("-");
  const read = by[desc ? spec.slice(1) : spec];
  if (!read) return items;
  return [...items].sort((a, b) => {
    const x = read(a), y = read(b);
    const order = typeof x === "string" || typeof y === "string" ? String(x ?? "").localeCompare(String(y ?? ""), "en-IN", { sensitivity: "base" }) : (Number(x) || 0) - (Number(y) || 0);
    return desc ? -order : order;
  });
}

/** The state a column's SortButton shows for the current spec, and the spec a click on it moves to. */
export function columnSort(spec, key, { first = "asc" } = {}) {
  const state = spec === key ? "ascending" : spec === `-${key}` ? "descending" : null;
  const next = state === "ascending" ? `-${key}` : state === "descending" ? key : first === "asc" ? key : `-${key}`;
  return { state, next };
}


const PHONE_QUERY = "(max-width: 639px)";
const subscribePhone = (notify) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
/* True on phone widths, kept up to date as the window changes. */
export function usePhoneLayout() {
  return useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false);
}
