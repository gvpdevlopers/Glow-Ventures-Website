import { useEffect, useState, type ReactNode } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api } from "@relay/lib/api";
import { Button } from "@relay/components/ui/button";
import { Input } from "@relay/components/ui/input";
import { Label } from "@relay/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@relay/components/ui/select";
import { Sheet, SheetContent, SheetTitle } from "@relay/components/ui/sheet";
import { Textarea } from "@relay/components/ui/textarea";
import { Choice, Pill, StatusPill } from "@relay/components/app/relay-ui";
import { copyText } from "@relay/lib/copy";
import { urgencyCopy } from "@relay/lib/labels";
import { useDesk, type CheckOutcome } from "@relay/lib/store";
import { formatClock, formatDuration, hoursSinceFirstRaise, urgency } from "@relay/lib/time";
import {
  CHANNEL_LABEL, FLAGS, FLAG_LABEL, STATUS_LABEL, TERMINAL_STATUSES, TYPE_LABEL,
  type Employee, type Flag, type Status, type SupportRequest,
} from "@relay/lib/types";

const count = (value: number | null | undefined) => (value == null ? "—" : value.toLocaleString("en-IN"));
const CLOSE_AS: Status[] = ["completed", "made_partial", "refunded", "rejected", "cancelled", "processed_manually"];

// What the request needs next, in the words of the old sheet's workflow: raise it with the provider
// (or send it to admin), check it 24 hours later, then close it and answer the customer's flag.
type Step = { hint: string; actions: { label: string; run: () => Promise<void>; primary?: boolean }[] };

export function RequestDetail({ request, now, onClose, readOnly = false }: {
  request: SupportRequest | null;
  now: number;
  onClose: () => void;
  /** View-only people read the request; the controls that change it are hidden. */
  readOnly?: boolean;
}) {
  const setStatus = useDesk((s) => s.setStatus);
  const assign = useDesk((s) => s.assign);
  const check = useDesk((s) => s.check);
  const setFlag = useDesk((s) => s.setFlag);
  const addNote = useDesk((s) => s.addNote);
  const refreshOrder = useDesk((s) => s.refreshOrder);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [closeAs, setCloseAs] = useState<Status | "">("");
  const [amount, setAmount] = useState("");
  const [newNote, setNewNote] = useState("");
  useEffect(() => {
    if (!request) return;
    let live = true;
    void api<{ users: Employee[] }>("/api/requests/assignees").then((data) => { if (live) setEmployees(data.users); }).catch(() => {});
    return () => { live = false; };
  }, [request?.id]);
  useEffect(() => { setNote(""); setCloseAs(""); setAmount(""); setNewNote(""); }, [request?.id]);

  if (!request) return null;
  const r = request;
  const u = urgency(r, now);
  const closed = TERMINAL_STATUSES.includes(r.status);
  const order = r.smmQualityOrder;
  const elapsed = hoursSinceFirstRaise(r, now);
  const money = amount.trim() !== "" && Number.isFinite(Number(amount)) && Number(amount) >= 0 ? Number(amount) : undefined;

  async function run(work: () => Promise<void>, done: string, closes = false) {
    setBusy(true);
    try { await work(); setNote(""); setCloseAs(""); setAmount(""); toast.success(done); if (closes) onClose(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update the request."); }
    finally { setBusy(false); }
  }
  const to = (status: Status, label = STATUS_LABEL[status]) => () => run(() => setStatus(r.id, status, note.trim() || undefined), label);
  const checked = (outcome: CheckOutcome, label: string) => () => run(() => check(r.id, note.trim() || undefined, outcome), label, outcome === "resolved");

  const step: Step | null = closed
    ? { hint: `Closed as ${STATUS_LABEL[r.status].toLowerCase()}. Reopen it if the customer comes back.`, actions: [{ label: "Reopen", run: to("pending_again", "Reopened") }] }
    : r.status === "pending"
      ? { hint: "Raise it with the provider, or send it to admin if it needs a decision.", actions: [{ label: "Raise with provider", run: to("in_progress"), primary: true }, { label: "Send to admin", run: to("sent_to_admin") }] }
      : r.status === "sent_to_admin"
        ? { hint: "Waiting on admin. Raise it once admin has decided.", actions: [{ label: "Raise with provider", run: to("in_progress"), primary: true }, { label: "Back to pending", run: to("pending") }] }
        : r.status === "pending_again"
          ? { hint: "The last check found it not fixed. Raise it again, or send it to admin.", actions: [{ label: "Raise again", run: to("raised_again"), primary: true }, { label: "Send to admin", run: to("sent_to_admin") }] }
          : { hint: r.nextCheckAt ? `Check it ${new Date(r.nextCheckAt).getTime() > now ? `in ${formatDuration(new Date(r.nextCheckAt).getTime() - now)}` : `now (due ${formatDuration(now - new Date(r.nextCheckAt).getTime())} ago)`}: is the order fixed?` : "Check whether the order is fixed.",
              actions: [{ label: "Fixed", run: checked("resolved", "Marked completed"), primary: true }, { label: "Not fixed yet", run: checked("unresolved", "Pending again") }, { label: "Checked, no change", run: checked("unchanged", "Check recorded") }] };

  return (
    <Sheet open onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent aria-describedby={undefined}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <header className="sticky top-0 z-10 border-b border-border bg-surface px-5 py-5 pr-12">
            <div className="flex items-center gap-1.5 text-sm tabular-nums text-muted">
              Order #{r.orderId}
              <button type="button" className="rounded p-1.5 hover:bg-surface-2 hover:text-fg" onClick={() => void copyText("Order ID", r.orderId)} aria-label="Copy order ID"><Copy className="size-3.5" aria-hidden="true" /></button>
            </div>
            <SheetTitle className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-fg">
              {TYPE_LABEL[r.type]}<span className="sr-only">, order #{r.orderId}</span>
            </SheetTitle>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusPill status={r.status} />
              {u !== "closed" && u !== "on_track" && <Pill tone={u === "refund" || u === "overdue" ? "danger" : "neutral"}>{urgencyCopy(u)}</Pill>}
              {r.flag && <Pill tone={r.flag === "closed" ? "ok" : "warn"}>Flag: {FLAG_LABEL[r.flag]}</Pill>}
            </div>
            <p className="mt-3 text-sm text-muted">Logged by <span className="text-fg">{r.createdBy?.name || "Unknown"}</span> · {formatClock(r.createdAt, now)} · {CHANNEL_LABEL[r.channel]}</p>
          </header>

          <div className="space-y-7 px-5 py-6">
            {u === "refund" && <p role="status" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
              3 days since it was first raised{r.firstRaisedAt ? ` (${formatClock(r.firstRaisedAt, now)})` : ""}. Consider a refund.
            </p>}

            {!readOnly && step && <section aria-labelledby="next-step" className="rounded-xl border border-border bg-surface-2/40 p-4">
              <h3 id="next-step" className="text-base font-semibold text-fg">Next step</h3>
              <p className="mt-1 text-sm text-muted">{step.hint}</p>
              <Textarea aria-label="Note for this step (optional)" placeholder="Note for this step (optional)" className="mt-3 min-h-16" value={note} onChange={(event) => setNote(event.target.value)} disabled={busy} />
              <div className="mt-3 flex flex-wrap gap-2">
                {step.actions.map((action) => <Button key={action.label} type="button" variant={action.primary ? "default" : "secondary"} disabled={busy} onClick={() => void action.run()}>{action.label}</Button>)}
              </div>
              {!closed && <div className="mt-4 border-t border-border pt-4">
                <Label>Close as</Label>
                <div className="mt-2"><Choice label="Close as" value={closeAs} onChange={(value) => setCloseAs(value)} disabled={busy}
                  options={CLOSE_AS.map((value) => ({ value, label: STATUS_LABEL[value] }))} /></div>
                {closeAs && <div className="mt-3 flex flex-wrap items-end gap-2">
                  {(closeAs === "made_partial" || closeAs === "refunded") && <div className="min-w-0 flex-1 space-y-1">
                    <Label htmlFor="refund-amount">Amount refunded <span className="font-normal text-muted">(optional, $)</span></Label>
                    <Input id="refund-amount" type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
                  </div>}
                  <Button type="button" variant={closeAs === "refunded" ? "danger" : "default"} disabled={busy}
                    onClick={() => void run(() => setStatus(r.id, closeAs, note.trim() || undefined, closeAs === "made_partial" || closeAs === "refunded" ? money : undefined), STATUS_LABEL[closeAs], true)}>
                    Close as {STATUS_LABEL[closeAs].toLowerCase()}
                  </Button>
                </div>}
              </div>}
            </section>}

            <section aria-labelledby="flag-label">
              <h3 id="flag-label" className="text-sm font-semibold text-fg">Customer flag</h3>
              <p className="mt-0.5 text-sm text-muted">Whether the customer's ticket or message has been answered and closed.</p>
              <div className="mt-2">{readOnly ? <p className="text-[15px]">{FLAG_LABEL[r.flag ?? ""]}</p> : <Choice label="Customer flag" value={(r.flag ?? "") as Flag} disabled={busy}
                onChange={(value) => void run(() => setFlag(r.id, value), FLAG_LABEL[value])} options={FLAGS.map((value) => ({ value, label: FLAG_LABEL[value] }))} />}</div>
            </section>

            <section aria-labelledby="details-label">
              <h3 id="details-label" className="text-sm font-semibold text-fg">Details</h3>
              <dl className="mt-3 grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 text-[15px]">
                <dt className="text-muted">Assigned to</dt>
                <dd className="min-w-0">{readOnly ? (r.assignedTo?.name || "Nobody") : <Select value={r.assignedTo?.id ?? ""} disabled={busy || employees.length === 0} onValueChange={(id) => void run(() => assign(r.id, id), "Assignment updated")}>
                  <SelectTrigger aria-label="Assigned to" className="h-10"><SelectValue placeholder="Nobody" /></SelectTrigger>
                  <SelectContent>
                    {r.assignedTo && !employees.some((e) => e.id === r.assignedTo?.id) && <SelectItem value={r.assignedTo.id}>{r.assignedTo.name} (unavailable)</SelectItem>}
                    {employees.map((e) => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                  </SelectContent>
                </Select>}</dd>
                <Row label="Service">{r.service ? `${r.service.serviceId} · ${r.service.name}` : r.order?.service || <span className="text-muted">Not recorded</span>}</Row>
                <Row label="First raised">{r.firstRaisedAt ? `${formatClock(r.firstRaisedAt, now)} · ${formatDuration(elapsed * 3600000)} ago` : <span className="text-muted">Not raised yet</span>}</Row>
                {!closed && <Row label="Next check">{r.nextCheckAt ? formatClock(r.nextCheckAt, now) : <span className="text-muted">None booked</span>}</Row>}
                {r.refundAmount != null && <Row label="Refunded">${r.refundAmount.toFixed(2)}</Row>}
              </dl>
            </section>

            <section aria-labelledby="panel-label">
              <div className="flex items-center justify-between gap-3">
                <h3 id="panel-label" className="text-sm font-semibold text-fg">On the panel</h3>
                {!readOnly && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => void run(() => refreshOrder(r.id), "Order details refreshed")}><RefreshCw aria-hidden="true" />Refresh</Button>}
              </div>
              {order ? <dl className="mt-3 grid grid-cols-2 gap-3 text-[15px] sm:grid-cols-4">
                <Fact label="Status">{order.status || "—"}</Fact>
                <Fact label="Start count">{count(order.startCount)}</Fact>
                <Fact label="Remaining">{count(order.remains)}</Fact>
                <Fact label="Charge">{order.charge == null ? "—" : `${order.currency ?? "$"} ${order.charge}`}</Fact>
              </dl> : <p className="mt-2 text-sm text-muted">Not loaded from the panel yet.{readOnly ? "" : " Refresh to try again."}</p>}
            </section>

            <section aria-labelledby="notes-label">
              <h3 id="notes-label" className="text-sm font-semibold text-fg">Notes</h3>
              {r.notes ? <p className="mt-2 whitespace-pre-wrap break-words text-[15px] text-fg">{r.notes}</p> : <p className="mt-2 text-sm text-muted">No notes yet.</p>}
              {!readOnly && <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (newNote.trim()) void run(() => addNote(r.id, newNote.trim()).then(() => setNewNote("")), "Note added"); }}>
                <Input aria-label="Add a note" placeholder="Add a note" value={newNote} onChange={(event) => setNewNote(event.target.value)} disabled={busy} />
                <Button type="submit" variant="secondary" disabled={busy || !newNote.trim()}>Add</Button>
              </form>}
            </section>

            <section aria-labelledby="history-label">
              <div className="flex items-baseline justify-between gap-3">
                <h3 id="history-label" className="text-sm font-semibold text-fg">History</h3>
                <span className="text-sm text-muted">{r.history.length} {r.history.length === 1 ? "entry" : "entries"}</span>
              </div>
              {r.history.length ? <ol className="mt-4 space-y-4 border-l border-border pl-5">
                {[...r.history].reverse().map((h, i) => <li key={`${h.at}-${i}`} className="relative">
                  <span aria-hidden="true" className={`absolute -left-[25px] top-1.5 size-2 rounded-full ring-4 ring-surface ${i === 0 ? "bg-accent" : "bg-subtle/60"}`} />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-[15px] font-medium text-fg">{h.action}</p>
                    <time className="text-sm tabular-nums text-muted" dateTime={h.at}>{formatClock(h.at, now)}</time>
                  </div>
                  <p className="text-sm text-muted">{h.actorName || (h.by === "senior" ? "Senior" : "Team")}</p>
                  {h.note && <p className="mt-1.5 whitespace-pre-wrap break-words rounded-lg bg-surface-2 px-3 py-2 text-sm text-fg">{h.note}</p>}
                </li>)}
              </ol> : <p className="mt-2 text-sm text-muted">Nothing recorded yet.</p>}
            </section>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <><dt className="text-muted">{label}</dt><dd className="min-w-0 break-words">{children}</dd></>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-sm text-muted">{label}</dt><dd className="mt-0.5 tabular-nums text-fg">{children}</dd></div>;
}
