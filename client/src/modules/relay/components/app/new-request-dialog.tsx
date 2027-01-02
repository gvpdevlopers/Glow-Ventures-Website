import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@relay/lib/api";
import { ServicePicker } from "@relay/components/app/service-picker";
import { Choice } from "@relay/components/app/relay-ui";
import type { Service } from "@relay/lib/services";
import { useCurrentUserState } from "@relay/lib/auth/use-current-user";
import { Button } from "@relay/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@relay/components/ui/dialog";
import { Input } from "@relay/components/ui/input";
import { Label } from "@relay/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@relay/components/ui/select";
import { Textarea } from "@relay/components/ui/textarea";
import { useDesk } from "@relay/lib/store";
import {
  CHANNELS, CHANNEL_LABEL, REQUEST_TYPES, STATUS_LABEL, TERMINAL_STATUSES, TYPE_LABEL,
  type Channel, type Employee, type RequestType, type SmmQualityOrderSnapshot,
} from "@relay/lib/types";

// Logging a request should be as quick as a row in the old sheet: order ID, issue, source, done.
// The panel lookup, service and assignee help but never block saving.
export function NewRequestDialog({ open, onOpenChange, onCreated, returnFocusTo }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (id: string) => void;
  /** What gets focus back when the dialog closes (it is opened from state, not a Radix trigger). */
  returnFocusTo?: () => HTMLElement | null;
}) {
  const { user } = useCurrentUserState();
  const createRequest = useDesk((s) => s.createRequest);
  const requests = useDesk((s) => s.requests);
  const orderInput = useRef<HTMLInputElement>(null);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    void api<{ users: Employee[] }>("/api/requests/assignees").then((r) => { if (live) setEmployees(r.users); }).catch(() => {});
    void api<{ services: Service[] }>("/api/services").then((r) => { if (live) setServices(r.services); }).catch(() => {});
    return () => { live = false; };
  }, [open]);

  const [orderId, setOrderId] = useState("");
  const [type, setType] = useState<RequestType>("refill");
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [notes, setNotes] = useState("");
  const [serviceRef, setServiceRef] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [order, setOrder] = useState<SmmQualityOrderSnapshot | null>(null);
  const [lookup, setLookup] = useState<"idle" | "loading" | "failed">("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  const id = orderId.trim();
  const validId = /^\d{1,12}$/.test(id);
  // Earlier requests for this order: an open one for the same issue is usually a repeat.
  const earlier = useMemo(() => (id ? requests.filter((r) => r.orderId === id) : []), [requests, id]);
  const openSame = earlier.find((r) => r.type === type && !TERMINAL_STATUSES.includes(r.status));

  function reset(keepSource = false) {
    setOrderId(""); setType("refill"); if (!keepSource) setChannel("whatsapp"); setNotes(""); setServiceRef("");
    setAssigneeId(user?.id ?? ""); setOrder(null); setLookup("idle"); setError(""); setConfirmDuplicate(false); setSaving(false);
  }
  useEffect(() => { if (open) setAssigneeId((current) => current || user?.id || ""); }, [open, user?.id]);

  async function lookUp() {
    if (!validId) return;
    setLookup("loading"); setOrder(null);
    try {
      const data = await api<{ success: boolean; order: SmmQualityOrderSnapshot }>("/api/smmquality/order", { method: "POST", body: JSON.stringify({ orderId: id }) });
      setOrder(data.order); setLookup("idle");
    } catch { setLookup("failed"); }
  }

  async function submit(addAnother: boolean) {
    if (!validId) { setError("Enter the order ID, numbers only."); orderInput.current?.focus(); return; }
    if (type === "other" && !notes.trim()) { setError("Describe the issue in the note."); return; }
    if (openSame && !confirmDuplicate) { setError(""); setConfirmDuplicate(true); return; }
    setSaving(true); setError("");
    try {
      const created = await createRequest({ orderId: id, type, channel, notes, serviceRef: serviceRef || undefined, assigneeId: assigneeId || undefined, allowDuplicate: confirmDuplicate });
      toast.success(`Logged #${id}`, { description: created.lookupError ? "Order details could not be loaded from the panel. Refresh them from the request later." : undefined });
      if (addAnother) { reset(true); orderInput.current?.focus(); }
      else { reset(); onOpenChange(false); onCreated(created.id); }
    } catch (err) {
      const duplicateId = (err as { data?: { duplicateId?: string } }).data?.duplicateId;
      if (duplicateId) setConfirmDuplicate(true);
      else setError(err instanceof Error ? err.message : "Unable to log the request.");
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) reset(); onOpenChange(value); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto"
        onOpenAutoFocus={(event) => { event.preventDefault(); orderInput.current?.focus(); }}
        onCloseAutoFocus={(event) => { const target = returnFocusTo?.(); if (target?.isConnected) { event.preventDefault(); target.focus(); } }}>
        <DialogTitle>Log a support request</DialogTitle>
        <DialogDescription className="sr-only">Order ID, the issue and where it came from. Everything else is optional.</DialogDescription>

        <form className="mt-5 space-y-5" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
          <div className="space-y-2">
            <Label htmlFor="order-id">Order ID</Label>
            <Input id="order-id" ref={orderInput} inputMode="numeric" autoComplete="off" placeholder="e.g. 399509" value={orderId} disabled={saving}
              aria-invalid={Boolean(error) && !validId} aria-describedby="order-help"
              onChange={(event) => { setOrderId(event.target.value.replace(/[^\d]/g, "")); setOrder(null); setLookup("idle"); setError(""); setConfirmDuplicate(false); }}
              onBlur={() => void lookUp()} />
            <p id="order-help" className="min-h-5 text-sm text-muted" aria-live="polite">
              {lookup === "loading" ? "Checking the panel..."
                : order ? <>Panel: <span className="text-fg">{order.status ?? "Unknown status"}</span>{order.startCount != null ? ` · start ${order.startCount.toLocaleString("en-IN")}` : ""}{order.remains != null ? ` · ${order.remains.toLocaleString("en-IN")} remaining` : ""}</>
                : lookup === "failed" ? "Order details are not available from the panel right now. You can still log it."
                : earlier.length ? `${earlier.length} earlier request${earlier.length === 1 ? "" : "s"} for this order.` : ""}
            </p>
          </div>

          <div className="space-y-2">
            <Label id="issue-label">Issue</Label>
            <Choice label="Issue" value={type} onChange={(value) => { setType(value); setConfirmDuplicate(false); }} disabled={saving}
              options={REQUEST_TYPES.map((value) => ({ value, label: TYPE_LABEL[value] }))} />
          </div>

          <div className="space-y-2">
            <Label>Came from</Label>
            <Choice label="Came from" value={channel} onChange={setChannel} disabled={saving}
              options={CHANNELS.map((value) => ({ value, label: CHANNEL_LABEL[value] }))} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="request-notes">Note{type === "other" ? "" : <span className="font-normal text-muted"> (optional)</span>}</Label>
            <Textarea id="request-notes" rows={3} value={notes} disabled={saving} onChange={(event) => { setNotes(event.target.value); setError(""); }}
              placeholder={type === "other" ? "What is wrong with the order?" : "Anything the next person should know"} />
          </div>

          <details className="group rounded-lg border border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-medium text-fg">
              More details<span className="text-muted">{[serviceRef && "service", assigneeId && assigneeId !== user?.id && "assignee"].filter(Boolean).join(", ") || "service, assignee"}</span>
            </summary>
            <div className="space-y-4 border-t border-border p-3">
              <div className="space-y-2">
                <Label htmlFor="service-search">Service <span className="font-normal text-muted">(optional)</span></Label>
                <ServicePicker services={services} value={serviceRef} onChange={setServiceRef} disabled={saving} />
                {services.length === 0 && user?.role === "admin" && <p className="text-sm text-muted">No services yet. <Link to="/services" className="text-fg underline underline-offset-4" onClick={() => onOpenChange(false)}>Add them in Services</Link>.</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="assigned-employee">Assign to</Label>
                <Select value={assigneeId} onValueChange={setAssigneeId} disabled={saving || employees.length === 0}>
                  <SelectTrigger id="assigned-employee"><SelectValue placeholder="Me" /></SelectTrigger>
                  <SelectContent>{employees.map((employee) => <SelectItem key={employee.id} value={employee.id}>{employee.id === user?.id ? `${employee.name} (me)` : employee.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          </details>

          {confirmDuplicate && openSame && <div role="alert" className="rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm">
            <p className="font-medium text-fg">#{id} already has an open {TYPE_LABEL[type].toLowerCase()} request</p>
            <p className="mt-1 text-muted">{STATUS_LABEL[openSame.status]}{openSame.assignedTo ? `, with ${openSame.assignedTo.name}` : ""}. Open it instead, or log this one as a repeat.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={() => { reset(); onOpenChange(false); onCreated(openSame.id); }}>Open the existing request</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void submit(false)} disabled={saving}>Log as a repeat</Button>
            </div>
          </div>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="ghost" onClick={() => { reset(); onOpenChange(false); }}>Cancel</Button>
            <Button type="button" variant="secondary" disabled={saving || !validId} onClick={() => void submit(true)}>Log and add another</Button>
            <Button type="submit" disabled={saving || !validId}>{saving ? "Logging..." : "Log request"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
