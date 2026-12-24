import { useCallback } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { levelLabel } from "../../utils/hubAccess";
import { EmptyState, PageHeader, SectionHeader, Stats } from "../../components/dash";

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const rupees = (n) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
const settled = (result) => (result?.status === "fulfilled" ? result.value : null);

// One call per module the person has; a module that fails just drops out.
const loadAttention = async (keys, isAdmin) => {
  const [content, relay, cashbook, hr] = await Promise.allSettled([
    keys.includes("content") ? hubService.getContentSummary() : null,
    keys.includes("relay") ? hubService.getRelaySummary() : null,
    keys.includes("cashbook") ? hubService.getCashbookSummary() : null,
    keys.includes("hr") ? hubService.getHrSummary() : null,
  ]);
  const items = [];
  const c = settled(content);
  if (c) {
    items.push({ label: "Pending orders", value: c.pendingOrders, to: isAdmin ? "/admin/orders?status=pending" : "/staff/orders?status=pending",
      tone: c.pendingOrders ? "warning" : undefined, hint: c.pendingOrders ? "Waiting to start" : "All clear" });
    if (typeof c.codToCollect === "number") items.push({ label: "COD to collect", value: c.codToCollect, to: "/admin/cod?filter=pending",
      tone: c.codToCollect ? "warning" : undefined, hint: c.codToCollect ? "Cash still with clients" : "All clear" });
  }
  const r = settled(relay);
  if (r) items.push({ label: "Relay requests open", value: r.open, to: "/m/relay",
    tone: r.mine ? "warning" : undefined, hint: r.open ? `${r.mine} assigned to you` : "All clear" });
  const b = settled(cashbook);
  if (b) items.push({ label: "Cash in the box", value: rupees(b.left), to: "/m/cashbook",
    hint: `of ${rupees(b.collected)} collected` });
  const h = settled(hr);
  if (h) items.push({ label: "New billing details", value: h.newResponses, to: "/m/hr/billing",
    tone: h.newResponses ? "warning" : undefined, hint: h.newResponses ? "Waiting for a review" : "All reviewed" });
  return items;
};

export default function HubHome() {
  const { user } = useAuth();
  const load = useCallback(async () => (await hubService.getMyModules()).modules || [], []);
  const { data, loading, error, reload } = useAsyncResource(load, {
    initialData: user?.hub?.modules || [], errorMessage: "Unable to load your modules.",
  });
  const modules = data || [];
  const firstName = String(user?.name || "").trim().split(/\s+/)[0];
  const isAdmin = user?.role === "admin";
  const moduleKeys = modules.map((module) => module.key).sort().join(",");
  const loadSummary = useCallback(() => loadAttention(moduleKeys.split(","), isAdmin), [moduleKeys, isAdmin]);
  const attention = useAsyncResource(loadSummary, { initialData: [], errorMessage: "Unable to load the summary." });
  const attentionItems = attention.data || [];
  const watched = ["content", "relay", "cashbook", "hr"].filter((key) => moduleKeys.split(",").includes(key));

  return <div className="mx-auto max-w-[1100px]">
    <PageHeader title={`${greeting()}${firstName ? `, ${firstName}` : ""}`} />

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => reload()}>Retry</button></p>}

    {!loading && !error && modules.length === 0 && <EmptyState title="No modules yet" description="Ask an admin to give you access." />}

    {watched.length > 0 && (attention.loading || attentionItems.length > 0) && <section aria-label="Needs attention" className="mb-8">
      <SectionHeader title="Needs attention" />
      <Stats loading={attention.loading} items={attention.loading
        ? watched.map((key) => ({ label: { content: "Pending orders", relay: "Relay requests open", cashbook: "Cash in the box", hr: "New billing details" }[key], value: 0 }))
        : attentionItems} />
    </section>}

    {modules.length > 0 && <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {modules.map((module) => <li key={module.key}>
        <Link to={module.path} className="group flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-300 hover:bg-zinc-50">
          <span className="flex items-start justify-between gap-3">
            <span className="text-base font-medium text-zinc-900">{module.name}</span>
            <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden="true" className="text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-zinc-900" />
          </span>
          <span className="mt-2 flex-1 text-sm leading-6 text-zinc-500">{module.description}</span>
          <span className="mt-4 text-xs text-zinc-500">{levelLabel(module.level)}</span>
        </Link>
      </li>)}
    </ul>}
  </div>;
}
