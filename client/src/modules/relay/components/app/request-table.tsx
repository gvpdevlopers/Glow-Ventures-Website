import { urgencyCopy } from "@relay/lib/labels";
import { formatClock, urgency } from "@relay/lib/time";
import { CHANNEL_LABEL, FLAG_LABEL, TYPE_LABEL, type SupportRequest } from "@relay/lib/types";
import { Button } from "@relay/components/ui/button";
import { StatusPill } from "./relay-ui";

export function serviceOf(r: SupportRequest) { return r.service?.name || r.order?.service || "No service"; }
export function hasService(r: SupportRequest) { return !!(r.service?.name || r.order?.service); }
export function updatedAt(r: SupportRequest) { return r.history[r.history.length - 1]?.at || r.createdAt; }
/** A request being worked with no next check booked: it would otherwise sit unnoticed. */
export function missingCheck(r: SupportRequest) { return (r.status === "in_progress" || r.status === "raised_again") && !r.nextCheckAt; }

/** The request list. A row selects the request (the panel beside it shows it) or, without a panel, opens it. */
export function RequestTable({ rows, now, focusId, onSelect, empty }: { rows: SupportRequest[]; now: number; focusId: string | null; onSelect: (id: string) => void; empty?: { title: string; hint?: string } }) {
  if (rows.length === 0) {
    return <div className="px-4 py-14 text-center" role="status">
      <p className="text-fg">{empty?.title ?? "Nothing in this view"}</p>
      {empty?.hint && <p className="mt-1 text-sm text-muted">{empty.hint}</p>}
    </div>;
  }
  return <div className="overflow-x-auto">
    <table className="relay-table md:min-w-[680px]">
      <thead><tr><th>Request</th><th className="max-md:hidden">Added by</th><th className="max-sm:hidden">Assigned to</th><th>Status</th><th className="max-md:hidden">Updated</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const u = urgency(r, now);
          // A closed request can still owe the customer an answer: the sheet's "close the flag".
          const flag = u === "closed" ? (r.flag === "to_close" ? `Flag ${FLAG_LABEL.to_close.toLowerCase()}` : "") : u === "on_track" ? (missingCheck(r) ? "No check booked" : "") : urgencyCopy(u);
          const sub = [TYPE_LABEL[r.type], CHANNEL_LABEL[r.channel], hasService(r) ? serviceOf(r) : ""].filter(Boolean).join(" · ");
          return <tr key={r.id} data-row aria-selected={focusId === r.id} onClick={() => onSelect(r.id)}>
            <td className="max-w-[240px] max-sm:max-w-[46vw] md:min-w-[180px]">
              <button type="button" className="block text-left font-semibold tabular-nums text-fg underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" aria-label={`Open request for order ${r.orderId}`} onClick={(event) => { event.stopPropagation(); onSelect(r.id); }}>#{r.orderId}</button>
              <span className="block truncate text-sm text-muted" title={sub}>{sub}</span>
            </td>
            <td className="max-w-[170px] max-md:hidden"><span className="block truncate" title={r.createdBy?.name}>{r.createdBy?.name || <span className="text-muted">Unknown</span>}</span></td>
            {/* Nobody on an open request is something to fix, so it reads stronger than on a closed one. */}
            <td className="whitespace-nowrap max-sm:hidden">{r.assignedTo ? r.assignedTo.name : <span className={u === "closed" ? "text-muted" : "font-medium text-warn"}>{u === "closed" ? "Unassigned" : "Not assigned"}</span>}</td>
            <td className="sm:whitespace-nowrap"><StatusCell status={r.status} flag={flag} urgent={u === "refund" || u === "overdue"} /></td>
            <td className="whitespace-nowrap tabular-nums text-fg max-md:hidden">{formatClock(updatedAt(r), now)}</td>
          </tr>;
        })}
      </tbody>
    </table>
  </div>;
}

/** One line per row: a pill only when the status says something beyond "Pending", and the urgency
    note (a due check, the refund window) beside it rather than on a second line. */
function StatusCell({ status, flag, urgent }: { status: SupportRequest["status"]; flag: string; urgent: boolean }) {
  const note = flag && <span className={`text-sm ${urgent ? "font-medium text-danger" : "text-muted"}`}>{flag}</span>;
  if (status === "pending") return note || <span className="text-muted">Pending</span>;
  return <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1"><StatusPill status={status} />{note}</span>;
}

/** The selected request beside the list: who, what, the notes and the latest activity. */
export function RequestSummary({ request, now, onOpen }: { request: SupportRequest | null; now: number; onOpen: () => void }) {
  if (!request) return <div className="grid h-full min-h-60 place-items-center p-6 text-center text-sm text-muted">Select a request to see it here.</div>;
  const u = urgency(request, now);
  const recent = [...request.history].reverse().slice(0, 4);
  return <div className="flex h-full flex-col gap-5 p-6">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><p className="text-sm tabular-nums text-muted">Order #{request.orderId}</p><h2 className="mt-0.5 font-display text-[22px] font-bold leading-tight tracking-[-0.02em]">{TYPE_LABEL[request.type]}</h2></div>
      <StatusPill status={request.status} />
    </div>
    <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-[15px]">
      <dt className="text-muted">Added by</dt><dd className="min-w-0 truncate">{request.createdBy?.name || <span className="text-muted">Unknown</span>}</dd>
      <dt className="text-muted">Service</dt><dd className={`min-w-0 break-words ${hasService(request) ? "" : "text-muted"}`}>{serviceOf(request)}</dd>
      <dt className="text-muted">Assigned to</dt><dd className={request.assignedTo ? "" : u === "closed" ? "text-muted" : "font-medium text-warn"}>{request.assignedTo?.name || (u === "closed" ? "Unassigned" : "Not assigned")}</dd>
      <dt className="text-muted">Opened</dt><dd className="tabular-nums">{formatClock(request.createdAt, now)}</dd>
      <dt className="text-muted">Came from</dt><dd>{CHANNEL_LABEL[request.channel]}</dd>
      {request.flag ? <><dt className="text-muted">Customer flag</dt><dd>{FLAG_LABEL[request.flag]}</dd></> : null}
      {u !== "closed" && <><dt className="text-muted">Next check</dt><dd>{request.nextCheckAt ? formatClock(request.nextCheckAt, now) : <span className={missingCheck(request) ? "font-medium text-warn" : "text-muted"}>Not scheduled</span>}{u !== "on_track" && <span className={`block text-sm ${u === "refund" || u === "overdue" ? "text-danger" : "text-muted"}`}>{urgencyCopy(u)}</span>}</dd></>}
    </dl>
    <div className="border-t border-border pt-4"><h3 className="text-sm font-semibold">Notes</h3><p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-[15px] text-fg">{request.notes || <span className="text-muted">No notes.</span>}</p></div>
    <div className="border-t border-border pt-4">
      <h3 className="text-base font-semibold">Activity</h3>
      {recent.length ? <ol className="mt-3 space-y-3.5">{recent.map((h, i) => <li key={`${h.at}-${i}`} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-3 text-sm">
        <span aria-hidden="true" className={`mt-1.5 size-2 rounded-full ${i === 0 ? "bg-ok" : "bg-subtle/60"}`} />
        {i < recent.length - 1 && <span aria-hidden="true" className="absolute left-[3.5px] top-4 h-[calc(100%+0.25rem)] w-px bg-border" />}
        <div className="min-w-0"><p className="text-xs tabular-nums text-muted">{formatClock(h.at, now)}</p><p className="text-fg">{h.action}{h.actorName ? ` by ${h.actorName}` : ""}</p>{h.note && <p className="truncate text-muted" title={h.note}>{h.note}</p>}</div>
      </li>)}</ol> : <p className="mt-2 text-sm text-muted">No activity recorded yet.</p>}
    </div>
    <Button variant="secondary" className="mt-auto h-11 w-full text-[15px] pointer-fine:h-11" onClick={onOpen}>Open request</Button>
  </div>;
}
