import { RefreshCw } from "lucide-react";
import useUpdated from "../../../../hooks/useUpdated";

/** The hub's "Updated …" line: quiet text that refreshes on click, and on its own with `auto`. */
export function UpdatedButton({ onRefresh, busy = false, auto = false }: { onRefresh: () => unknown; busy?: boolean; auto?: boolean }) {
  const { label, refresh } = useUpdated({ onRefresh, busy, auto });
  return <button type="button" onClick={refresh} disabled={busy} aria-busy={busy || undefined} title="Refresh now"
    className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[13px] tabular-nums text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:cursor-default disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg">
    <RefreshCw size={13} aria-hidden="true" className={`shrink-0 opacity-70${busy ? " animate-spin" : ""}`} /><span aria-live="polite">{label}</span>
  </button>;
}
