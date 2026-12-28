import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

/**
 * The tab picked on a page, kept in the address (?tab=…) so Back and shared links keep it.
 * A link ending in #messages (notifications) opens the Messages tab when the page has one.
 */
export function useTabParam(keys, fallback = keys[0]) {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const asked = params.get("tab");
  const tab = keys.includes(asked) ? asked : location.hash === "#messages" && keys.includes("messages") ? "messages" : fallback;
  const setTab = (next) => {
    const search = new URLSearchParams(params);
    if (next === fallback) search.delete("tab"); else search.set("tab", next);
    const query = search.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : "", hash: "" }, { replace: true, state: location.state });
  };
  return [tab, setTab];
}

/** Props for a tab's panel. Hidden panels stay mounted, so a half-written message or edit survives a switch. */
export const tabPanelProps = (id, key, value) => ({
  role: "tabpanel", id: `${id}-panel-${key}`, "aria-labelledby": `${id}-tab-${key}`, hidden: key !== value, tabIndex: 0,
});
