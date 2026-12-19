import { SignedOut, UserButton } from "@relay/lib/auth/gates";
import { useCurrentUserState, type AppUser } from "@relay/lib/auth/use-current-user";
import { Download, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@relay/lib/api";
import type { Service } from "@relay/lib/services";
import { NewRequestDialog } from "@relay/components/app/new-request-dialog";
import { RequestDetail } from "@relay/components/app/request-detail";
import { ServiceInsights } from "@relay/components/app/service-insights";
import { RequestTable } from "@relay/components/app/request-table";
import { ThemeToggle } from "@relay/components/app/theme-toggle";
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
import { downloadCsv, requestsToCsv } from "@relay/lib/csv";
import { urgency, useNow } from "@relay/lib/now";
import { isCheckDue } from "@relay/lib/time";
import { serviceHealth, useDesk } from "@relay/lib/store";
import {
  REQUEST_TYPES,
  STATUSES,
  STATUS_LABEL,
  TYPE_LABEL,

  type RequestType,
  type Status,
  type SupportRequest,
  type Urgency,
} from "@relay/lib/types";




const QUEUE_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "open", label: "Open" },
  { id: "action", label: "Need action" },
  { id: "checks", label: "24h checks" },
  { id: "refund", label: "Refund window" },
  { id: "closed", label: "Closed" },
  { id: "pending", label: "Pending" },
  { id: "waiting_senior", label: "Waiting on senior" },
  { id: "overdue", label: "Overdue checks" },
];

export default function ProtectedHome() {
  const { user, isPending } = useCurrentUserState();

  if (isPending) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg text-fg">
        <p className="text-sm text-muted">Loading workspace…</p>
      </div>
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
  const [scope, setScope] = useState<"mine" | "team">("team");
  const [filter, setFilter] = useState("action");
  const [typeFilter, setTypeFilter] = useState<RequestType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");

  const [serviceFilter, setServiceFilter] = useState<string | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [servicesError, setServicesError] = useState(false);
  useEffect(() => { let current = true; void api<{services: Service[]}>("/api/services?all=true").then((data) => { if (current) setServices(data.services); }).catch(() => { if (current) setServicesError(true); }); return () => { current = false; }; }, []);
  const serviceOptions = useMemo(() => {
    const choices = new Map<string, string>();
    for (const service of services) choices.set(`ref:${service.id}`, `${service.serviceId} - ${service.name}${service.active ? "" : " (inactive)"}`);
    for (const request of requests) {
      if (request.service?.ref) { const key = `ref:${request.service.ref}`; if (!choices.has(key)) choices.set(key, `${request.service.serviceId} - ${request.service.name}`); }
      else if (request.order.service) choices.set(`name:${request.order.service}`, request.order.service);
    }
    return [...choices].sort((a, b) => a[1].localeCompare(b[1]));
  }, [services, requests]);
  const serviceFilterLabel = serviceOptions.find(([value]) => value === serviceFilter)?.[1] ?? serviceFilter?.replace(/^name:/, "") ?? "";
  const [q, setQ] = useState("");
  const [openNew, setOpenNew] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);
  const chooseQueue = (value: string) => {
    setFilter(value); setStatusFilter("all"); setTypeFilter("all"); setServiceFilter(null); setQ(""); setSelected(new Set());
  };

  const scopedRequests = useMemo(() => scope === "mine" ? requests.filter(r => r.assignedTo?.id === user.id) : requests, [scope, requests, user.id]);
  const health = useMemo(() => serviceHealth(scopedRequests, now), [scopedRequests, now]);
  const stats = useMemo(() => countStats(scopedRequests, now), [scopedRequests, now]);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return scopedRequests
      .filter((r) => matchesFilter(r, filter, now))
      .filter((r) => (typeFilter === "all" ? true : r.type === typeFilter))
      .filter((r) => (statusFilter === "all" ? true : r.status === statusFilter))

      .filter((r) => !serviceFilter || (serviceFilter.startsWith("ref:") ? r.service?.ref === serviceFilter.slice(4) : r.order.service === serviceFilter.slice(5)))
      .filter((r) => {
        if (!query) return true;
        return (
          r.orderId.includes(query) ||
          r.order.user.toLowerCase().includes(query) ||
          r.order.service.toLowerCase().includes(query) ||
          (r.service?.serviceId.toLowerCase().includes(query) ?? false) ||
          r.order.link.toLowerCase().includes(query) ||
          r.notes.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => rank(a, now) - rank(b, now));
  }, [scopedRequests, filter, typeFilter, statusFilter, serviceFilter, q, now]);


  const active = requests.find((r) => r.id === activeId) ?? null;
  const exportRows = list.filter((r) => selected.size === 0 || selected.has(r.id));

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (e.key === "Escape") {
        setOpenNew(false);
        setActiveId(null);
        return;
      }
      if (typing) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setOpenNew(true);
      } else if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "u" || e.key === "U" || ((e.key === "z" || e.key === "Z") && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        void undo().then((ok) => { if (ok) toast.message("Undid last change"); });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="relative z-20 border-b border-border bg-bg/95 backdrop-blur lg:sticky lg:top-0">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-auto">
            <h1 className="text-lg font-semibold tracking-tight">Dashboard</h1>
          </div>
          <ThemeToggle />
          <UserButton />
          {user.role !== "viewer" && <Button onClick={() => setOpenNew(true)}>
            <Plus />
            New request
          </Button>}
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="mt-1 text-2xl font-semibold tracking-tight">Request queue</h2></div><div role="group" aria-label="Request view" className="inline-flex rounded-lg border border-border bg-surface p-1"><Button variant={scope === "team" ? "secondary" : "ghost"} aria-pressed={scope === "team"} onClick={() => { setScope("team"); setSelected(new Set()); }}>Team queue</Button><Button variant={scope === "mine" ? "secondary" : "ghost"} aria-pressed={scope === "mine"} onClick={() => { setScope("mine"); setSelected(new Set()); }}>My Tasks</Button></div></div>
        {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"><span>{loaded ? "Could not refresh requests. Showing the last available data." : "Could not load requests."} {loadError}</span><Button variant="outline" size="sm" onClick={() => void load()} disabled={retrying}>{retrying ? "Retrying..." : "Try again"}</Button></div>}
        {!loaded && !loadError && <p role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">Loading requests...</p>}
        {servicesError && <p role="alert" className="rounded-xl border border-warn/30 bg-warn/10 p-4 text-sm text-warn">Could not load the service list. Previously recorded services are still shown.</p>}
        {loaded && <>
        <p className="text-xs text-muted lg:hidden">Swipe to see all request totals</p>
        <section aria-label="Request summary" className="grid grid-flow-col auto-cols-[minmax(132px,1fr)] gap-3 overflow-x-auto pb-2 lg:grid-flow-row lg:auto-cols-auto lg:grid-cols-4 xl:grid-cols-7">
          <Stat label="Pending" value={stats.pending} onClick={() => chooseQueue("pending")} />
          <Stat label="Overdue checks" value={stats.overdue} warn={stats.overdue > 0} onClick={() => chooseQueue("overdue")} />
          <Stat label="Closed" value={stats.closed} onClick={() => chooseQueue("closed")} />
          <Stat
            label="Waiting on senior"
            value={stats.waiting}
            onClick={() => chooseQueue("waiting_senior") }

          />
          <Stat
            label="24h check due"
            value={stats.checks}
            accent={stats.checks > 0}
            onClick={() => chooseQueue("checks") }

          />
          <Stat
            label="Suggest refund"
            value={stats.refund}
            warn={stats.refund > 0}
            onClick={() => chooseQueue("refund") }

          />
          <Stat
            label="Open"
            value={stats.open}
            onClick={() => chooseQueue("open") }
          />

        </section>

        {health.length > 0 ? (
          <section className="rounded-xl border border-warn/30 bg-warn/10 p-4">
            <p className="text-sm font-medium text-warn">Consider disabling a service</p>
            <ul className="mt-2 space-y-1 text-sm text-fg">
              {health.map((h) => (
                <li key={h.service}>
                  <button
                    type="button"
                    className="text-left hover:underline"
                    onClick={() => {
                      setServiceFilter(`name:${h.service}`);
                      setFilter("all");
                    }}
                  >
                    <span className="font-medium">{h.count} issues</span>
                    <span className="text-muted"> in 7 days · </span>
                    {h.service}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {serviceFilter ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm">
            <span className="text-muted">Service</span>
            <span className="min-w-0 truncate text-fg">{serviceFilterLabel}</span>
            <Button size="sm" variant="ghost" onClick={() => setServiceFilter(null)}>
              Clear
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-end justify-between gap-2"><div><h3 className="mt-1 text-lg font-semibold tracking-tight">Requests</h3></div><p className="text-sm text-muted">{list.length} {list.length === 1 ? "request" : "requests"} shown</p></div>
        <div className="grid gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="queue-type">Type of request</Label>
            <Select
              value={typeFilter}
              onValueChange={(v) => setTypeFilter(v as RequestType | "all")}
            >
              <SelectTrigger id="queue-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {REQUEST_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {TYPE_LABEL[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="queue-status">Status</Label>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                const next = v as Status | "all";
                setStatusFilter(next);
                if (next !== "all") setFilter("all");
              }}
            >
              <SelectTrigger id="queue-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="queue-service">Service</Label>
            <Select value={serviceFilter ?? "all"} onValueChange={(value) => setServiceFilter(value === "all" ? null : value)}>
              <SelectTrigger id="queue-service" aria-label="Filter by service"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All services</SelectItem>{serviceOptions.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="queue-filter">Queue</Label>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger id="queue-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUEUE_FILTERS.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              ref={searchRef}
              className="pl-9"
              aria-label="Search requests"
              placeholder="Search ID, user, service, link, notes  (/)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              downloadCsv(`relay-desk-${filter}.csv`, requestsToCsv(exportRows));
              toast.success(
                `Exported ${exportRows.length} row${exportRows.length === 1 ? "" : "s"}`,
              );
            }}
          >
            <Download />
            {selected.size > 0 ? `Export ${selected.size}` : "Export CSV"}
          </Button>
        </div>

        <RequestTable
          rows={list}
          now={now}
          selected={selected}
          onToggle={(id) => {
            setSelected((prev) => {
              const next = new Set(prev);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            });
          }}
          onToggleAll={(ids, on) => {
            setSelected((prev) => {
              const next = new Set(prev);
              for (const id of ids) {
                if (on) next.add(id);
                else next.delete(id);
              }
              return next;
            });
          }}
          onOpen={setActiveId}
        />

        <ServiceInsights requests={scopedRequests} services={services} />
        </>}

      </main>

      <NewRequestDialog
        open={openNew}
        onOpenChange={setOpenNew}
        onCreated={(id) => setActiveId(id)}
      />
      <RequestDetail request={active} now={now} onClose={() => setActiveId(null)} readOnly={user.role === "viewer"} />
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
  warn,
  onClick,
}: {
  label: string;
  value: number;
  accent?: boolean;
  warn?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border border-border bg-surface p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transform-none"
    >
      <p className="text-xs text-muted">{label}</p>
      <p
        className={`mt-2 font-mono text-2xl tabular-nums ${
          warn ? "text-danger" : accent ? "text-warn" : "text-fg"
        }`}
      >
        {value}
      </p>
    </button>
  );
}

function matchesFilter(r: SupportRequest, filter: string, now: number) {
  const u = urgency(r, now);
  if (filter === "all") return true;
  if (filter === "open") return u !== "closed";
  if (filter === "closed") return u === "closed";
  if (filter === "waiting_senior") return u === "waiting_senior";
  if (filter === "pending") return r.status === "pending" || r.status === "pending_again";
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

function countStats(requests: SupportRequest[], now: number) {
  let waiting = 0;
  let checks = 0;
  let refund = 0;
  let open = 0;
  let pending = 0;
  let overdue = 0;
  let closed = 0;
  for (const r of requests) {
    const u = urgency(r, now);
    if (u !== "closed") open += 1;
    else closed += 1;
    if (r.status === "pending" || r.status === "pending_again") pending += 1;
    if (isCheckDue(r, now) && r.nextCheckAt && new Date(r.nextCheckAt).getTime() <= now) overdue += 1;
    if (u === "waiting_senior") waiting += 1;
    if (isCheckDue(r, now)) checks += 1;
    if (u === "refund") refund += 1;
  }
  return { waiting, checks, refund, open, pending, overdue, closed };
}
