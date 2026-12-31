import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import DateField from "../../../../components/dash/DateField";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@relay/components/ui/select";
import type { Service } from "@relay/lib/services";
import { STATUSES, STATUS_LABEL, type Status, type SupportRequest } from "@relay/lib/types";

function serviceKey(r: SupportRequest) { return r.service?.ref ? `ref:${r.service.ref}` : r.order.service ? `name:${r.order.service}` : "unknown"; }
function serviceName(r: SupportRequest) { return r.service ? `${r.service.serviceId} - ${r.service.name}` : r.order.service || "Unknown service"; }
function localDate(value: string) { const d = new Date(value); return Number.isFinite(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : ""; }
type Group = { name: string; issues: number; refunds: number; unknownAmounts: number; amounts: Map<string, number> };
export function ServiceInsights({ requests }: { requests: SupportRequest[]; services?: Service[] }) {
 const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [status, setStatus] = useState<Status | "all">("all");
 const groups = useMemo(() => { const result = new Map<string, Group>(); for (const request of requests) { const date = localDate(request.createdAt); const key = serviceKey(request); if ((from && (!date || date < from)) || (to && (!date || date > to)) || (status !== "all" && request.status !== status)) continue; const group = result.get(key) ?? { name: serviceName(request), issues: 0, refunds: 0, unknownAmounts: 0, amounts: new Map() }; group.issues++; if (request.status === "refunded" || (request.status === "made_partial" && request.refundAmount != null)) { group.refunds++; if (request.refundAmount == null || !Number.isFinite(request.refundAmount)) group.unknownAmounts++; else { const currency = request.smmQualityOrder?.currency?.trim() || "Currency unknown"; group.amounts.set(currency, (group.amounts.get(currency) ?? 0) + request.refundAmount); } } result.set(key, group); } return [...result.entries()].sort((a,b) => b[1].issues - a[1].issues || a[1].name.localeCompare(b[1].name)); }, [requests, from, to, status]);
 if (!requests.length) return null;
 const field = "flex h-10 w-full rounded-md border border-border bg-surface px-3 text-sm text-fg placeholder:text-subtle outline-none transition-[border-color,box-shadow] duration-150 focus-visible:ring-2 focus-visible:ring-accent/40";
 const amounts = (group: Group) => !group.refunds ? <span className="text-muted">—</span> : <>{group.amounts.size ? [...group.amounts].map(([currency,amount]) => `${currency} ${amount.toFixed(2)}`).join("; ") : <span className="text-muted">Not recorded</span>}{group.amounts.size > 0 && group.unknownAmounts > 0 ? <span className="text-muted"> ({group.unknownAmounts} not recorded)</span> : null}</>;
 // Closed by default so the queue stays the first thing on the page; open it when reviewing services.
 return <details className="group rounded-xl border border-border bg-surface">
  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
   <span><span className="block text-base font-semibold">Service insights</span><span className="mt-1 block text-sm text-muted">Requests and refunds per service.</span></span>
   <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
  </summary>
  <div className="flex flex-wrap items-end justify-end gap-4 border-t border-border p-5">
   <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[9.5rem_9.5rem_11rem]">
    <DateField id="insights-from" aria-label="From date" placeholder="From date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} className={field} />
    <DateField id="insights-to" aria-label="To date" placeholder="To date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className={field} />
    <Select value={status} onValueChange={v => setStatus(v as Status | "all")}><SelectTrigger aria-label="Status" className="h-10"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{STATUSES.map(value => <SelectItem key={value} value={value}>{STATUS_LABEL[value]}</SelectItem>)}</SelectContent></Select>
   </div>
  </div>
  {from && to && from > to ? <p role="alert" className="border-t border-border p-5 text-sm text-danger">The end date must be on or after the start date.</p> : groups.length ? <div className="overflow-x-auto border-t border-border" tabIndex={0} role="region" aria-label="Service insights, scrollable table"><table className="relay-table min-w-[560px]"><thead><tr><th>Service</th><th className="text-right">Requests</th><th className="text-right">Refunds</th><th>Refunded amount</th></tr></thead><tbody>{groups.map(([key,group]) => <tr key={key}><td className={group.name === "Unknown service" ? "text-muted" : "font-medium"}>{group.name}</td><td className="text-right tabular-nums">{group.issues}</td><td className="text-right tabular-nums">{group.refunds}</td><td className="tabular-nums">{amounts(group)}</td></tr>)}</tbody></table></div> : <p className="border-t border-border p-5 text-sm text-muted">No requests match these filters.</p>}
  <p className="border-t border-border px-5 py-3 text-xs text-muted">By the date each request was logged. Refunds include partial refunds. Refund rates need total orders per service, which aren't tracked.</p>
 </details>;
}
