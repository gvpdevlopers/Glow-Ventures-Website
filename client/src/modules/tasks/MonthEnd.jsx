import { useCallback, useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight, Download, Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RefreshButton, SidePanel, SkeletonRows } from "../../components/dash";
import useAsyncResource from "../../hooks/useAsyncResource";
import ModuleState from "../../components/dash/ModuleState";
import tasksService from "./tasksService";
import { addMonths, errorText, formatDateTime, formatMonth, monthOf, officeToday, useTasks } from "./shared";
import { Avatar } from "./ui";

/** A rate as a thin bar with its number; empty when there is nothing to measure. */
function Rate({ value, label }) {
  if (value == null) return <span className="tk-muted">—</span>;
  const tone = value >= 90 ? "good" : value >= 70 ? "fair" : "low";
  return <span className="tk-rate" data-tone={tone}>
    <span className="tk-rate__bar" role="img" aria-label={`${label}: ${value}%`}><span style={{ transform: `scaleX(${value / 100})` }} /></span>
    <span className="tk-rate__value">{value}%</span>
  </span>;
}

const Stars = ({ rating }) => (rating ? <span className="tk-stars" role="img" aria-label={`${rating} out of 5`}>{[1, 2, 3, 4, 5].map((index) => <Star key={index} size={13} aria-hidden="true" data-on={index <= rating || undefined} />)}</span> : <span className="tk-muted">—</span>);

/** Team Tasks > Month end: each person's month in numbers, the boss's review and their own note. */
export default function MonthEnd() {
  const { isLead, me } = useTasks();
  const current = monthOf(officeToday());
  const [month, setMonth] = useState(current);
  const load = useCallback(() => tasksService.getMonth(month), [month]);
  const data = useAsyncResource(load, { errorMessage: "Couldn't load the month." });
  const [open, setOpen] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const rows = data.data?.people || [];
  const mine = rows.find((row) => row.userId === me.id);

  const download = async () => {
    setDownloading(true);
    try { await tasksService.downloadMonth(month); } catch { toast.error("Couldn't download the file. Try again."); } finally { setDownloading(false); }
  };
  const replace = (row) => data.setData((value) => ({ ...value, people: value.people.map((entry) => (entry.userId === row.userId ? row : entry)) }));

  return <div className="max-w-(--page-data)">
    <PageHeader title="Month end" description={isLead ? "Tasks finished on time, reports sent on time, leave and reviews for everyone." : "Your month: tasks, reports, leave, and your review."}
      actions={<>
        <RefreshButton onClick={() => data.reload(true)} busy={data.refreshing} />
        {isLead && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={download} disabled={downloading || !rows.length}>
          {downloading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}Download CSV
        </button>}
      </>}>
      <div className="tk-daynav" role="group" aria-label="Choose a month">
        <button type="button" className="tk-icon-button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
        <span>{formatMonth(month)}{month === current ? " (so far)" : ""}</span>
        <button type="button" className="tk-icon-button" aria-label="Next month" disabled={month >= current} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </PageHeader>

    {data.loading && !data.data ? <SkeletonRows rows={6} />
      : data.error && !data.data ? <ModuleState compact what="the month" detail={data.error} onRetry={() => data.reload()} />
        : !rows.length ? <EmptyState icon={BarChart3} title="Nothing to show for this month" description="Numbers appear once people have report schedules or tasks." />
          : isLead ? <div className="table-wrap tk-table-wrap">
            <table className="dash-table tk-month">
              <thead><tr>
                <th scope="col">Person</th><th scope="col">Tasks finished</th><th scope="col">On time</th><th scope="col">Overdue now</th>
                <th scope="col">Reports sent</th><th scope="col">On time</th><th scope="col">Missed</th><th scope="col">Leave</th><th scope="col">Review</th>
              </tr></thead>
              <tbody>{rows.map((row) => <tr key={row.userId}>
                <th scope="row"><button type="button" className="tk-person-link" onClick={() => setOpen(row)}><Avatar name={row.name} size="sm" />{row.name}</button></th>
                <td>{row.tasks.finished}{row.tasks.late ? <span className="tk-muted"> · {row.tasks.late} late</span> : null}</td>
                <td><Rate value={row.tasks.onTimeRate} label="Tasks on time" /></td>
                <td data-tone={row.tasks.overdueOpen ? "danger" : undefined}>{row.tasks.overdueOpen}</td>
                <td>{row.hasSchedule ? `${row.reports.sent} of ${row.reports.expected}` : <span className="tk-muted">No reports set</span>}</td>
                <td>{row.hasSchedule ? <Rate value={row.reports.rate} label="Reports on time" /> : null}</td>
                <td data-tone={row.reports.missed ? "danger" : undefined}>{row.hasSchedule ? row.reports.missed : ""}</td>
                <td>{row.leaveDays + row.halfDays / 2 || <span className="tk-muted">0</span>}</td>
                <td><Stars rating={row.review?.rating} /></td>
              </tr>)}</tbody>
            </table>
          </div>
            : mine && <PersonMonth row={mine} month={month} onChange={replace} inline />}

    {open && <SidePanel open size="lg" title={open.name} description={formatMonth(month)} onClose={() => setOpen(null)}>
      <PersonMonth row={open} month={month} onChange={(row) => { replace(row); setOpen(row); }} />
    </SidePanel>}
  </div>;
}

/** One person's month: the numbers, the review (written by HR or the boss) and their own note. */
function PersonMonth({ row, month, onChange, inline = false }) {
  const { me, isManager } = useTasks();
  const mine = row.userId === me.id;
  const canReview = isManager && !mine;
  const [review, setReview] = useState(() => ({ rating: row.review?.rating || 0, strengths: row.review?.strengths || "", improve: row.review?.improve || "", goals: row.review?.goals || "" }));
  const [note, setNote] = useState(row.review?.selfNote || "");
  const [saving, setSaving] = useState("");
  // On the page itself these sections sit under the page heading; in the side panel, under the person's name.
  const Title = inline ? "h2" : "h3";
  const Sub = inline ? "h3" : "h4";

  const saveReview = async () => {
    setSaving("review");
    try {
      const saved = await tasksService.saveReview(month, row.userId, { ...review, rating: review.rating || null });
      onChange({ ...row, review: saved.review });
      toast.success("Review saved");
    } catch (failure) { toast.error(errorText(failure, "Couldn't save the review.")); } finally { setSaving(""); }
  };
  const saveNote = async () => {
    setSaving("note");
    try {
      const saved = await tasksService.saveSelfNote(month, note);
      onChange({ ...row, review: saved.review });
      toast.success("Note saved");
    } catch (failure) { toast.error(errorText(failure, "Couldn't save your note.")); } finally { setSaving(""); }
  };

  const facts = [
    { label: "Tasks finished", value: row.tasks.finished, note: row.tasks.finished ? `${row.tasks.onTime} on time, ${row.tasks.late} late` : "" },
    { label: "Deadlines missed", value: row.tasks.missedDeadlines, note: `of ${row.tasks.dueInMonth} due this month` },
    { label: "Overdue now", value: row.tasks.overdueOpen },
    ...(row.hasSchedule ? [
      { label: "Reports sent", value: `${row.reports.sent}/${row.reports.expected}`, note: row.reports.late ? `${row.reports.late} late` : "" },
      { label: "Reports missed", value: row.reports.missed },
    ] : []),
    { label: "Leave", value: row.leaveDays + row.halfDays / 2, note: row.halfDays ? `${row.halfDays} half day${row.halfDays === 1 ? "" : "s"}` : "days" },
    ...(row.hours ? [{ label: "Hours reported", value: row.hours }] : []),
  ];

  return <div className={inline ? "tk-stack" : "tk-stack"}>
    <dl className="tk-monthfacts">{facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd>{fact.note && <dd className="tk-muted">{fact.note}</dd>}</div>)}</dl>
    <div className="tk-monthrates">
      <div><span>Tasks finished on time</span><Rate value={row.tasks.onTimeRate} label="Tasks on time" /></div>
      {row.hasSchedule && <div><span>Reports sent on time</span><Rate value={row.reports.rate} label="Reports on time" /></div>}
    </div>

    <section className="tk-panel">
      <Title className="tk-panel__title">Review</Title>
      {canReview ? <div className="tk-form">
        <div className="tk-field"><span id={`rating-${row.userId}`}>Rating</span>
          <div className="tk-rating" role="radiogroup" aria-labelledby={`rating-${row.userId}`}>
            {[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" role="radio" aria-checked={review.rating === value} aria-label={`${value} out of 5`}
              onClick={() => setReview((current) => ({ ...current, rating: current.rating === value ? 0 : value }))}>
              <Star size={18} aria-hidden="true" data-on={value <= review.rating || undefined} />
            </button>)}
          </div>
        </div>
        {[["strengths", "What went well"], ["improve", "What to improve"], ["goals", "Goals for next month"]].map(([key, label]) => <label key={key} className="tk-field">
          <span>{label}</span><textarea rows={3} maxLength={3000} value={review[key]} onChange={(event) => setReview((current) => ({ ...current, [key]: event.target.value }))} />
        </label>)}
        <div><button type="button" className="dashboard-action dashboard-action--primary" onClick={saveReview} disabled={saving === "review"}>{saving === "review" && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Save review</button>
          {row.review?.at && <span className="tk-muted tk-saved">Last saved by {row.review.by?.name}, {formatDateTime(row.review.at)}</span>}</div>
      </div>
        : row.review?.by ? <div className="tk-reviewread">
          <Stars rating={row.review.rating} />
          {[["strengths", "What went well"], ["improve", "What to improve"], ["goals", "Goals for next month"]].filter(([key]) => row.review[key]).map(([key, label]) => <div key={key}><Sub>{label}</Sub><p>{row.review[key]}</p></div>)}
          <p className="tk-muted">By {row.review.by.name}, {formatDateTime(row.review.at)}</p>
        </div> : <p className="tk-muted">{mine ? "Someone who can manage Tasks writes your review at the end of the month." : "No review yet."}</p>}
    </section>

    <section className="tk-panel">
      <Title className="tk-panel__title">{mine ? "Your note on the month" : `${row.name}'s own note`}</Title>
      {mine ? <div className="tk-form">
        <label className="tk-field"><span className="sr-only">Your note</span>
          <textarea rows={4} maxLength={3000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What you achieved, what got in the way, what you'd like help with." />
        </label>
        <div><button type="button" className="dashboard-action dashboard-action--secondary" onClick={saveNote} disabled={saving === "note"}>{saving === "note" && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Save note</button></div>
      </div> : row.review?.selfNote ? <p className="tk-prose">{row.review.selfNote}</p> : <p className="tk-muted">No note yet.</p>}
    </section>
  </div>;
}
