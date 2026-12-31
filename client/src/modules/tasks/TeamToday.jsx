import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RefreshButton, SidePanel, SkeletonRows, Stats } from "../../components/dash";
import useAsyncResource from "../../hooks/useAsyncResource";
import ModuleState from "../../components/dash/ModuleState";
import tasksService from "./tasksService";
import ReportCard from "./ReportCard";
import TaskRow from "./TaskRow";
import { SLOT_STATE, addDays, errorText, formatLongDay, formatTime, officeToday, timeLabel } from "./shared";
import { Avatar } from "./ui";

const people = (n) => (n === 1 ? "1 person" : `${n} people`);

/** Team Tasks > Team today: who has sent which report, what each person is working on, who needs a nudge. */
export default function TeamToday() {
  const today = officeToday();
  const [date, setDate] = useState(today);
  const load = useCallback(() => tasksService.getTeam(date), [date]);
  const team = useAsyncResource(load, { errorMessage: "Couldn't load the team." });
  const [open, setOpen] = useState(null);
  const [nudging, setNudging] = useState("");
  const data = team.data;
  const totals = data?.totals;

  // Everyone whose report is due or missed today, one reminder each (their earliest open report).
  const waitingAll = date === today ? (data?.people || []).flatMap((person) => {
    const slot = person.slots.find((entry) => entry.state === "missed" || entry.state === "due");
    return slot ? [{ person, slot }] : [];
  }) : [];
  const [remindingAll, setRemindingAll] = useState(false);
  const remindAll = async () => {
    setRemindingAll(true);
    const results = await Promise.allSettled(waitingAll.map(({ person, slot }) => tasksService.nudge(person.id, slot.key, date, "")));
    const failed = results.filter((result) => result.status === "rejected").length;
    setRemindingAll(false);
    if (failed) toast.error(`${failed} of ${results.length} reminders couldn't be sent. Try again.`);
    else toast.success(`Reminder sent to ${results.length} ${results.length === 1 ? "person" : "people"}`);
  };

  const nudge = async (person, slot) => {
    setNudging(`${person.id}:${slot.key}`);
    try {
      await tasksService.nudge(person.id, slot.key, date, "");
      toast.success(`Reminder sent to ${person.name}`);
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't send the reminder."));
    } finally {
      setNudging("");
    }
  };

  return <div className="max-w-(--page-data)">
    <PageHeader title="Team today" description={date === today ? "Reports and work across the team, updated as people send them." : formatLongDay(date)}
      actions={<>
        <RefreshButton onClick={() => team.reload(true)} busy={team.refreshing} />
        {waitingAll.length > 1 && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={remindAll} disabled={remindingAll}>
          <BellRing size={15} aria-hidden="true" />Remind all {waitingAll.length}
        </button>}
      </>}>
      <div className="tk-daynav" role="group" aria-label="Choose a day">
        <button type="button" className="tk-icon-button" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
        <span>{date === today ? "Today" : formatLongDay(date)}</span>
        <button type="button" className="tk-icon-button" aria-label="Next day" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
    </PageHeader>

    {/* Report figures count reports; the line under each says how many people that is. Task figures
        open the task list filtered to exactly those tasks. */}
    <Stats loading={team.loading && !data} items={[
      { label: "Reports sent", value: totals?.sent ?? 0, hint: [totals?.expected ? `Of ${totals.expected} expected` : "", totals?.late ? `${totals.late} late` : ""].filter(Boolean).join(", ") || undefined },
      { label: "Reports missed", value: totals?.missed ?? 0, hint: totals?.missed ? people(totals.missedPeople) : undefined, tone: totals?.missed ? "danger" : undefined },
      { label: "Reports due now", value: totals?.due ?? 0, hint: totals?.due ? people(totals.duePeople) : undefined },
      { label: "On leave", value: totals?.onLeave ?? 0, hint: totals?.onLeave ? people(totals.onLeave) : undefined },
      { label: "Tasks overdue", value: totals?.overdue ?? 0, hint: totals?.dueToday ? `${totals.dueToday} due today` : undefined, tone: totals?.overdue ? "danger" : undefined,
        to: totals?.overdue ? "/m/tasks/board?scope=team&show=overdue&view=list" : undefined },
      { label: "Tasks blocked", value: totals?.blocked ?? 0, to: totals?.blocked ? "/m/tasks/board?scope=team&show=blocked&view=list" : undefined },
    ]} />

    {team.loading && !data ? <SkeletonRows rows={6} />
      : team.error && !data ? <ModuleState compact what="the team" detail={team.error} onRetry={() => team.reload()} />
        : !data.people.length ? <EmptyState icon={Users} title="Nobody to show yet" description="People appear here once HR sets their reports under Schedules & leave, or once they have tasks."
          action={<Link className="dashboard-action dashboard-action--secondary" to="/m/tasks/settings">Set report schedules</Link>} />
          : <ul className="tk-team">
            {data.people.map((person) => {
              const waiting = person.slots.filter((slot) => slot.state === "missed" || slot.state === "due");
              return <li key={person.id} className="tk-person" data-alert={person.slots.some((slot) => slot.state === "missed") || undefined}>
                <button type="button" className="tk-person__who" onClick={() => setOpen(person)}>
                  <Avatar name={person.name} />
                  <span className="min-w-0">
                    <span className="tk-person__name">{person.name}<span className="sr-only">, open their day</span></span>
                    <span className="tk-muted">{person.off ? `${person.off.label}${person.off.note ? ` · ${person.off.note}` : ""}` : `${person.open} open${person.overdue ? ` · ${person.overdue} overdue` : ""}`}</span>
                  </span>
                </button>
                <ol className="tk-person__slots" aria-label="Reports">
                  {person.slots.length ? person.slots.map((slot) => {
                    const meta = SLOT_STATE[slot.state];
                    return <li key={slot.key} className="tk-chip" data-tone={meta.tone} title={`${slot.label}: ${meta.label}${slot.report ? ` at ${formatTime(slot.report.submittedAt)}` : `, due ${timeLabel(slot.due)}`}`}>
                      <span className="tk-chip__dot" aria-hidden="true" />{slot.label}<span className="sr-only">: {meta.label}</span>
                    </li>;
                  }) : <li className="tk-muted">{person.hasSchedule ? "No reports today" : "No reports set"}</li>}
                </ol>
                <div className="tk-person__work">
                  {person.blocked.length > 0 && <Link to={`/m/tasks/t/${person.blocked[0].id}`} className="tk-person__blocked">Blocked: {person.blocked[0].title}</Link>}
                  {person.working.length ? <Link to={`/m/tasks/t/${person.working[0].id}`} className="tk-person__task"><span className="tk-label">{person.working[0].label}</span>{person.working[0].title}</Link>
                    : !person.blocked.length && <span className="tk-muted">Nothing in progress</span>}
                  {person.working.length > 1 && <span className="tk-muted"> +{person.working.length - 1} more</span>}
                </div>
                <div className="tk-person__act">
                  {date === today && waiting.slice(0, 1).map((slot) => <button key={slot.key} type="button" className="tk-quick" disabled={nudging === `${person.id}:${slot.key}`} onClick={() => nudge(person, slot)}>
                    <BellRing size={14} aria-hidden="true" />Remind
                  </button>)}
                </div>
              </li>;
            })}
          </ul>}

    {open && <PersonDay person={open} date={date} onClose={() => setOpen(null)} />}
  </div>;
}

/** A side panel with one person's reports for the day and their open tasks. */
function PersonDay({ person, date, onClose }) {
  const load = useCallback(() => tasksService.getDay({ date, user: person.id }), [date, person.id]);
  const day = useAsyncResource(load, { errorMessage: "Couldn't load their day." });
  const data = day.data;
  const reports = (data?.slots || []).filter((slot) => slot.report);
  const today = officeToday();
  return <SidePanel open size="lg" onClose={onClose} title={person.name} description={formatLongDay(date)}>
    {day.loading && !data ? <SkeletonRows rows={4} /> : !data ? <p className="tk-muted">{day.error}</p> : <div className="tk-stack">
      <section className="tk-stack">
        <h3 className="tk-panel__title">Reports</h3>
        {reports.length ? reports.map((slot) => <ReportCard key={slot.key} report={slot.report}
          onChange={(saved) => day.setData((current) => ({ ...current, slots: current.slots.map((entry) => (entry.key === slot.key ? { ...entry, report: saved } : entry)) }))} />)
          : <p className="tk-muted">No reports sent{data.slots.length ? " yet" : ""}.</p>}
      </section>
      <section>
        <h3 className="tk-panel__title tk-panel__title--gap">Open tasks</h3>
        {data.tasks.length ? <ul className="tk-rows">{data.tasks.map((task) => <TaskRow key={task._id} task={task} today={today}
          onChange={(saved) => day.setData((current) => ({ ...current, tasks: current.tasks.map((entry) => (entry._id === saved._id ? saved : entry)) }))} />)}</ul>
          : <p className="tk-muted">No open tasks.</p>}
      </section>
    </div>}
  </SidePanel>;
}
