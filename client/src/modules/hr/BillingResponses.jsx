import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Download, Loader2, PencilLine, Search, X } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RefreshButton, Segmented, SkeletonRows, Stats } from "../../components/dash";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { moduleLevel } from "../../utils/hubAccess";
import hrService from "./hrService";
import { ShareCard } from "./editorKit";
import SheetBackup from "./SheetBackup";
import BillingStatus from "./BillingStatus";
import { formatDateTime, isThisMonth, secondaryAnswers } from "./billingShared";

const FILTERS = [{ value: "all", label: "All" }, { value: "new", label: "New" }, { value: "reviewed", label: "Reviewed" }];

/** HR > Billing responses: what clients sent through the billing form, newest first. */
export default function BillingResponses() {
  const { user } = useAuth();
  const level = moduleLevel(user, "hr");
  const load = useCallback(() => hrService.getBillingResponses(), []);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the billing responses." });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [downloading, setDownloading] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  const responses = useMemo(() => data?.responses || [], [data]);
  const fields = data?.fields || [];
  const counts = useMemo(() => ({
    all: responses.length,
    new: responses.filter((response) => response.status === "new").length,
    month: responses.filter((response) => isThisMonth(response.createdAt)).length,
  }), [responses]);
  const shown = useMemo(() => responses.filter((response) => {
    if (filter !== "all" && response.status !== filter) return false;
    if (!search) return true;
    return [response.reference, response.notes, ...Object.values(response.answers || {})].some((value) => String(value || "").toLowerCase().includes(search));
  }), [responses, filter, search]);

  const download = async () => {
    setDownloading(true);
    try {
      await hrService.downloadBillingResponses();
    } catch {
      toast.error("Couldn't download the file. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  const link = `${window.location.origin}${data?.publicPath || "/billing-agreement"}`;

  return <div className="max-w-(--page-read)">
    <PageHeader title="Billing responses" description="Billing details and terms acceptance that clients sent through the billing form."
      actions={<>
        <RefreshButton onClick={() => reload(true)} busy={loading && Boolean(data)} />
        <button type="button" className="dashboard-action dashboard-action--secondary" onClick={download} disabled={downloading || !responses.length}>
          {downloading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}Download Excel
        </button>
      </>} />

    {error && !data && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {error} <button type="button" className="font-medium underline" onClick={() => reload()}>Try again</button>
    </div>}

    <div className="hr-layout">
      <aside className="hr-aside">
        <ShareCard link={link} title="Share with clients" label="Link to the billing form"
          description="Send this link by WhatsApp or email. Clients fill in their details and accept the terms; search engines are asked not to list it." />
        <Link to="/m/hr/billing-form" className="hr-aside-link">
          <PencilLine size={15} aria-hidden="true" />
          <span>Change the questions or terms</span>
          <ArrowRight size={15} aria-hidden="true" className="ml-auto" />
        </Link>
        <SheetBackup level={level} />
      </aside>

      <div className="hr-form">
        <Stats loading={loading && !data} items={[
          { label: "Responses", value: counts.all },
          { label: "New", value: counts.new, tone: counts.new ? "warning" : undefined, hint: counts.new ? "Waiting for a review" : "All reviewed" },
          { label: "This month", value: counts.month },
        ]} />

        <section aria-labelledby="hr-responses-title" className="hr-card hr-card--flush">
          <h2 id="hr-responses-title" className="sr-only">Responses</h2>
          <div className="hr-toolbar">
            <div className="hr-search">
              <Search size={15} aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, GSTIN, project…"
                aria-label="Search responses" />
              {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear the search"><X size={14} aria-hidden="true" /></button>}
            </div>
            <Segmented label="Show" value={filter} onChange={setFilter}
              options={FILTERS.map((option) => ({ ...option, label: option.value === "new" && counts.new ? `New (${counts.new})` : option.label }))} />
          </div>

          {loading && !data && <div className="p-4"><SkeletonRows rows={5} label="Loading responses" /></div>}

          {data && !responses.length && <div className="p-6"><EmptyState title="No responses yet"
            description="Share the form link with clients. What they send shows up here, and in the sheet backup once it is connected." /></div>}

          {data && responses.length > 0 && !shown.length && <div className="p-6"><EmptyState title="Nothing matches"
            description={search ? `No response contains “${query.trim()}”.` : "No responses with this status."}
            action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => { setQuery(""); setFilter("all"); }}>Show all</button>} /></div>}

          {shown.length > 0 && <ul className="hr-responses">
            {shown.map((response) => {
              const extra = secondaryAnswers(response, fields);
              return <li key={response.id}>
                <Link to={`/m/hr/billing/${response.id}`} className="hr-response" data-new={response.status === "new" || undefined}>
                  <span className="hr-response__reference">{response.reference}</span>
                  <span className="hr-response__main">
                    <span className="hr-response__title">{response.title || "No name given"}</span>
                    {extra.length > 0 && <span className="hr-response__meta">{extra.join(" · ")}</span>}
                  </span>
                  <span className="hr-response__side">
                    <BillingStatus status={response.status} />
                    <span className="hr-response__date">{formatDateTime(response.createdAt)}</span>
                  </span>
                </Link>
              </li>;
            })}
          </ul>}
          {shown.length > 0 && shown.length < responses.length && <p className="hr-responses__count">Showing {shown.length} of {responses.length}</p>}
        </section>
      </div>
    </div>
  </div>;
}
