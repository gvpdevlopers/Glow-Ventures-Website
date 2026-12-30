import { useCallback, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Loader2, PencilLine, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, Segmented, SidePanel, SkeletonRows } from "../../components/dash";
import DateField from "../../components/dash/DateField";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import tasksService from "./tasksService";
import { addMonths, errorText, formatDay, formatMonth, monthOf, officeToday, timeLabel, useTasks } from "./shared";
import { Avatar } from "./ui";

const WEEKDAYS = [["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 0]];
const KINDS = [{ value: "start", label: "Start of day (plan)" }, { value: "check", label: "Check-in (progress)" }, { value: "end", label: "End of day (wrap-up)" }];
const DAY_KIND = { leave: "Leave", half: "Half day", holiday: "Holiday" };

const describe = (schedule) => (!schedule?.active ? "No reports" : `${schedule.slots.length} report${schedule.slots.length === 1 ? "" : "s"}: ${schedule.slots.map((slot) => `${slot.label} ${timeLabel(slot.due)}`).join(", ")}`);
const workdays = (schedule) => (schedule?.active ? WEEKDAYS.filter(([, day]) => schedule.workdays.includes(day)).map(([name]) => name).join(" ") : "");

/** Team Tasks > Schedules & leave: who sends which reports when, the reminder rules, holidays and leave. */
export default function TaskSettings() {
  const { isManager, setSchedule, me } = useTasks();
  const load = useCallback(() => tasksService.getSchedules(), []);
  const data = useAsyncResource(load, { errorMessage: "Couldn't load the schedules." });
  const [editing, setEditing] = useState(null);
  const people = data.data?.people || [];

  return <div className="max-w-(--page-read)">
    <PageHeader title="Schedules & leave" description={isManager ? "Choose which reports each person sends and when. Reminders and the month-end numbers follow these." : "Report schedules, holidays and leave. People who can manage Tasks can change them."} />

    <section className="tk-panel">
      <div className="tk-panel__head"><h2 className="tk-panel__title">Report schedules</h2><p className="tk-muted">{people.filter((person) => person.schedule?.active).length} of {people.length} people send reports</p></div>
      {data.loading && !data.data ? <SkeletonRows rows={4} /> : !people.length ? <EmptyState title="Nobody has Tasks yet" description="Give people the module under Admin > Modules first." />
        : <ul className="tk-rows">{people.map((person) => <li key={person.id} className="tk-row">
          <div className="tk-row__main tk-row__main--person">
            <Avatar name={person.name} size="sm" />
            <div className="min-w-0">
              <p className="tk-row__title tk-row__title--plain">{person.name}</p>
              <p className="tk-muted">{describe(person.schedule)}{person.schedule?.active ? ` · ${workdays(person.schedule)}` : ""}</p>
            </div>
          </div>
          {isManager && <button type="button" className="tk-quick" onClick={() => setEditing(person)}><PencilLine size={14} aria-hidden="true" />{person.schedule?.active ? "Change" : "Set reports"}</button>}
        </li>)}</ul>}
    </section>

    {isManager && data.data && <ReportRules settings={data.data.settings} onSaved={(settings) => data.setData((current) => ({ ...current, settings }))} />}
    <LeaveCalendar people={people} />

    {editing && <ScheduleEditor person={editing} templates={data.data.templates} settings={data.data.settings} onClose={() => setEditing(null)}
      onSaved={(schedule) => {
        data.setData((current) => ({ ...current, people: current.people.map((person) => (person.id === editing.id ? { ...person, schedule } : person)) }));
        if (editing.id === me.id) setSchedule(schedule);
        setEditing(null);
      }} />}
  </div>;
}

function ScheduleEditor({ person, templates, settings, onClose, onSaved }) {
  const current = person.schedule;
  const [mode, setMode] = useState(!current?.active ? (current ? "off" : "two") : current.template || "custom");
  const [slots, setSlots] = useState(() => (current?.slots?.length ? current.slots.map((slot) => ({ ...slot })) : templates.two.map((slot) => ({ ...slot }))));
  const [days, setDays] = useState(() => current?.workdays || settings.defaultWorkdays);
  const [saving, setSaving] = useState(false);
  const shown = mode === "custom" ? slots : templates[mode] || [];

  const save = async () => {
    setSaving(true);
    try {
      const body = mode === "off" ? { active: false, template: "two", workdays: days } : mode === "custom" ? { slots, workdays: days } : { template: mode, workdays: days };
      const { schedule } = await tasksService.saveSchedule(person.id, body);
      toast.success(mode === "off" ? `${person.name} no longer sends reports` : `Reports set for ${person.name}`);
      onSaved(schedule);
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't save the schedule."));
    } finally {
      setSaving(false);
    }
  };
  const setSlot = (index, key, value) => setSlots((list) => list.map((slot, at) => (at === index ? { ...slot, [key]: value } : slot)));

  return <SidePanel open size="lg" onClose={onClose} busy={saving} title={`Reports for ${person.name}`} description="Times are deadlines. A report can be sent any time that day; after the deadline and the grace minutes it counts as late."
    footer={<>
      <button type="button" className="dashboard-action dashboard-action--secondary" onClick={onClose} disabled={saving}>Cancel</button>
      <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving}>{saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Save</button>
    </>}>
    <div className="tk-form">
      <Segmented label="Reports" value={mode} onChange={(value) => { setMode(value); if (value === "custom" && !slots.length) setSlots(templates.two.map((slot) => ({ ...slot }))); }}
        options={[{ value: "two", label: "2 reports" }, { value: "four", label: "4 reports" }, { value: "custom", label: "Custom" }, { value: "off", label: "None" }]} />
      {mode !== "off" && <>
        <ol className="tk-slotedit">
          {shown.map((slot, index) => <li key={mode === "custom" ? index : slot.key}>
            {mode === "custom" ? <>
              <input aria-label={`Report ${index + 1} name`} value={slot.label} maxLength={40} onChange={(event) => setSlot(index, "label", event.target.value)} />
              <input aria-label={`Report ${index + 1} deadline`} type="time" value={slot.due} onChange={(event) => setSlot(index, "due", event.target.value)} />
              <CustomSelect aria-label={`Report ${index + 1} questions`} compact value={slot.kind} options={KINDS} onChange={(value) => setSlot(index, "kind", value)} />
              <button type="button" className="tk-icon-button" aria-label={`Remove report ${index + 1}`} disabled={slots.length === 1} onClick={() => setSlots((list) => list.filter((_, at) => at !== index))}><Trash2 size={15} aria-hidden="true" /></button>
            </> : <>
              <span className="tk-slotedit__name">{slot.label}</span><span className="tk-muted">by {timeLabel(slot.due)}</span><span className="tk-muted">{KINDS.find((kind) => kind.value === slot.kind)?.label}</span>
            </>}
          </li>)}
        </ol>
        {mode === "custom" && slots.length < 6 && <button type="button" className="tk-add" onClick={() => setSlots((list) => [...list, { label: "", due: "17:00", kind: "check" }])}><Plus size={15} aria-hidden="true" />Add a report</button>}
        <fieldset className="tk-field">
          <legend>Working days</legend>
          <div className="tk-weekdays">{WEEKDAYS.map(([name, day]) => <label key={day} className="tk-weekday">
            <input type="checkbox" checked={days.includes(day)} onChange={(event) => setDays((list) => (event.target.checked ? [...list, day] : list.filter((entry) => entry !== day)))} />
            <span>{name}</span>
          </label>)}</div>
        </fieldset>
      </>}
    </div>
  </SidePanel>;
}

function ReportRules({ settings, onSaved }) {
  const [grace, setGrace] = useState(settings.graceMinutes);
  const [remind, setRemind] = useState(settings.remindBeforeMinutes);
  const [saving, setSaving] = useState(false);
  const dirty = grace !== settings.graceMinutes || remind !== settings.remindBeforeMinutes;
  const save = async () => {
    setSaving(true);
    try {
      const { settings: saved } = await tasksService.saveSettings({ graceMinutes: Number(grace), remindBeforeMinutes: Number(remind) });
      onSaved(saved);
      toast.success("Report rules saved");
    } catch (failure) { toast.error(errorText(failure, "Couldn't save.")); } finally { setSaving(false); }
  };
  return <section className="tk-panel">
    <h2 className="tk-panel__title">Report rules</h2>
    <div className="tk-form tk-form__row tk-form__row--end">
      <label className="tk-field"><span>Remind people before a deadline</span><span className="tk-suffix"><input type="number" min="0" max="120" value={remind} onChange={(event) => setRemind(Number(event.target.value))} />minutes</span></label>
      <label className="tk-field"><span>Grace after a deadline before it's late</span><span className="tk-suffix"><input type="number" min="0" max="120" value={grace} onChange={(event) => setGrace(Number(event.target.value))} />minutes</span></label>
      <div><button type="button" className="dashboard-action dashboard-action--primary" disabled={!dirty || saving} onClick={save}>{saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Save rules</button></div>
    </div>
    <p className="tk-hint">Reminders show in the bell for the person, and people who can edit Tasks see who missed a report.</p>
  </section>;
}

function LeaveCalendar({ people }) {
  const { isManager } = useTasks();
  const [month, setMonth] = useState(monthOf(officeToday()));
  const load = useCallback(() => tasksService.listDays(month), [month]);
  const list = useAsyncResource(load, { errorMessage: "Couldn't load leave and holidays." });
  const [adding, setAdding] = useState(false);
  const remove = async (day) => {
    try {
      await tasksService.removeDay(day._id);
      list.setData((current) => ({ ...current, days: current.days.filter((entry) => entry._id !== day._id) }));
      toast.success("Removed");
    } catch (failure) { toast.error(errorText(failure, "Couldn't remove it.")); }
  };
  const days = list.data?.days || [];
  return <section className="tk-panel">
    <div className="tk-panel__head">
      <h2 className="tk-panel__title">Leave and holidays</h2>
      <div className="tk-daynav" role="group" aria-label="Choose a month">
        <button type="button" className="tk-icon-button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={16} aria-hidden="true" /></button>
        <span>{formatMonth(month)}</span>
        <button type="button" className="tk-icon-button" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={16} aria-hidden="true" /></button>
      </div>
      {isManager && <button type="button" className="tk-quick" onClick={() => setAdding(true)}><CalendarPlus size={14} aria-hidden="true" />Add</button>}
    </div>
    {list.loading && !list.data ? <SkeletonRows rows={3} /> : !days.length ? <p className="tk-muted">No leave or holidays in {formatMonth(month)}.</p>
      : <ul className="tk-rows">{days.map((day) => <li key={day._id} className="tk-row">
        <div className="tk-row__main">
          <p className="tk-row__title tk-row__title--plain">{formatDay(day.date, { weekday: "short" })} · {day.kind === "holiday" ? (day.note || "Holiday") : day.name}</p>
          <p className="tk-muted">{DAY_KIND[day.kind]}{day.kind !== "holiday" && day.note ? ` · ${day.note}` : ""}</p>
        </div>
        {isManager && <button type="button" className="tk-icon-button" aria-label={`Remove ${DAY_KIND[day.kind]} on ${day.date}`} onClick={() => remove(day)}><Trash2 size={15} aria-hidden="true" /></button>}
      </li>)}</ul>}
    {adding && <AddDay people={people} onClose={() => setAdding(false)} onSaved={(day) => { setAdding(false); if (day.date.startsWith(month)) list.setData((current) => ({ ...current, days: [...current.days, day].sort((a, b) => a.date.localeCompare(b.date)) })); }} />}
  </section>;
}

function AddDay({ people, onClose, onSaved }) {
  const [kind, setKind] = useState("holiday");
  const [date, setDate] = useState(officeToday());
  const [userId, setUserId] = useState(people[0]?.id || "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { day } = await tasksService.addDay({ kind, date, userId: kind === "holiday" ? undefined : userId, note });
      toast.success(kind === "holiday" ? "Holiday added" : "Leave added");
      onSaved(day);
    } catch (failure) { toast.error(errorText(failure, "Couldn't add it.")); } finally { setSaving(false); }
  };
  return <SidePanel open onClose={onClose} busy={saving} title="Add leave or a holiday" description="Nobody owes reports on a holiday. On leave the person owes none; on a half day only the morning reports."
    footer={<>
      <button type="button" className="dashboard-action dashboard-action--secondary" onClick={onClose} disabled={saving}>Cancel</button>
      <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving || !date || (kind !== "holiday" && !userId)}>Add</button>
    </>}>
    <div className="tk-form">
      <Segmented label="Kind" value={kind} onChange={setKind} options={[{ value: "holiday", label: "Holiday" }, { value: "leave", label: "Leave" }, { value: "half", label: "Half day" }]} />
      <div className="tk-field"><span id="tk-day-date">Date</span><DateField aria-labelledby="tk-day-date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
      {kind !== "holiday" && <div className="tk-field"><span id="tk-day-person">Person</span>
        <CustomSelect aria-labelledby="tk-day-person" searchable value={userId} onChange={setUserId} options={people.map((person) => ({ value: person.id, label: person.name }))} />
      </div>}
      <label className="tk-field"><span>{kind === "holiday" ? "Name" : "Note"} <em>Optional</em></span><input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} placeholder={kind === "holiday" ? "Diwali" : "Sick leave"} /></label>
    </div>
  </SidePanel>;
}
