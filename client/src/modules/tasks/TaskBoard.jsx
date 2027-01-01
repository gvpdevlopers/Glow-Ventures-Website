import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ListChecks, Plus } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RecordLink, RefreshButton, Segmented, SkeletonRows } from "../../components/dash";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import tasksService from "./tasksService";
import TaskEditor from "./TaskEditor";
import TaskRow, { TaskMoveMenu } from "./TaskRow";
import { BOARD_COLUMNS, PRIORITY, STATUS, addDays, moveTask, officeToday, useTasks } from "./shared";
import { Avatar, DueLabel, PriorityMark } from "./ui";
import useEdgeFade from "../../hooks/useEdgeFade";
import ModuleState from "../../components/dash/ModuleState";
import { ListSearch, PhoneFilters } from "../../components/dash/list";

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
  const boardFade = useEdgeFade();
  const [dragging, setDragging] = useState(null);
  // ?new=1 (Ctrl K "Add a task") opens the new-task form; closing it takes the flag off the address.
  const wantsNew = params.get("new") === "1";
  const editorTask = editing || (wantsNew ? "new" : null);
  const closeEditor = () => { setEditing(null); if (wantsNew) setParam("new", ""); };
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

  return <div className="max-w-(--page-data)">
    <PageHeader title="Tasks" description={scope === "team" ? "Everyone's work, most urgent first." : scope === "created" ? "Tasks you gave to others or yourself." : "Tasks you're doing."}
      actions={<>
        <RefreshButton onClick={() => list.reload(true)} busy={list.refreshing} />
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setEditing("new")}><Plus size={15} aria-hidden="true" />New task</button>
      </>} />

    <div className="tk-toolbar">
      <Segmented label="Whose tasks" value={scope} options={scopes} onChange={(value) => setParam("scope", value === (isLead ? "team" : "mine") ? "" : value)} />
      {/* Phones: whose tasks and search stay in view; the rest fold behind one Filters button. */}
      <PhoneFilters count={(show ? 1 : 0) + (person ? 1 : 0) + (view === "list" && groupBy !== "status" ? 1 : 0)}>
      <Segmented label="View" value={view} options={[{ value: "board", label: "Board" }, { value: "list", label: "List" }]} onChange={chooseView} />
      {view === "list" && <Segmented label="Group by" value={groupBy} options={[{ value: "status", label: "Status" }, { value: "person", label: "Person" }, { value: "due", label: "Due" }]} onChange={setGroupBy} />}
      {isLead && scope === "team" && <div className="tk-toolbar__select">
        <CustomSelect aria-label="Person" value={person} onChange={(value) => setParam("person", value)} searchable compact
          options={[{ value: "", label: "Everyone" }, ...people.map((entry) => ({ value: entry.id, label: entry.id === me.id ? `${entry.name} (me)` : entry.name }))]} />
      </div>}
      <div className="tk-toolbar__select">
        <CustomSelect aria-label="Show" value={show} onChange={(value) => setParam("show", value)} compact
          options={[{ value: "", label: "All tasks" }, ...SHOWS]} />
      </div>
      </PhoneFilters>
      <ListSearch className="tk-search" value={query} onChange={setQuery} placeholder="Search tasks, people, labels" label="Search tasks" />
    </div>

    {list.loading && !list.data ? <SkeletonRows rows={6} />
      : list.error && !list.data ? <ModuleState compact what="the tasks" detail={list.error} onRetry={() => list.reload()} />
        : !tasks.length ? <EmptyState icon={ListChecks} title={search || show ? "No tasks match" : "No tasks yet"}
          description={search ? "Try another word." : show ? SHOWS.find((option) => option.value === show).empty : "Create one with New task."} />
          : view === "board" ? <div ref={boardFade} className="tk-board" aria-label="Task board">
            {BOARD_COLUMNS.map((status) => {
              const all = tasks.filter((task) => task.status === status);
              const doneSince = new Date(`${addDays(today, -DONE_DAYS)}T00:00:00+05:30`).getTime();
              const column = status === "done" ? all.filter((task) => !task.completedAt || new Date(task.completedAt).getTime() >= doneSince) : all;
              const older = all.length - column.length;
              return <section key={status} className="tk-column" data-status={status} data-drop={dragging && dragging.status !== status ? "ready" : undefined}
                aria-label={`${STATUS[status].label}, ${column.length}`}
                onDragOver={(event) => { if (dragging) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); drop(status); }}>
                <h2 className="tk-column__title">{STATUS[status].label}<span>{column.length}</span></h2>
                <ul className="tk-column__list">
                  {column.map((task) => <li key={task._id} className="tk-card" data-saved-key={`task:${task._id}`} draggable={Boolean(task.rights)} data-dragging={dragging?._id === task._id || undefined}
                    onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragging(task); }} onDragEnd={() => setDragging(null)}>
                    <RecordLink to={`/m/tasks/t/${task._id}`} title={task.title} className="tk-card__title"><span className="tk-label">{task.label}</span><span data-record-title>{task.title}</span></RecordLink>
                    {task.rights && <span className="tk-card__more"><TaskMoveMenu task={task} onChange={afterChange} onBlocked={(chosen) => setEditing({ ...chosen, status: "blocked" })} /></span>}
                    {task.status === "blocked" && task.blockedReason && <p className="tk-card__note">{task.blockedReason}</p>}
                    <div className="tk-card__meta">
                      <PriorityMark priority={task.priority} />
                      <DueLabel task={task} today={today} />
                      {task.checklist?.length > 0 && <span className="tk-meta">{task.checklistDone}/{task.checklist.length}</span>}
                      <span className="tk-people">{task.assignees.slice(0, 3).map((entry) => <Avatar key={entry.id} name={entry.name} size="sm" />)}</span>
                    </div>
                  </li>)}
                  {!column.length && <li className="tk-column__empty">{dragging ? "Drop here" : "Nothing here"}</li>}
                  {older > 0 && <li className="tk-column__older"><button type="button" className="tk-link" onClick={() => { chooseView("list"); setGroupBy("status"); }}>{older} finished earlier, in the list</button></li>}
                </ul>
              </section>;
            })}
          </div>
            : groups.map((group) => <section key={group.key} className="tk-panel tk-panel--flush">
              <h2 className="tk-group__title" data-tone={group.tone}>{group.title}<span>{group.tasks.length}</span></h2>
              <ul className="tk-rows">{group.tasks.map((task) => <TaskRow key={task._id} task={task} today={today} showPeople={scope !== "mine"} hideStatus={groupBy === "status"} onChange={afterChange} />)}</ul>
            </section>)}
    {list.data?.truncated && <p className="tk-hint">Showing the 500 most recently changed tasks. Search or choose a person to narrow it down.</p>}

    {editorTask && <TaskEditor open task={editorTask === "new" ? null : editorTask} onClose={closeEditor}
      onSaved={(saved) => { closeEditor(); afterChange(saved); }} />}
  </div>;
}
