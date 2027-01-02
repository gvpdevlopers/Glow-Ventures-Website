import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, Columns3, List, ListChecks, MessageSquare, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, RecordLink, RefreshButton, Segmented, SkeletonRows } from "../../components/dash";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import tasksService from "./tasksService";
import TaskEditor from "./TaskEditor";
import QuickAdd from "./QuickAdd";
import TaskBulkBar from "./TaskBulkBar";
import TaskRow, { People, TaskMoveMenu } from "./TaskRow";
import { BOARD_COLUMNS, PRIORITY, STATUS, addDays, moveTask, officeToday, useTasks } from "./shared";
import { DueLabel, PriorityMark } from "./ui";
import useEdgeFade from "../../hooks/useEdgeFade";
import ModuleState from "../../components/dash/ModuleState";
import { ListSearch } from "../../components/dash/list";

const byUrgency = (a, b) => (b.overdue - a.overdue) || (PRIORITY[a.priority].rank - PRIORITY[b.priority].rank)
  || String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")) || b.number - a.number;

/** Team Tasks > Tasks: a board by status, or a list grouped by status, person or due date. */
const VIEW_KEY = "glow.tasks.view";
// The board's Done column keeps the last two weeks; older finished work stays in the list view.
const DONE_DAYS = 14;
const SHOWS = [
  { value: "overdue", label: "Overdue", empty: "Nothing is overdue." },
  { value: "today", label: "Due today", empty: "Nothing is due today." },
  { value: "upcoming", label: "Upcoming", empty: "Nothing is due later." },
  { value: "blocked", label: "Blocked", empty: "Nothing is blocked." },
  { value: "done", label: "Done", empty: "Nothing is done yet." },
];
const SHOW_TEST = {
  overdue: (task) => task.status !== "done" && task.overdue,
  today: (task, today) => task.status !== "done" && !task.overdue && task.dueDate === today,
  upcoming: (task, today) => task.status !== "done" && Boolean(task.dueDate) && task.dueDate > today,
  blocked: (task) => task.status === "blocked",
  done: (task) => task.status === "done",
};

export default function TaskBoard() {
  const { isLead, people, me } = useTasks();
  const [params, setParams] = useSearchParams();
  const scope = ["mine", "created", "team"].includes(params.get("scope")) && (params.get("scope") !== "team" || isLead) ? params.get("scope") : (isLead ? "team" : "mine");
  // The view is remembered on this device; phones start on the list, where nothing sits off-screen.
  const [savedView, setSavedView] = useState(() => {
    try { const saved = localStorage.getItem(VIEW_KEY); if (saved === "list" || saved === "board") return saved; } catch { /* storage off */ }
    return window.matchMedia?.("(max-width: 639px)").matches ? "list" : "board";
  });
  const view = ["list", "board"].includes(params.get("view")) ? params.get("view") : savedView;
  const chooseView = (value) => {
    setSavedView(value);
    try { localStorage.setItem(VIEW_KEY, value); } catch { /* storage off */ }
    setParam("view", "");
  };
  const person = isLead ? params.get("person") || "" : "";
  // ?show= narrows the list to one kind of work, so a count elsewhere (Home, Team today) can open
  // exactly the tasks it counts.
  const show = SHOWS.some((option) => option.value === params.get("show")) ? params.get("show") : "";
  const setParam = (key, value) => setParams((current) => { const next = new URLSearchParams(current); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const [query, setQuery] = useState("");
  const [groupBy, setGroupBy] = useState("status");
  const [editing, setEditing] = useState(null);
  // What Quick add had typed when "More" opened the full form.
  const [newDefaults, setNewDefaults] = useState({});
  // Tasks ticked in the list, by id, for the bar that changes several at once.
  const [picked, setPicked] = useState(() => new Set());
  const togglePick = (task) => setPicked((current) => { const next = new Set(current); if (next.has(task._id)) next.delete(task._id); else next.add(task._id); return next; });
  const boardFade = useEdgeFade();
  const [dragging, setDragging] = useState(null);
  // ?new=1 (Ctrl K "Add a task") opens the new-task form; closing it takes the flag off the address.
  const wantsNew = params.get("new") === "1";
  const editorTask = editing || (wantsNew ? "new" : null);
  const closeEditor = () => { setEditing(null); setNewDefaults({}); if (wantsNew) setParam("new", ""); };
  const search = useDeferredValue(query.trim().toLowerCase());
  const today = officeToday();

  const load = useCallback(() => tasksService.listTasks({ scope, status: "all", person: person || undefined }), [scope, person]);
  const list = useAsyncResource(load, { errorMessage: "Couldn't load the tasks." });
  const tasks = useMemo(() => (list.data?.tasks || []).filter((task) => task.status !== "cancelled")
    .filter((task) => !show || SHOW_TEST[show](task, today))
    .filter((task) => !search || `${task.label} ${task.title} ${(task.labels || []).join(" ")} ${task.assignees.map((entry) => entry.name).join(" ")}`.toLowerCase().includes(search))
    .sort(byUrgency), [list.data, search, show, today]);

  const replace = (saved) => list.setData((current) => ({ ...current, tasks: current.tasks.some((task) => task._id === saved._id) ? current.tasks.map((task) => (task._id === saved._id ? saved : task)) : [saved, ...current.tasks] }));
  // A repeating task that is done gets its next copy on the server; reload once the server has it,
  // not for the instant (unsaved) change.
  const afterChange = (saved, { pending = false } = {}) => { replace(saved); if (!pending && saved.repeat && saved.status === "done") list.reload(true); };

  const drop = (status) => {
    const task = dragging;
    setDragging(null);
    if (!task || task.status === status) return;
    if (!task.rights) { toast.error("You can only move tasks you're doing or gave."); return; }
    if (status === "blocked") { setEditing({ ...task, status: "blocked" }); return; }
    moveTask(task, status, afterChange);
  };

  const scopes = [{ value: "mine", label: "Mine" }, { value: "created", label: "I gave" }, ...(isLead ? [{ value: "team", label: "Team" }] : [])];
  const groups = useMemo(() => {
    if (groupBy === "person") {
      const names = new Map();
      for (const task of tasks) for (const entry of task.assignees) names.set(entry.id, entry.name);
      return [...names].sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => ({ key: id, title: name, tasks: tasks.filter((task) => task.assignees.some((entry) => entry.id === id) && task.status !== "done") })).filter((group) => group.tasks.length);
    }
    if (groupBy === "due") {
      const open = tasks.filter((task) => task.status !== "done");
      return [
        { key: "overdue", title: "Overdue", tone: "danger", tasks: open.filter((task) => task.overdue) },
        { key: "today", title: "Due today", tone: "warning", tasks: open.filter((task) => !task.overdue && task.dueDate === today) },
        { key: "later", title: "Later", tasks: open.filter((task) => !task.overdue && task.dueDate && task.dueDate > today) },
        { key: "none", title: "No due date", tasks: open.filter((task) => !task.dueDate) },
      ].filter((group) => group.tasks.length);
    }
    return BOARD_COLUMNS.map((status) => ({ key: status, title: STATUS[status].label, tasks: tasks.filter((task) => task.status === status) })).filter((group) => group.tasks.length);
  }, [tasks, groupBy, today]);

  // Counts for the quick filters, from everything loaded (before search and the filter itself).
  const counts = useMemo(() => {
    const all = (list.data?.tasks || []).filter((task) => task.status !== "cancelled");
    return Object.fromEntries([["", all.filter((task) => task.status !== "done").length], ...SHOWS.map((option) => [option.value, all.filter((task) => SHOW_TEST[option.value](task, today)).length])]);
  }, [list.data, today]);
  const quickAdd = (variant) => <QuickAdd me={me} variant={variant} onAdded={afterChange} onMore={(parsed) => { setNewDefaults({ title: parsed.title, dueDate: parsed.dueDate }); setEditing("new"); }} />;
  const onBlocked = (chosen) => setEditing({ ...chosen, status: "blocked" });
  const showPeople = scope !== "mine";

  return <div className="tk-page">
    <h1 className="sr-only">Tasks</h1>
    <div className="tk-bar">
      <Segmented label="Whose tasks" value={scope} options={scopes} onChange={(value) => setParam("scope", value === (isLead ? "team" : "mine") ? "" : value)} />
      <div className="tk-bar__end">
        <ListSearch className="tk-search" value={query} onChange={setQuery} placeholder="Search tasks" label="Search tasks, people and labels" />
        {isLead && scope === "team" && <div className="tk-toolbar__select tk-bar__person">
          <CustomSelect aria-label="Person" value={person} onChange={(value) => setParam("person", value)} searchable compact
            options={[{ value: "", label: "Everyone" }, ...people.map((entry) => ({ value: entry.id, label: entry.id === me.id ? `${entry.name} (me)` : entry.name }))]} />
        </div>}
        <div className="tk-viewswitch" role="group" aria-label="View">
          {[["board", "Board", Columns3], ["list", "List", List]].map(([value, label, Icon]) => <button key={value} type="button" aria-pressed={view === value} onClick={() => chooseView(value)} title={label}>
            <Icon size={15} aria-hidden="true" /><span>{label}</span></button>)}
        </div>
        <RefreshButton onClick={() => list.reload(true)} busy={list.refreshing} />
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setEditing("new")}><Plus size={15} aria-hidden="true" /><span className="tk-bar__new">New task</span></button>
      </div>
    </div>

    <div className="tk-filters" role="group" aria-label="Show">
      {[{ value: "", label: "Open" }, ...SHOWS].map((option) => <button key={option.value || "all"} type="button" className="tk-chip" data-tone={option.value === "overdue" && counts.overdue ? "danger" : undefined}
        aria-pressed={show === option.value} onClick={() => setParam("show", option.value)}>
        {option.label}<span className="tk-chip__count">{list.data ? counts[option.value] : "–"}</span>
      </button>)}
      {view === "list" && <span className="tk-filters__group"><Segmented label="Group by" value={groupBy} options={[{ value: "status", label: "Status" }, { value: "person", label: "Person" }, { value: "due", label: "Due" }]} onChange={setGroupBy} /></span>}
    </div>

    {list.loading && !list.data ? <SkeletonRows rows={6} />
      : list.error && !list.data ? <ModuleState compact what="the tasks" detail={list.error} onRetry={() => list.reload()} />
        : !tasks.length ? <>{!search && !show && quickAdd("inline")}<EmptyState icon={ListChecks} title={search || show ? "No tasks match" : "No tasks yet"}
          description={search ? "Try another word." : show ? SHOWS.find((option) => option.value === show).empty : "Type one above and press Enter, or use New task."} /></>
          : view === "board" ? <div ref={boardFade} className="tk-board" aria-label="Task board">
            {BOARD_COLUMNS.map((status) => {
              const all = tasks.filter((task) => task.status === status);
              const doneSince = new Date(`${addDays(today, -DONE_DAYS)}T00:00:00+05:30`).getTime();
              const column = status === "done" ? all.filter((task) => !task.completedAt || new Date(task.completedAt).getTime() >= doneSince) : all;
              const older = all.length - column.length;
              return <section key={status} className="tk-column" data-status={status} data-drop={dragging && dragging.status !== status ? "ready" : undefined}
                aria-label={`${STATUS[status].label}, ${column.length}`}
                onDragOver={(event) => { if (dragging) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); drop(status); }}>
                <h2 className="tk-column__title"><span className="tk-dot" data-status={status} aria-hidden="true" />{STATUS[status].label}<span className="tk-column__count">{column.length}</span></h2>
                {status === "todo" && quickAdd("column")}
                <ul className="tk-column__list">
                  {column.map((task) => <li key={task._id} className="tk-card" data-saved-key={`task:${task._id}`} data-priority={task.priority} draggable={Boolean(task.rights)} data-dragging={dragging?._id === task._id || undefined}
                    onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragging(task); }} onDragEnd={() => setDragging(null)}>
                    <div className="tk-card__top">
                      <span className="tk-label">{task.label}</span>
                      <PriorityMark priority={task.priority} />
                      {task.rights && <span className="tk-card__more"><TaskMoveMenu task={task} onChange={afterChange} onBlocked={onBlocked} /></span>}
                    </div>
                    <RecordLink to={`/m/tasks/t/${task._id}`} title={task.title} className="tk-card__title"><span data-record-title>{task.title}</span></RecordLink>
                    {task.status === "blocked" && task.blockedReason && <p className="tk-card__note">{task.blockedReason}</p>}
                    {task.labels?.length > 0 && <div className="tk-card__tags">{task.labels.slice(0, 3).map((label) => <span key={label} className="tk-tag">{label}</span>)}</div>}
                    <div className="tk-card__meta">
                      {task.dueDate ? <span className="tk-card__due"><CalendarDays size={13} aria-hidden="true" /><DueLabel task={task} today={today} /></span> : null}
                      {task.checklist?.length > 0 && <span className="tk-meta"><ListChecks size={13} aria-hidden="true" />{task.checklistDone}/{task.checklist.length}</span>}
                      {task.comments > 0 && <span className="tk-meta"><MessageSquare size={13} aria-hidden="true" />{task.comments}<span className="sr-only"> comments</span></span>}
                      <People task={task} />
                    </div>
                  </li>)}
                  {!column.length && <li className="tk-column__empty">{dragging ? "Drop here" : "Nothing here"}</li>}
                  {older > 0 && <li className="tk-column__older"><button type="button" className="tk-link" onClick={() => { chooseView("list"); setGroupBy("status"); }}>{older} finished earlier, in the list</button></li>}
                </ul>
              </section>;
            })}
          </div>
            : <div className="tk-table">
              <div className="tk-table__head" aria-hidden="true"><span className="tk-row__pick" /><span>Task</span><span>{showPeople ? "People" : ""}</span><span>Due</span><span>Priority</span><span>Status</span></div>
              {quickAdd("inline")}
              {groups.map((group) => <section key={group.key} className="tk-table__group" aria-label={`${group.title}, ${group.tasks.length}`}>
                <h2 className="tk-group__title" data-tone={group.tone}>{groupBy === "status" && <span className="tk-dot" data-status={group.key} aria-hidden="true" />}{group.title}<span>{group.tasks.length}</span></h2>
                <ul className="tk-rows">{group.tasks.map((task) => <TaskRow key={task._id} task={task} today={today} columns showPeople={showPeople} onChange={afterChange} onBlocked={onBlocked} selected={picked.has(task._id)} onSelect={togglePick} />)}</ul>
              </section>)}
            </div>}
    {list.data?.truncated && <p className="tk-hint">Showing the 500 most recently changed tasks. Search or choose a person to narrow it down.</p>}

    {view === "list" && <TaskBulkBar selected={tasks.filter((task) => picked.has(task._id))} onClear={() => setPicked(new Set())}
      onDone={(saved) => { for (const task of saved) replace(task); setPicked(new Set()); if (saved.some((task) => task.repeat && task.status === "done")) list.reload(true); }} />}

    {editorTask && <TaskEditor open task={editorTask === "new" ? null : editorTask} defaults={editorTask === "new" ? newDefaults : undefined} onClose={closeEditor}
      onSaved={(saved) => { closeEditor(); afterChange(saved); }} />}
  </div>;
}
