import { SignedOut } from "@relay/lib/auth/gates";
import { useCurrentUserState, type AppUser } from "@relay/lib/auth/use-current-user";
import { Download, Plus, Search, SlidersHorizontal } from "lucide-react";
import { PageHead, Panel, Tabs } from "@relay/components/app/relay-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { api } from "@relay/lib/api";
import type { Service } from "@relay/lib/services";
import { NewRequestDialog } from "@relay/components/app/new-request-dialog";
import { RequestDetail } from "@relay/components/app/request-detail";
import { ServiceInsights } from "@relay/components/app/service-insights";
import { RequestSummary, RequestTable, serviceOf } from "@relay/components/app/request-table";
import Pagination from "../../../components/dash/Pagination";
import usePaged from "../../../components/dash/usePaged";
import { showPage } from "../../../components/dash/listMotion";
import { Button } from "@relay/components/ui/button";
import { Input } from "@relay/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@relay/components/ui/select";
import { downloadCsv, requestsToCsv } from "@relay/lib/csv";
import { urgency, useNow } from "@relay/lib/now";
import { isCheckDue } from "@relay/lib/time";
import { serviceHealth, useDesk } from "@relay/lib/store";
import { SkeletonPage, SkeletonTable } from "../../../components/dash/Skeleton";
import {
  REQUEST_TYPES,
  TYPE_LABEL,

  type RequestType,
  type SupportRequest,
  type Urgency,
} from "@relay/lib/types";




// The queue tabs. "Need action" (refund window, overdue or due checks, waiting on senior) is where work starts.
const TABS = [
  { id: "all", label: "All requests" },
  { id: "action", label: "Need action" },
  { id: "pending", label: "Pending" },
  { id: "in_progress", label: "In progress" },
  { id: "checks", label: "24h checks" },
  { id: "closed", label: "Closed" },
] as const;
// What an empty queue says. Each line tells the team where things stand, not that something is missing.
const EMPTY_LINE: Record<string, string> = {
  all: "No requests yet.",
  action: "Nothing needs action right now.",
  pending: "Nothing is pending.",
  in_progress: "Nothing is in progress.",
  checks: "No 24-hour checks are due.",
  closed: "No closed requests yet.",
};
const QUEUE_LABEL: Record<string, string> = { refund: "Refund window", overdue: "Overdue checks", waiting_senior: "Waiting on senior", open: "Open" };

export default function ProtectedHome() {
  const { user, isPending } = useCurrentUserState();

  if (isPending) {
    return (
      <div className="min-h-dvh bg-bg p-6 text-fg"><SkeletonPage label="Loading SMM Support" /></div>
    );
  }

  if (!user) {
    return <SignedOut />;
  }

  return <Home user={user} />;
}
function Home({ user }: { user: AppUser }) {
  const requests = useDesk((s) => s.requests);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const loadingRef = useRef(false);
  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setRetrying(true);
    try { await useDesk.getState().load(); setLoaded(true); setLoadError(""); }
    catch (error) { setLoadError(error instanceof Error ? error.message : "Unable to load requests."); }
    finally { loadingRef.current = false; setRetrying(false); }
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 15000); return () => window.clearInterval(timer); }, [load]);
  useEffect(() => { useDesk.getState().setRole(user.role === "team" ? "team" : "senior"); }, [user.role]);
  const undo = useDesk((s) => s.undo);
  const now = useNow();
  // Team activity links here with ?order=ID: start on that order, in every queue.
  // Home links here with ?queue= (a tab, or "overdue") and ?assignee=none|mine, so its counts open the same list.
  const search = new URLSearchParams(useLocation().search);
  const orderParam = search.get("order") ?? "";
  const queueParam = search.get("queue") ?? "";
  const assigneeParam = search.get("assignee") ?? "";
  const [filter, setFilter] = useState(orderParam ? "all" : [...TABS.map((t) => t.id as string), "overdue", "open"].includes(queueParam) ? queueParam : "action");
  const [typeFilter, setTypeFilter] = useState<RequestType | "all">("all");
  const [assignee, setAssignee] = useState(["none", "mine"].includes(assigneeParam) ? assigneeParam : "all");
  // Who logged it: seniors check the team's entries, as they did in the sheet.
  const [addedBy, setAddedBy] = useState("all");
  const [serviceFilter, setServiceFilter] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [servicesError, setServicesError] = useState(false);
  useEffect(() => { let current = true; void api<{services: Service[]}>("/api/services?all=true").then((data) => { if (current) setServices(data.services); }).catch(() => { if (current) setServicesError(true); }); return () => { current = false; }; }, []);
  // Only services that have requests: filtering by one with none would always show an empty list.
  const serviceOptions = useMemo(() => {
    const choices = new Map<string, string>(), byId = new Map(services.map((service) => [service.id, service]));
    for (const request of requests) {
      if (request.service?.ref) { const key = `ref:${request.service.ref}`, known = byId.get(request.service.ref); if (!choices.has(key)) choices.set(key, known ? `${known.serviceId} - ${known.name}${known.active ? "" : " (inactive)"}` : `${request.service.serviceId} - ${request.service.name}`); }
      else if (request.order.service) choices.set(`name:${request.order.service}`, request.order.service);
    }
    return [...choices].sort((a, b) => a[1].localeCompare(b[1]));
  }, [services, requests]);
  const assigneeOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const r of requests) if (r.assignedTo?.id && r.assignedTo.id !== user.id) names.set(r.assignedTo.id, r.assignedTo.name);
    return [...names].sort((a, b) => a[1].localeCompare(b[1]));
  }, [requests, user.id]);
  const creatorOptions = useMemo(() => {
    const names = new Map<string, string>();
    for (const r of requests) if (r.createdBy?.id) names.set(r.createdBy.id, r.createdBy.name);
    return [...names].sort((a, b) => a[1].localeCompare(b[1]));
  }, [requests]);
  const [q, setQ] = useState(orderParam);
  const [openNew, setOpenNewState] = useState(false);
  // Remember what opened the new-request dialog so focus can go back there when it closes.
  const newOpener = useRef<HTMLElement | null>(null);
  const setOpenNew = useCallback((value: boolean) => {
    if (value && document.activeElement instanceof HTMLElement) newOpener.current = document.activeElement;
    setOpenNewState(value);
  }, []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const wide = useWide();
  const searchRef = useRef<HTMLInputElement>(null);
  // On phones the three pickers fold behind one "Filters" button so the list starts higher up.
  const [showFilters, setShowFilters] = useState(false);

  // Assignee, type, service and search narrow everything, so the tab counts follow them.
  const scopedRequests = useMemo(() => {
    const query = q.trim().toLowerCase();
    return requests
      .filter((r) => assignee === "all" ? true : assignee === "mine" ? r.assignedTo?.id === user.id : assignee === "none" ? !r.assignedTo : r.assignedTo?.id === assignee)
      .filter((r) => addedBy === "all" ? true : addedBy === "me" ? r.createdBy?.id === user.id : r.createdBy?.id === addedBy)
      .filter((r) => (typeFilter === "all" ? true : r.type === typeFilter))
      .filter((r) => !serviceFilter || (serviceFilter.startsWith("ref:") ? r.service?.ref === serviceFilter.slice(4) : r.order.service === serviceFilter.slice(5)))
      .filter((r) => !query || r.orderId.includes(query) || (r.order?.user ?? "").toLowerCase().includes(query) || (r.createdBy?.name ?? "").toLowerCase().includes(query) || serviceOf(r).toLowerCase().includes(query) || (r.service?.serviceId.toLowerCase().includes(query) ?? false) || (r.order?.link ?? "").toLowerCase().includes(query) || r.notes.toLowerCase().includes(query));
  }, [requests, assignee, addedBy, typeFilter, serviceFilter, q, user.id]);
  const health = useMemo(() => serviceHealth(requests, now), [requests, now]);
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, scopedRequests.filter((r) => matchesFilter(r, t.id, now)).length])) as Record<string, number>, [scopedRequests, now]);
  const list = useMemo(() => scopedRequests.filter((r) => matchesFilter(r, filter, now)).sort((a, b) => rank(a, now) - rank(b, now)), [scopedRequests, filter, now]);
  const paged = usePaged(list, { size: 25, resetKey: [assignee, addedBy, filter, typeFilter, serviceFilter, q].join("|") });

  const active = requests.find((r) => r.id === activeId) ?? null;
  // The panel shows the chosen request while it is on this page of the list, else the first one.
  const focused = (focusId && paged.pageItems.find((r) => r.id === focusId)) || paged.pageItems[0] || null;
  const select = (id: string) => { if (wide) setFocusId(id); else setActiveId(id); };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (e.key === "Escape") { setOpenNew(false); setActiveId(null); return; }
      if (typing) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); setOpenNew(true); }
      else if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key === "u" || e.key === "U" || ((e.key === "z" || e.key === "Z") && (e.metaKey || e.ctrlKey))) { e.preventDefault(); void undo().then((ok) => { if (ok) toast.message("Undid last change"); }); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, setOpenNew]);

  // Empty queues stay out of the way; All, Need action and the open queue always show.
  const tabs: { id: string; label: string; count?: number }[] = TABS.filter((t) => t.id === "all" || t.id === "action" || t.id === filter || counts[t.id] > 0).map((t) => ({ id: t.id, label: t.label, count: counts[t.id] }));
  const showService = serviceOptions.length > 1 || !!serviceFilter;
  const activeFilters = (addedBy !== "all" ? 1 : 0) + (assignee !== "all" ? 1 : 0) + (typeFilter !== "all" ? 1 : 0) + (serviceFilter ? 1 : 0);
  const narrowed = activeFilters > 0 || q.trim() !== "";
  const empty = narrowed
    ? { title: "No requests match this search or these filters.", hint: "Clear the search or a filter to see more." }
    : { title: EMPTY_LINE[filter] ?? "Nothing in this queue." };
  const pickers = showFilters ? "" : "max-sm:hidden";
  if (!TABS.some((t) => t.id === filter)) tabs.push({ id: filter, label: QUEUE_LABEL[filter] || "Filtered", count: list.length });

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <main className="relay-page space-y-6">
        <PageHead title="Requests" actions={<>
          <Button variant="secondary" className="h-11 px-4 text-[15px] pointer-fine:h-11" onClick={() => { downloadCsv(`relay-desk-${filter}.csv`, requestsToCsv(list)); toast.success(`Exported ${list.length} row${list.length === 1 ? "" : "s"}`); }}><Download />Export CSV</Button>
          {user.role !== "viewer" && <Button className="h-11 px-4 text-[15px] pointer-fine:h-11" onClick={() => setOpenNew(true)}><Plus />Log request</Button>}
        </>} />
        {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"><span>{loaded ? "Could not refresh requests. Showing the last available data." : "Could not load requests."} {loadError}</span><Button variant="outline" size="sm" onClick={() => void load()} disabled={retrying}>{retrying ? "Retrying..." : "Try again"}</Button></div>}
        {!loaded && !loadError && <SkeletonTable rows={6} columns={5} label="Loading requests" />}
        {servicesError && <p role="alert" className="rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm text-warn">Could not load the service list. Previously recorded services are still shown.</p>}
        {loaded && <>
        <Tabs label="Request queues" items={tabs} value={filter} onChange={setFilter} />

        {health.length > 0 && <section className="rounded-xl border border-warn/30 bg-warn/10 p-4">
          <p className="text-sm font-medium text-warn">Consider disabling a service</p>
          <ul className="mt-2 space-y-1 text-sm text-fg">{health.map((h) => <li key={h.service}><button type="button" className="text-left hover:underline" onClick={() => { setServiceFilter(`name:${h.service}`); setFilter("all"); }}><span className="font-medium">{h.count} issues</span><span className="text-muted"> in 7 days · </span>{h.service}</button></li>)}</ul>
        </section>}

        <Panel id="request-list" className="scroll-mt-4 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(320px,370px)]">
          <div className="min-w-0">
            <div className={`grid gap-3 p-4 sm:grid-cols-2 ${showService ? "lg:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))]" : "lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]"}`}>
              <div className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-1">
                <div className="relative min-w-0 flex-1">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
                  <Input ref={searchRef} className="pl-9" aria-label="Search requests" aria-keyshortcuts="/" placeholder="Search requests" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <Button type="button" variant="secondary" className="shrink-0 sm:hidden" aria-expanded={showFilters} aria-controls="request-filters" onClick={() => setShowFilters((v) => !v)}><SlidersHorizontal />Filters{activeFilters ? ` (${activeFilters})` : ""}</Button>
              </div>
              <div id="request-filters" className="contents">
              {showService && <Select value={serviceFilter ?? "all"} onValueChange={(value) => setServiceFilter(value === "all" ? null : value)}>
                <SelectTrigger aria-label="Filter by service" className={pickers}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All services</SelectItem>{serviceOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
              </Select>}
              <Select value={addedBy} onValueChange={setAddedBy}>
                <SelectTrigger aria-label="Filter by who added it" className={pickers}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">Added by anyone</SelectItem><SelectItem value="me">Added by me</SelectItem>{creatorOptions.filter(([id]) => id !== user.id).map(([id, name]) => <SelectItem key={id} value={id}>Added by {name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger aria-label="Filter by assignee" className={pickers}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All assignees</SelectItem><SelectItem value="mine">Assigned to me</SelectItem><SelectItem value="none">Unassigned</SelectItem>{assigneeOptions.map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as RequestType | "all")}>
                <SelectTrigger aria-label="Filter by type of request" className={pickers}><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All types</SelectItem>{REQUEST_TYPES.map((t) => <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>)}</SelectContent>
              </Select>
              </div>
            </div>
            <div className="border-t border-border"><RequestTable rows={paged.pageItems} now={now} focusId={wide ? focused?.id ?? null : null} onSelect={select} empty={empty} /></div>
            <div className="border-t border-border px-4 empty:hidden"><Pagination paged={paged} label="requests" onPage={() => showPage("request-list")} /></div>
          </div>
          {wide && <aside aria-label="Selected request" className="border-l border-border"><RequestSummary request={focused} now={now} onOpen={() => focused && setActiveId(focused.id)} /></aside>}
        </Panel>

        <ServiceInsights requests={requests} services={services} />
        </>}
      </main>

      <NewRequestDialog open={openNew} onOpenChange={setOpenNew} returnFocusTo={() => newOpener.current} onCreated={(id) => { setFocusId(id); setActiveId(id); }} />
      <RequestDetail request={active} now={now} onClose={() => setActiveId(null)} readOnly={user.role === "viewer"} />
    </div>
  );
}

/** True when the list has room for the request panel beside it. */
function useWide() {
  const query = "(min-width: 1280px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => { const m = window.matchMedia(query); const on = () => setWide(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []);
  return wide;
}

function matchesFilter(r: SupportRequest, filter: string, now: number) {
  const u = urgency(r, now);
  if (filter === "all") return true;
  if (filter === "open") return u !== "closed";
  if (filter === "closed") return u === "closed";
  if (filter === "waiting_senior") return u === "waiting_senior";
  if (filter === "pending") return r.status === "pending" || r.status === "pending_again";
  if (filter === "in_progress") return r.status === "in_progress" || r.status === "raised_again";
  if (filter === "overdue") return isCheckDue(r, now) && !!r.nextCheckAt && new Date(r.nextCheckAt).getTime() <= now;
  if (filter === "checks") return isCheckDue(r, now);
  if (filter === "refund") return u === "refund";
  if (filter === "action") return u !== "closed" && u !== "on_track";
  return true;
}

function rank(r: SupportRequest, now: number) {
  const order: Record<Urgency, number> = {
    refund: 0,
    overdue: 1,
    due_soon: 2,
    waiting_senior: 3,
    on_track: 4,
    closed: 5,
  };
  return order[urgency(r, now)] * 1e15 - new Date(r.createdAt).getTime();
}
