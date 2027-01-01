import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BellRing, CalendarOff, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, ListChecks, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RefreshButton, SidePanel, SkeletonRows } from "../../components/dash";
import DateField from "../../components/dash/DateField";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import tasksService from "./tasksService";
import TaskEditor from "./TaskEditor";
import ReportComposer from "./ReportComposer";
import TaskRow from "./TaskRow";
import { SLOT_STATE, addDays, errorText, formatLongDay, formatTime, officeToday, timeLabel, untilLabel, useTasks } from "./shared";

const EDITABLE_DAYS = 3;

/** Team Tasks > My day: today's reports and my open tasks, in the order to deal with them. */
export default function MyDay() {
  const { today: bootToday, schedule, isManager } = useTasks();
  // Only managers can open Schedules & leave, so only they are pointed there.
  const noReports = isManager ? "No daily reports are set for you. Set them under Schedules & leave." : "No daily reports are set for you. HR or your lead sets them up.";
  const today = officeToday() || bootToday;
  const [date, setDate] = useState(today);
  const load = useCallback(() => tasksService.getDay({ date }), [date]);
  const day = useAsyncResource(load, { errorMessage: "Couldn't load your day." });
  const [composing, setComposing] = useState(null);
  // Home's "Write report" links here with ?write=<slot>: that report opens ready to fill in.
  const [params, setParams] = useSearchParams();
  const writeKey = params.get("write");
  const [editing, setEditing] = useState(false);
  const [leave, setLeave] = useState(false);
  const [plan, setPlan] = useState("");
  const [clock, setClock] = useState(() => Date.now());

  // Deadlines count down while the page is open.
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Yesterday's "plan for tomorrow" starts today's first report.
  useEffect(() => {
    if (date !== today || !schedule?.slots?.length) return undefined;
    let cancelled = false;
    tasksService.listReports({ from: addDays(today, -4), to: addDays(today, -1) })
      .then(({ reports }) => { if (!cancelled) setPlan(reports.find((report) => report.kind === "end" && report.answers?.tomorrow)?.answers.tomorrow || ""); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [date, today, schedule]);

  const data = day.data;
  // Finished tasks stay in the data (hidden here), so Undo puts a task back where it was.
  const tasks = useMemo(() => (data?.tasks || []).filter((task) => task.status !== "done" && task.status !== "cancelled"), [data]);
  const groups = useMemo(() => {
    const overdue = tasks.filter((task) => task.overdue);
    const dueToday = tasks.filter((task) => !task.overdue && task.dueDate === today);
    const working = tasks.filter((task) => !task.overdue && task.dueDate !== today && ["in_progress", "blocked", "review"].includes(task.status));
    const rest = tasks.filter((task) => !overdue.includes(task) && !dueToday.includes(task) && !working.includes(task));
    return [
      { key: "overdue", title: "Overdue", tasks: overdue, tone: "danger" },
      { key: "today", title: "Due today", tasks: dueToday, tone: "warning" },
      { key: "working", title: "Under way", tasks: working },
      { key: "next", title: "Coming up", tasks: rest },
    ].filter((group) => group.tasks.length);
  }, [tasks, today]);

  // Finished that day: what the server knows, plus tasks marked done on this page (Undo can still bring them back).
  const finished = useMemo(() => {
    const seen = new Map();
    for (const task of [...(data?.tasks || []), ...(data?.finished || [])]) if (task.status === "done" && !seen.has(task._id)) seen.set(task._id, task);
    return [...seen.values()];
  }, [data]);

  const sentCount = data?.slots.filter((slot) => slot.state === "done" || slot.state === "late").length || 0;
  const owed = data?.slots.filter((slot) => slot.state !== "off").length || 0;
  const firstSlot = data?.slots.find((slot) => slot.state !== "off" && !slot.report);
  const linked = writeKey && date === today ? data?.slots.find((slot) => slot.key === writeKey && slot.state !== "off") || null : null;
  const writing = composing || linked;
  const closeComposer = () => {
    setComposing(null);
    if (writeKey) setParams((current) => { const next = new URLSearchParams(current); next.delete("write"); return next; }, { replace: true });
  };

  // A task reopened from the finished list moves back into the open list.
  const replaceTask = (saved) => day.setData((current) => {
    const inTasks = current.tasks.some((task) => task._id === saved._id);
    return { ...current,
      tasks: inTasks ? current.tasks.map((task) => (task._id === saved._id ? saved : task)) : [saved, ...current.tasks],
      finished: (current.finished || []).filter((task) => task._id !== saved._id || saved.status === "done").map((task) => (task._id === saved._id ? saved : task)) };
  });

  return <div className="max-w-(--page-read)">
    <PageHeader title="My day"
      actions={<>
        <RefreshButton onClick={() => day.reload(true)} busy={day.refreshing} />
        <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setLeave(true)}><CalendarOff size={15} aria-hidden="true" />Mark leave</button>
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setEditing(true)}><Plus size={15} aria-hidden="true" />New task</button>
      </>}>
      <div className="tk-daynav" role="group" aria-label="Choose a day">
        <button type="button" className="tk-icon-button" aria-label="Previous day" disabled={date <= addDays(today, -EDITABLE_DAYS)} onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
        <span>{date === today ? `Today, ${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`))}` : formatLongDay(date)}</span>
        <button type="button" className="tk-icon-button" aria-label="Next day" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </PageHeader>

    {data?.nudges?.length > 0 && date === today && <div className="tk-banner" role="status">
      <BellRing size={16} aria-hidden="true" />
      <p><strong>{data.nudges[0].by}</strong> asked for your report{data.nudges[0].text ? `: “${data.nudges[0].text}”` : "."} <span className="tk-muted">{formatTime(data.nudges[0].at)}</span></p>
    </div>}

    {/* With no report to write today, the note steps below the tasks so the work comes first. */}
    <div className="tk-day">
    <section className={`tk-panel${data && !data.slots.length ? " tk-day__later" : ""}`} aria-labelledby="tk-reports-title">
      <div className="tk-panel__head">
        <h2 id="tk-reports-title">Reports</h2>
        {owed > 0 && <p className="tk-muted">{sentCount} of {owed} sent</p>}
      </div>
      {/* The schedule comes with the module, so the loading shape matches what will show. */}
      {day.loading && !data ? (!schedule?.active ? <p className="tk-quiet"><ClipboardList size={16} aria-hidden="true" />{noReports}</p>
        : <div className="tk-slots">{Array.from({ length: Math.max(1, schedule.slots?.length || 2) }, (_, index) => <span key={index} className="hub-skeleton tk-slot-skeleton" />)}</div>)
        : day.error && !data ? <p className="tk-muted">{day.error}</p>
          : data.off ? <p className="tk-quiet"><CalendarOff size={16} aria-hidden="true" />{data.off.label}{data.off.note ? ` · ${data.off.note}` : ""}. {data.slots.length ? "Only the reports below are expected." : "No reports are expected."}</p>
            : !data.schedule?.active ? <p className="tk-quiet"><ClipboardList size={16} aria-hidden="true" />{noReports}</p>
              : !data.slots.length ? <p className="tk-quiet">No reports today: it isn't one of your working days.</p> : null}
      {data && data.slots.length > 0 && <ol className="tk-slots" style={{ "--slots": data.slots.length }}>
        {data.slots.map((slot) => {
          const meta = SLOT_STATE[slot.state];
          const canWrite = slot.state !== "off" && date >= addDays(today, -EDITABLE_DAYS);
          return <li key={slot.key} className="tk-slot" data-state={slot.state}>
            <div className="tk-slot__top">
              <span className="tk-slot__name">{slot.label}</span>
              <span className="tk-pill" data-tone={meta.tone}>{meta.label}</span>
            </div>
            <p className="tk-slot__time">
              {slot.report ? `Sent ${formatTime(slot.report.submittedAt)}` : `Due ${timeLabel(slot.due)}`}
              {!slot.report && (slot.state === "due" || slot.state === "upcoming") && date === today && <span className="tk-muted"> · {untilLabel(slot.dueAt, clock)}</span>}
            </p>
            {slot.report && <p className="tk-slot__preview">{slot.report.answers.summary}</p>}
            {slot.report?.comments?.length > 0 && <p className="tk-slot__reply">{slot.report.comments.at(-1).by.name}: {slot.report.comments.at(-1).text}</p>}
            {canWrite && <button type="button" className={`dashboard-action ${slot.report ? "dashboard-action--secondary" : slot === firstSlot ? "dashboard-action--primary" : "dashboard-action--secondary"} tk-slot__action`} onClick={() => setComposing(slot)}>
              {slot.report ? "Edit report" : "Write report"}
            </button>}
          </li>;
        })}
      </ol>}
    </section>

    <section className="tk-panel" aria-labelledby="tk-mine-title">
      <div className="tk-panel__head">
        <h2 id="tk-mine-title">My tasks</h2>
        <Link to="/m/tasks/board" className="tk-link">All tasks</Link>
      </div>
      {day.loading && !data ? <SkeletonRows rows={4} />
        : !tasks.length ? <EmptyState icon={ListChecks} title={finished.length ? "All done for now" : "Nothing on your list"} description={finished.length ? "Everything open is finished. New tasks show up here." : "Tasks given to you, and the ones you add, show up here."}
          action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setEditing(true)}><Plus size={15} aria-hidden="true" />Add a task</button>} />
          : groups.map((group) => <div key={group.key} className="tk-group">
            <h3 className="tk-group__title" data-tone={group.tone}>{group.title}<span>{group.tasks.length}</span></h3>
            <ul className="tk-rows">{group.tasks.map((task) => <TaskRow key={task._id} task={task} today={today} onChange={replaceTask} />)}</ul>
          </div>)}
      {finished.length > 0 && <details className="tk-finished">
        <summary><span>{date === today ? "Finished today" : "Finished that day"}</span><span className="tk-finished__count">{finished.length}</span><ChevronDown size={16} aria-hidden="true" className="tk-finished__chevron" /></summary>
        <ul className="tk-rows">{finished.map((task) => <TaskRow key={task._id} task={task} today={today} onChange={replaceTask} />)}</ul>
      </details>}
    </section>
    </div>

    {writing && <ReportComposer open date={date} slot={writing} tasks={tasks} suggestion={writing.kind === "start" && writing === data?.slots[0] ? plan : ""}
      onClose={closeComposer} onSent={() => { closeComposer(); day.reload(true); }} />}
    {editing && <TaskEditor open onClose={() => setEditing(false)} onSaved={(task) => { setEditing(false); day.setData((current) => ({ ...current, tasks: [task, ...current.tasks] })); }} />}
    {leave && <LeavePanel onClose={() => setLeave(false)} onSaved={() => { setLeave(false); day.reload(true); }} today={today} />}
  </div>;
}

/** Mark my own leave or half day. Leads and HR can mark anyone's under Schedules & leave. */
function LeavePanel({ onClose, onSaved, today }) {
  const [date, setDate] = useState(today);
  const [kind, setKind] = useState("leave");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await tasksService.addDay({ date, kind, note });
      toast.success(kind === "half" ? "Half day marked" : "Leave marked");
      onSaved();
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't mark the day. Try again."));
    } finally {
      setSaving(false);
    }
  };
  return <SidePanel open onClose={onClose} busy={saving} title="Mark leave" description="Reports aren't expected on leave. On a half day only the morning reports are."
    footer={<>
      <button type="button" className="dashboard-action dashboard-action--secondary" onClick={onClose} disabled={saving}>Cancel</button>
      <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving || !date}>Mark {kind === "half" ? "half day" : "leave"}</button>
    </>}>
    <div className="tk-form">
      <div className="tk-field"><span id="tk-leave-date">Date</span><DateField aria-labelledby="tk-leave-date" value={date} min={addDays(today, -EDITABLE_DAYS)} onChange={(event) => setDate(event.target.value)} /></div>
      <div className="tk-field"><span id="tk-leave-kind">Kind</span>
        <CustomSelect aria-labelledby="tk-leave-kind" value={kind} onChange={setKind} options={[{ value: "leave", label: "Full day leave" }, { value: "half", label: "Half day" }]} />
      </div>
      <label className="tk-field"><span>Note <em>Optional</em></span><input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder="Doctor's appointment" /></label>
    </div>
  </SidePanel>;
}
