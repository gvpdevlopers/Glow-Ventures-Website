import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ListChecks, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, RefreshButton, Segmented, SkeletonRows } from "../../components/dash";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import tasksService from "./tasksService";
import TaskEditor from "./TaskEditor";
import TaskRow from "./TaskRow";
import { BOARD_COLUMNS, PRIORITY, STATUS, errorText, isConflict, officeToday, useTasks } from "./shared";
import { Avatar, DueLabel, PriorityMark } from "./ui";
import useEdgeFade from "../../hooks/useEdgeFade";

const byUrgency = (a, b) => (b.overdue - a.overdue) || (PRIORITY[a.priority].rank - PRIORITY[b.priority].rank)
  || String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")) || b.number - a.number;

/** Team Tasks > Tasks: a board by status, or a list grouped by status, person or due date. */
export default function TaskBoard() {
  const { isLead, people, me } = useTasks();
  const [params, setParams] = useSearchParams();
  const scope = ["mine", "created", "team"].includes(params.get("scope")) && (params.get("scope") !== "team" || isLead) ? params.get("scope") : (isLead ? "team" : "mine");
  const view = params.get("view") === "list" ? "list" : "board";
  const person = isLead ? params.get("person") || "" : "";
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
    .filter((task) => !search || `${task.label} ${task.title} ${(task.labels || []).join(" ")} ${task.assignees.map((entry) => entry.name).join(" ")}`.toLowerCase().includes(search))
    .sort(byUrgency), [list.data, search]);

  const replace = (saved) => list.setData((current) => ({ ...current, tasks: current.tasks.some((task) => task._id === saved._id) ? current.tasks.map((task) => (task._id === saved._id ? saved : task)) : [saved, ...current.tasks] }));
  const afterChange = (saved) => { replace(saved); if (saved.repeat && saved.status === "done") list.reload(true); };

  const drop = async (status) => {
    const task = dragging;
    setDragging(null);
    if (!task || task.status === status) return;
    if (!task.rights) { toast.error("You can only move tasks you're doing or gave."); return; }
    if (status === "blocked") { setEditing({ ...task, status: "blocked" }); return; }
    replace({ ...task, status });
    try {
      const { task: saved } = await tasksService.updateTask(task._id, task.version, { status });
      afterChange(saved);
    } catch (failure) {
      replace(task);
      toast.error(isConflict(failure) ? "This task changed meanwhile. Refresh to see the latest." : errorText(failure, "Couldn't move the task."));
    }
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

  return <div className="max-w-[1280px]">
    <PageHeader title="Tasks" description={scope === "team" ? "Everyone's work, most urgent first." : scope === "created" ? "Tasks you gave to others or yourself." : "Tasks you're doing."}
      actions={<>
        <RefreshButton onClick={() => list.reload(true)} busy={list.refreshing} />
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setEditing("new")}><Plus size={15} aria-hidden="true" />New task</button>
      </>} />

    <div className="tk-toolbar">
      <Segmented label="Whose tasks" value={scope} options={scopes} onChange={(value) => setParam("scope", value === (isLead ? "team" : "mine") ? "" : value)} />
      <Segmented label="View" value={view} options={[{ value: "board", label: "Board" }, { value: "list", label: "List" }]} onChange={(value) => setParam("view", value === "board" ? "" : value)} />
      {view === "list" && <Segmented label="Group by" value={groupBy} options={[{ value: "status", label: "Status" }, { value: "person", label: "Person" }, { value: "due", label: "Due" }]} onChange={setGroupBy} />}
      {isLead && scope === "team" && <div className="tk-toolbar__select">
        <CustomSelect aria-label="Person" value={person} onChange={(value) => setParam("person", value)} searchable compact
          options={[{ value: "", label: "Everyone" }, ...people.map((entry) => ({ value: entry.id, label: entry.id === me.id ? `${entry.name} (me)` : entry.name }))]} />
      </div>}
      <label className="tk-search">
        <Search size={15} aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search tasks, people, labels" aria-label="Search tasks" />
      </label>
    </div>

    {list.loading && !list.data ? <SkeletonRows rows={6} />
      : list.error && !list.data ? <EmptyState title="Couldn't load the tasks" description={list.error} action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => list.reload()}>Try again</button>} />
        : !tasks.length ? <EmptyState icon={ListChecks} title={search ? "No tasks match" : "No tasks yet"} description={search ? "Try another word." : "Create one with New task."} />
          : view === "board" ? <div ref={boardFade} className="tk-board" aria-label="Task board">
            {BOARD_COLUMNS.map((status) => {
              const column = tasks.filter((task) => task.status === status);
              return <section key={status} className="tk-column" data-status={status} data-drop={dragging && dragging.status !== status ? "ready" : undefined}
                aria-label={`${STATUS[status].label}, ${column.length}`}
                onDragOver={(event) => { if (dragging) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); drop(status); }}>
                <h2 className="tk-column__title">{STATUS[status].label}<span>{column.length}</span></h2>
                <ul className="tk-column__list">
                  {column.map((task) => <li key={task._id} className="tk-card" draggable={Boolean(task.rights)} data-dragging={dragging?._id === task._id || undefined}
                    onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; setDragging(task); }} onDragEnd={() => setDragging(null)}>
                    <Link to={`/m/tasks/t/${task._id}`} className="tk-card__title"><span className="tk-label">{task.label}</span>{task.title}</Link>
                    {task.status === "blocked" && task.blockedReason && <p className="tk-card__note">{task.blockedReason}</p>}
                    <div className="tk-card__meta">
                      <PriorityMark priority={task.priority} />
                      <DueLabel task={task} today={today} />
                      {task.checklist?.length > 0 && <span className="tk-meta">{task.checklistDone}/{task.checklist.length}</span>}
                      <span className="tk-people">{task.assignees.slice(0, 3).map((entry) => <Avatar key={entry.id} name={entry.name} size="sm" />)}</span>
                    </div>
                  </li>)}
                  {!column.length && <li className="tk-column__empty">{dragging ? "Drop here" : "Nothing here"}</li>}
                </ul>
              </section>;
            })}
          </div>
            : groups.map((group) => <section key={group.key} className="tk-panel tk-panel--flush">
              <h2 className="tk-group__title" data-tone={group.tone}>{group.title}<span>{group.tasks.length}</span></h2>
              <ul className="tk-rows">{group.tasks.map((task) => <TaskRow key={task._id} task={task} today={today} showPeople={scope !== "mine"} onChange={afterChange} />)}</ul>
            </section>)}
    {list.data?.truncated && <p className="tk-hint">Showing the 500 most recently changed tasks. Search or choose a person to narrow it down.</p>}

    {editorTask && <TaskEditor open task={editorTask === "new" ? null : editorTask} onClose={closeEditor}
      onSaved={(saved) => { closeEditor(); afterChange(saved); }} />}
  </div>;
}
