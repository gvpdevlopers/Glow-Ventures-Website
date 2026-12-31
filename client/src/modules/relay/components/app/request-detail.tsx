import { useEffect, useState } from "react";
import { api } from "@relay/lib/api";
import type { Employee } from "@relay/lib/types";
import {
  Copy,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@relay/components/ui/badge";
import { Button } from "@relay/components/ui/button";
import { Input } from "@relay/components/ui/input";
import { Label } from "@relay/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@relay/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@relay/components/ui/sheet";
import { Textarea } from "@relay/components/ui/textarea";
import { copyText } from "@relay/lib/copy";
import {
  statusTone,
  urgencyCopy,
} from "@relay/lib/labels";
import { useDesk, type CheckOutcome } from "@relay/lib/store";
import {
  formatClock,
  formatDuration,
  hoursSinceFirstRaise,
  urgency,
} from "@relay/lib/time";
import {
  CHANNEL_LABEL,
  STATUSES,
  STATUS_LABEL,
  TERMINAL_STATUSES,
  TYPE_LABEL,
  type Status,
  type SupportRequest,
} from "@relay/lib/types";

function safeWebLink(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const raw = value.trim();
    // "instagram.com/p/x" has no scheme; treat it as a web address.
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

// Counts as people read them (1,000), and the panel's created date as a hub date, not a raw timestamp.
const count = (value: number) => value.toLocaleString("en-IN");
function readableDate(value: string, now: number) {
  return Number.isNaN(new Date(value).getTime()) ? value : formatClock(value, now);
}

export function RequestDetail({
  request,
  now,
  onClose,
  readOnly = false,
}: {
  request: SupportRequest | null;
  now: number;
  onClose: () => void;
  // View-only people read the request; the controls that change it are hidden.
  readOnly?: boolean;
}) {
  const role = useDesk((s) => s.role);
  const setStatus = useDesk((s) => s.setStatus);
  const assign = useDesk((s) => s.assign);
  const check = useDesk((s) => s.check);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeError, setEmployeeError] = useState("");
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [refreshBusy, setRefreshBusy] = useState(false);
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkOutcome, setCheckOutcome] = useState<CheckOutcome | "">("");
  useEffect(() => { if (!request) return; let live = true; setEmployeeError(""); void api<{users: Employee[]}>("/api/requests/assignees").then(data => { if (live) setEmployees(data.users); }).catch(error => { if (live) setEmployeeError(error instanceof Error ? error.message : "Unable to load employees."); }); return () => { live = false; }; }, [request?.id]);
  const refreshOrder = useDesk(
    (s) => s.refreshOrder,
  );

  const [amount, setAmount] =
    useState("");
  const [checkNote, setCheckNote] =
    useState("");
  const [confirmRefund, setConfirmRefund] =
    useState(false);
  const [pick, setPick] =
    useState<Status | "">("");

  if (!request) return null;

  const u = urgency(request, now);
  const closed =
    TERMINAL_STATUSES.includes(
      request.status,
    );

  /*
   * For live SMMQuality requests, smmQualityOrder
   * is the authoritative order-status snapshot.
   *
   * Older/demo requests may not have this field,
   * so we fall back to the legacy OrderSnapshot.
   */
  const liveOrder =
    request.smmQualityOrder ?? null;

  const charge =
    liveOrder?.charge ??
    request.order.charge;

  const panelStatus =
    liveOrder?.status ??
    request.order.orderStatus;

  const startCount =
    liveOrder?.startCount ??
    request.order.startCount;

  const remains =
    liveOrder?.remains ??
    request.order.remains;

  /*
   * These fields are not returned by the
   * documented SMMQuality status API.
   *
   * For older/demo requests we can still display
   * their existing stored values.
   */
  const service = request.service?.name || request.order.service || "Not specified";

  const user =
    liveOrder
      ? "Unavailable from status API"
      : request.order.user;

  // Order links come from an outside system: only open web addresses.
  const link =
    liveOrder
      ? null
      : safeWebLink(request.order.link);

  const current =
    liveOrder
      ? null
      : request.order.current;

  const quantity =
    liveOrder
      ? null
      : request.order.quantity;

  const mode =
    liveOrder
      ? null
      : request.order.mode;

  const createdAt =
    liveOrder
      ? null
      : request.order.createdAt;

  const currency =
    liveOrder?.currency ??
    null;

  const parsed = Number(amount);

  const refundValue =
    amount.trim() !== "" && Number.isFinite(parsed) &&
    parsed >= 0
      ? parsed
      : undefined;

  const elapsed =
    hoursSinceFirstRaise(
      request,
      now,
    );

  async function mark(
    status: Status,
    money?: number,
  ) {
    try { await setStatus(
      request!.id,
      status,
      checkNote,
      money,
    );

    setCheckNote("");
    setConfirmRefund(false);

    toast.success(
      STATUS_LABEL[status],
    );

    if (
      TERMINAL_STATUSES.includes(status)
    ) {
      onClose();
    }
    } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update request."); }
  }

  return (
    <Sheet
      open={Boolean(request)}
      onOpenChange={(v) => {
        if (!v) {
          setConfirmRefund(false);
          setCheckNote("");
          setCheckOutcome("");
          setPick("");
          onClose();
        }
      }}
    >
      <SheetContent aria-describedby={undefined}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <header className="sticky top-0 z-10 border-b border-border bg-surface px-5 py-5 pr-12">
            <div className="flex items-center gap-2">
              <p className="font-mono text-xs text-muted">
                #{request.orderId}
              </p>

              <button
                type="button"
                className="rounded p-1 text-muted hover:bg-surface-2 hover:text-fg"
                onClick={() =>
                  void copyText(
                    "Order ID",
                    request.orderId,
                  )
                }
                title="Copy order ID"
                aria-label="Copy order ID"
              >
                <Copy className="size-3.5" />
              </button>
            </div>

            <SheetTitle className="mt-1 text-[1.0625rem] font-semibold text-fg text-balance">
              {TYPE_LABEL[request.type]}<span className="sr-only"> request, order #{request.orderId}</span>
            </SheetTitle>

            <div className="mt-3 flex flex-wrap gap-2">
              <Badge
                tone={statusTone(
                  request.status,
                )}
              >
                {STATUS_LABEL[
                  request.status
                ]}
              </Badge>

              <Badge
                tone={
                  u === "refund" ||
                  u === "overdue"
                    ? "danger"
                    : "neutral"
                }
              >
                {urgencyCopy(u)}
              </Badge>

              <Badge>
                {CHANNEL_LABEL[
                  request.channel
                ]}
              </Badge>
            </div>
          </header>

          <div className="space-y-6 px-5 py-5">
            {u === "refund" ? (
              <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                3 days since first raise
                {request.firstRaisedAt
                  ? ` (${formatClock(
                      request.firstRaisedAt,
                      now,
                    )}).`
                  : "."}{" "}
                Review whether a refund is appropriate.
              </div>
            ) : null}

            <section className="space-y-2">
              <Label htmlFor="request-assignee">Assigned employee</Label>
              {readOnly ? <p id="request-assignee" className="text-sm text-fg">{request.assignedTo?.name || "Unassigned"}</p> : <>
              <Select value={request.assignedTo?.id ?? ""} disabled={assignmentBusy || Boolean(employeeError)} onValueChange={async (id) => { setAssignmentBusy(true); try { await assign(request.id, id); toast.success("Assignment updated."); } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to reassign request."); } finally { setAssignmentBusy(false); } }}>
                <SelectTrigger id="request-assignee"><SelectValue placeholder="Unassigned" /></SelectTrigger><SelectContent>
                  {request.assignedTo && !employees.some(employee => employee.id === request.assignedTo?.id) && <SelectItem value={request.assignedTo.id}>{request.assignedTo.name} (unavailable)</SelectItem>}
                  {employees.map(employee => <SelectItem key={employee.id} value={employee.id}>{employee.name}</SelectItem>)}
                </SelectContent>
              </Select>
              </>}
              {employeeError && <p role="alert" className="text-sm text-danger">{employeeError}</p>}
              <p className="text-xs text-muted">Created by {request.createdBy?.name || "Unknown"}</p>
            </section>
            <section>
              <h3 className="text-xs font-medium text-muted">
                Order
              </h3>

              <p className="mt-2 text-sm font-medium text-fg">
                {service}
              </p>

              {request.service && <p className="mt-1 text-xs text-muted">Service ID: {request.service.serviceId}</p>}
              <p className="mt-1 text-sm text-muted">
                {user}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {link ? (
                  <>
                    <a
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-md border border-border px-3 text-sm text-fg hover:bg-surface-2"
                    >
                      Open link
                      <ExternalLink className="size-3.5" />
                    </a>

                    <Button
                      variant="secondary"
                      onClick={() =>
                        void copyText(
                          "Link",
                          link,
                        )
                      }
                    >
                      <Copy />
                      Copy link
                    </Button>
                  </>
                ) : (
                  <div className="inline-flex h-11 items-center rounded-md border border-border px-3 text-sm text-muted">
                    Link unavailable from
                    SMMQuality status API
                  </div>
                )}

                {!readOnly && <Button
                  variant="ghost"
                  disabled={refreshBusy}
                  onClick={() => { setRefreshBusy(true); void refreshOrder(request.id).then(() => toast.success("Snapshot refreshed")).catch((error) => toast.error(error.message)).finally(() => setRefreshBusy(false)); }}
                >
                  <RefreshCw />
                  Refresh
                </Button>}
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <Item
                  label="Charge"
                  value={
                    currency
                      ? `${currency} ${charge.toFixed(
                          4,
                        )}`
                      : `$${charge.toFixed(2)}`
                  }
                />

                <Item
                  label="Panel status"
                  value={
                    panelStatus || "—"
                  }
                />

                <Item
                  label="Start"
                  value={
                    startCount != null
                      ? count(startCount)
                      : "—"
                  }
                />

                <Item
                  label="Current"
                  value={
                    current != null
                      ? count(current)
                      : "Unavailable"
                  }
                />

                <Item
                  label="Quantity"
                  value={
                    quantity != null
                      ? count(quantity)
                      : "Unavailable"
                  }
                />

                <Item
                  label="Remains"
                  value={
                    remains != null
                      ? count(remains)
                      : "—"
                  }
                />

                <Item
                  label="Mode"
                  value={
                    mode ?? "Unavailable"
                  }
                />

                <Item
                  label="Created"
                  value={
                    createdAt ? readableDate(createdAt, now) : "Unavailable"
                  }
                />

                {liveOrder ? (
                  <Item
                    label="Currency"
                    value={
                      liveOrder.currency ||
                      "—"
                    }
                  />
                ) : null}

                {request.refundAmount != null ? (
                  <Item
                    label="Refund logged"
                    value={`${currency ?? "Currency unknown"} ${request.refundAmount.toFixed(
                      2,
                    )}`}
                  />
                ) : null}
              </dl>

              {liveOrder ? (
                <p className="mt-3 text-xs text-muted">
                  Live values above come from the
                  SMMQuality order status API.
                  Service, link, quantity, current,
                  mode, user, and created date are
                  not provided by that API.
                </p>
              ) : null}
            </section>

            <section>
              <h3 className="text-xs font-medium text-muted">
                Notes
              </h3>

              {request.notes ? (
                <p className="mt-2 whitespace-pre-wrap text-sm text-pretty text-fg">
                  {request.notes}
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  No notes yet.
                </p>
              )}
            </section>

            <section>
              <h3 className="text-xs font-medium text-muted">
                Due
              </h3>

              <dl className="mt-3 grid grid-cols-1 gap-3 text-sm">
                <Item
                  label="Due"
                  value={
                    u === "closed"
                      ? STATUS_LABEL[
                          request.status
                        ]
                      : request.nextCheckAt
                        ? `${formatClock(
                            request.nextCheckAt,
                            now,
                          )} · ${
                            new Date(
                              request.nextCheckAt,
                            ).getTime() > now
                              ? `in ${formatDuration(
                                  new Date(
                                    request.nextCheckAt,
                                  ).getTime() -
                                    now,
                                )}`
                              : `overdue ${formatDuration(
                                  now -
                                    new Date(
                                      request.nextCheckAt,
                                    ).getTime(),
                                )}`
                          }`
                        : "Awaiting raise"
                  }
                />

                <Item
                  label="Logged"
                  value={formatClock(
                    request.createdAt,
                    now,
                  )}
                />

                <Item
                  label="First raised"
                  value={
                    request.firstRaisedAt
                      ? `${formatClock(
                          request.firstRaisedAt,
                          now,
                        )} · ${formatDuration(
                          elapsed * 3600000,
                        )} elapsed`
                      : "Not raised yet"
                  }
                />

                <Item
                  label="Next 24h check"
                  value={
                    request.nextCheckAt
                      ? `${formatClock(
                          request.nextCheckAt,
                          now,
                        )} · ${
                          new Date(
                            request.nextCheckAt,
                          ).getTime() > now
                            ? `in ${formatDuration(
                                new Date(
                                  request.nextCheckAt,
                                ).getTime() -
                                  now,
                              )}`
                            : `overdue ${formatDuration(
                                now -
                                  new Date(
                                    request.nextCheckAt,
                                  ).getTime(),
                              )}`
                        }`
                      : "—"
                  }
                />

                <Item
                  label="Refund window"
                  value={
                    request.firstRaisedAt
                      ? elapsed >= 72
                        ? "Reached (72h)"
                        : `${formatDuration(
                            (72 - elapsed) *
                              3600000,
                          )} remaining`
                      : "Starts after first raise"
                  }
                />
              </dl>
            </section>

            <section aria-labelledby="request-history">
              <div className="flex items-center justify-between gap-3">
                <h3 id="request-history" className="text-xs font-medium text-muted">Request timeline</h3>
                <span className="text-xs text-muted">{request.history.length} events</span>
              </div>
              {request.history.length ? <ol className="mt-4 border-l border-border pl-5">
                {[...request.history].reverse().map((h, i) => (
                  <li key={`${h.at}-${i}`} className="relative pb-5 last:pb-0">
                    <span aria-hidden="true" className="absolute -left-[25px] top-1.5 size-2 rounded-full bg-accent ring-4 ring-bg" />
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <p className="text-sm font-medium text-fg">{h.action}</p>
                      <time className="text-xs text-muted" dateTime={h.at}>{formatClock(h.at, now)}</time>
                    </div>
                    <p className="mt-1 text-xs text-muted">{h.actorName || (h.by === "senior" ? "Senior" : "Team")}</p>
                    {h.note && <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-3 text-sm text-fg">{h.note}</p>}
                  </li>
                ))}
              </ol> : <p className="mt-3 text-sm text-muted">No activity recorded yet.</p>}
            </section>
          </div>

          {!readOnly && <footer className="space-y-3 border-t border-border bg-surface-2/40 p-4 pb-6">
            <p className="text-xs text-subtle">
              Acting as{" "}
              {role === "senior"
                ? "Senior"
                : "Team"}
              . Track the order: completed,
              rejected, made partial, refunded,
              or processed manually.
            </p>

            <Textarea
              placeholder="Optional note for this status change"
              value={checkNote}
              onChange={(e) =>
                setCheckNote(
                  e.target.value,
                )
              }
              className="min-h-16"
            />

            {!closed && <div className="space-y-2 rounded-lg border border-border bg-bg/40 p-3">
              <Label htmlFor="check-outcome">Check outcome</Label>
              <Select value={checkOutcome} onValueChange={(value) => setCheckOutcome(value as CheckOutcome)}>
                <SelectTrigger id="check-outcome"><SelectValue placeholder="Select an outcome" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="unchanged">Checked - no status change</SelectItem>
                  <SelectItem value="unresolved" disabled={!request.firstRaisedAt}>Unresolved - pending again</SelectItem>
                  <SelectItem value="resolved">Resolved - completed</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted">{!request.firstRaisedAt ? "Raise the request before recording an unresolved follow-up." : checkOutcome === "unresolved" ? "The next check is scheduled when the issue is raised again." : "Use the optional note above to record your findings."}</p>
              <Button variant="outline" className="w-full" disabled={checkBusy || !checkOutcome} onClick={async () => { if (!checkOutcome) return; setCheckBusy(true); try { await check(request.id, checkNote, checkOutcome); setCheckNote(""); setCheckOutcome(""); toast.success(checkOutcome === "unresolved" ? "Check recorded. Request is pending again." : checkOutcome === "resolved" ? "Check recorded. Request completed." : "Check recorded."); if (checkOutcome === "resolved") onClose(); } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to record check."); } finally { setCheckBusy(false); } }}>{checkBusy ? "Recording..." : "Record check"}</Button>
            </div>}
            {!closed ? (
              <div className="grid grid-cols-2 gap-2">
                {request.status ===
                  "pending" ||
                request.status ===
                  "pending_again" ? (
                  <Button
                    onClick={() =>
                      mark(
                        request.status ===
                          "pending_again"
                          ? "raised_again"
                          : "in_progress",
                      )
                    }
                  >
                    {request.status ===
                    "pending_again"
                      ? "Raise again"
                      : "In progress"}
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      mark(
                        "pending_again",
                      )
                    }
                  >
                    Pending again
                  </Button>
                )}

                <Button
                  variant="secondary"
                  onClick={() =>
                    mark("completed")
                  }
                >
                  Completed
                </Button>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                onClick={() =>
                  mark(
                    "processed_manually",
                  )
                }
              >
                Processed manually
              </Button>

              <Button
                variant="outline"
                onClick={() =>
                  mark("rejected")
                }
              >
                Rejected
              </Button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 basis-full space-y-1 sm:basis-auto sm:flex-1">
                <Label htmlFor="amt">
                  Refund amount
                </Label>

                <Input
                  id="amt"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Unknown unless entered"
                  value={amount}
                  onChange={(e) => {
                    setAmount(
                      e.target.value,
                    );
                    setConfirmRefund(
                      false,
                    );
                  }}
                />
              </div>

              <Button
                className="flex-1 sm:flex-none"
                variant="outline"
                onClick={() =>
                  mark(
                    "made_partial",
                    refundValue,
                  )
                }
              >
                Made partial
              </Button>

              <Button
                className="flex-1 sm:flex-none"
                variant="danger"
                onClick={() => {
                  if (!confirmRefund) {
                    setConfirmRefund(
                      true,
                    );
                    return;
                  }

                  mark(
                    "refunded",
                    refundValue,
                  );
                }}
              >
                {confirmRefund
                  ? "Confirm refund"
                  : "Refunded"}
              </Button>
            </div>

            <div className="flex gap-2">
              <Select
                value={
                  pick || request.status
                }
                onValueChange={(v) =>
                  setPick(
                    v as Status,
                  )
                }
              >
                <SelectTrigger aria-label="New status">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem
                      key={s}
                      value={s}
                    >
                      {STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                variant="secondary"
                disabled={
                  !pick ||
                  pick === request.status
                }
                onClick={() => {
                  const money =
                    pick === "refunded" ||
                    pick ===
                      "made_partial"
                      ? refundValue
                      : undefined;

                  mark(
                    pick as Status,
                    money,
                  );

                  setPick("");
                }}
              >
                Set status
              </Button>
            </div>
          </footer>}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Item({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-xs text-subtle">
        {label}
      </dt>

      <dd className="mt-0.5 break-words text-sm tabular-nums text-fg">
        {value}
      </dd>
    </div>
  );
}