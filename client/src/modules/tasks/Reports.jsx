import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { FileText } from "lucide-react";
import { EmptyState, PageHeader, RefreshButton, Segmented, SkeletonRows } from "../../components/dash";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import ModuleState from "../../components/dash/ModuleState";
import tasksService from "./tasksService";
import ReportCard from "./ReportCard";
import { addDays, formatLongDay, officeToday, useTasks } from "./shared";

const RANGES = [{ value: "today", label: "Today" }, { value: "yesterday", label: "Yesterday" }, { value: "week", label: "Last 7 days" }, { value: "month", label: "Last 30 days" }];

/** Team Tasks > Reports: sent reports by day. Leads see everyone's and can reply. */
export default function Reports() {
  const { isLead, people, me } = useTasks();
  const [params, setParams] = useSearchParams();
  const today = officeToday();
  const linked = params.get("date");
  const range = RANGES.some((entry) => entry.value === params.get("range")) ? params.get("range") : linked ? "day" : "today";
  const person = isLead ? params.get("person") || "all" : me.id;
  // Leads can narrow to reports nobody has marked seen yet (other people's only).
  const unseen = isLead && params.get("seen") === "no";
  const setParam = (key, value) => setParams((current) => { const next = new URLSearchParams(current); next.delete("date"); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });

  const [from, to] = range === "day" ? [linked, linked] : range === "yesterday" ? [addDays(today, -1), addDays(today, -1)]
    : range === "week" ? [addDays(today, -6), today] : range === "month" ? [addDays(today, -29), today] : [today, today];
  const load = useCallback(() => tasksService.listReports({ from, to, user: person }), [from, to, person]);
  const list = useAsyncResource(load, { errorMessage: "Couldn't load the reports." });
  const byDay = useMemo(() => {
    const groups = new Map();
    for (const report of (list.data?.reports || []).filter((entry) => !unseen || (!entry.reviewedBy && entry.userId !== me.id))) groups.set(report.date, [...(groups.get(report.date) || []), report]);
    return [...groups].map(([date, reports]) => ({ date, reports: reports.sort((a, b) => a.name.localeCompare(b.name) || a.due.localeCompare(b.due)) }));
  }, [list.data, unseen, me.id]);
  const update = (saved) => list.setData((current) => ({ ...current, reports: current.reports.map((report) => (report._id === saved._id ? saved : report)) }));

  return <div className="max-w-(--page-read)">
    <PageHeader title="Reports" description={isLead ? "What the team sent, newest first. Reply to give feedback; it reaches them in the bell." : "Your sent reports and any feedback on them."}
      actions={<RefreshButton onClick={() => list.reload(true)} busy={list.refreshing} />} />
    <div className="tk-toolbar">
      <Segmented label="Dates" value={range} options={RANGES} onChange={(value) => setParam("range", value === "today" ? "" : value)} />
      {isLead && <Segmented label="Seen" value={unseen ? "no" : "all"} options={[{ value: "all", label: "All" }, { value: "no", label: "Not seen" }]} onChange={(value) => setParam("seen", value === "no" ? "no" : "")} />}
      {isLead && <div className="tk-toolbar__select">
        <CustomSelect aria-label="Person" compact searchable value={person} onChange={(value) => setParam("person", value === "all" ? "" : value)}
          options={[{ value: "all", label: "Everyone" }, ...people.map((entry) => ({ value: entry.id, label: entry.id === me.id ? `${entry.name} (me)` : entry.name }))]} />
      </div>}
    </div>
    {list.loading && !list.data ? <SkeletonRows rows={4} />
      : list.error && !list.data ? <ModuleState compact what="the reports" detail={list.error} onRetry={() => list.reload()} />
        : !byDay.length ? <EmptyState icon={FileText} title={unseen ? "Every report here has been seen" : "No reports for these dates"} description={isLead ? "Reports appear here as people send them." : "Send your reports from My day."} />
          : byDay.map((group) => <section key={group.date} className="tk-reportday">
            <h2 className="tk-group__title">{group.date === today ? "Today" : formatLongDay(group.date)}<span>{group.reports.length}</span></h2>
            <div className="tk-stack">{group.reports.map((report) => <ReportCard key={report._id} report={report} showName={person === "all"} onChange={update} />)}</div>
          </section>)}
  </div>;
}
