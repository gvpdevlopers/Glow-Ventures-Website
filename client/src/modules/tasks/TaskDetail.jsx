import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Check, ExternalLink, Loader2, PencilLine, Play, Plus, Repeat2, RotateCcw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BackLink, EmptyState, SkeletonRows } from "../../components/dash";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import { useConfirm } from "../../components/confirmContext";
import tasksService from "./tasksService";
import TaskEditor from "./TaskEditor";
import { PRIORITY, REPEAT, STATUS, errorText, formatDateTime, isConflict, moveTask, officeToday, relativeDay, useTasks } from "./shared";
import { Avatar, DueLabel, StatusPill } from "./ui";

/** The one obvious next step for a task, shown as the main button. */
const NEXT = {
  todo: { status: "in_progress", label: "Start", icon: Play },
  in_progress: { status: "done", label: "Mark done", icon: Check },
  review: { status: "done", label: "Mark done", icon: Check },
  blocked: { status: "in_progress", label: "Unblock and start", icon: Play },
  done: { status: "in_progress", label: "Reopen", icon: RotateCcw },
};

const VERBS = { created: "created the task", assigned: "", edited: "", checklist: "", comment: "" };

function describe(entry) {
  if (entry.kind === "status") return <>moved it from <StatusPill status={entry.from} /> to <StatusPill status={entry.to} />{entry.text ? <span className="tk-muted"> · {entry.text}</span> : null}</>;
  if (entry.kind === "created") return entry.text || VERBS.created;
  return entry.text;
}

/** A comment with its @mentions in bold, for the names the server matched. */
function CommentText({ entry }) {
  const names = (entry.mentions || []).map((person) => `@${person.name}`);
  if (!names.length) return entry.text;
  const escaped = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return entry.text.split(new RegExp(`(${escaped.join("|")})`, "gi")).map((part, index) =>
    (names.some((name) => name.toLowerCase() === part.toLowerCase()) ? <strong key={index} className="tk-mention">{part}</strong> : part));
}

/** After "@", up to five people who can open this task; a tap finishes the name. */
function MentionSuggestions({ text, task, onPick }) {
  const { people, me } = useTasks();
  const match = /(^|\s)@([^@\n]{0,30})$/.exec(text);
  if (!match) return null;
  const typed = match[2].toLowerCase();
  const onTask = new Set([...(task.assignees || []).map((person) => person.id), task.createdBy?.id]);
  const options = people.filter((person) => person.id !== me.id && (person.seesAll || onTask.has(person.id)) && person.name.toLowerCase().startsWith(typed)).slice(0, 5);
  if (!options.length) return null;
  const pick = (person) => onPick(`${text.slice(0, text.length - match[2].length)}${person.name} `);
  return <div className="tk-mentions" role="group" aria-label="Mention someone">
    {options.map((person) => <button key={person.id} type="button" className="tk-shortcut" onClick={() => { pick(person); document.getElementById("tk-comment")?.focus(); }}>@{person.name}</button>)}
  </div>;
}

/** One task: everything about it, its checklist, and the thread of updates and comments. */
export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const load = useCallback(() => tasksService.getTask(id), [id]);
  const detail = useAsyncResource(load, { errorMessage: "Couldn't load this task." });
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState("");
  const [newItem, setNewItem] = useState("");
  const confirm = useConfirm();
  const task = detail.data?.task;
  const today = officeToday();

  const save = async (changes, label) => {
    setBusy(label);
    try {
      const { task: saved } = await tasksService.updateTask(task._id, task.version, changes);
      detail.setData((current) => ({ ...current, task: saved }));
      if (changes.status === "done" && task.repeat) toast.success("Done. The next copy has been added.");
    } catch (failure) {
      toast.error(isConflict(failure) ? "This task changed meanwhile. It has been reloaded." : errorText(failure, "Couldn't save."));
      if (isConflict(failure)) detail.reload(true);
    } finally {
      setBusy("");
    }
  };

  const send = async (event) => {
    event.preventDefault();
    if (!comment.trim()) return;
    setBusy("comment");
    try {
      const { entry } = await tasksService.commentTask(task._id, comment);
      detail.setData((current) => ({ ...current, task: { ...current.task, updates: [...current.task.updates, entry] } }));
      setComment("");
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't post the comment."));
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (!(await confirm({ title: `Delete ${task.label}?`, description: "This can't be undone. To keep its history, set the status to Cancelled instead.", confirmLabel: "Delete task", destructive: true }))) return;
    setBusy("delete");
    try {
      await tasksService.deleteTask(task._id);
      toast.success(`${task.label} deleted`);
      navigate("/m/tasks/board", { replace: true });
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't delete the task."));
      setBusy("");
    }
  };

  if (detail.loading && !task) {
    const title = location.state?.recordTitle;
    return <div className="max-w-(--page-read)">
      <BackLink to="/m/tasks/board">Tasks</BackLink>
      <header className="tk-detail__head"><div className="min-w-0"><p className="tk-label tk-label--lg">&nbsp;</p>
        <h1 className="tk-detail__title"><span className="dash-header__record" data-record-target>{title || <span className="hub-skeleton dash-header__skeleton" role="img" aria-label="Loading" />}</span></h1></div></header>
      <SkeletonRows rows={6} />
    </div>;
  }
  if (!task) return <div className="max-w-[720px]"><BackLink to="/m/tasks/board">Tasks</BackLink><EmptyState title="Task not found" description={detail.error} /></div>;

  const canProgress = Boolean(task.rights);
  const next = canProgress ? NEXT[task.status] : null;
  const NextIcon = next?.icon;
  const setLocal = (saved) => detail.setData((current) => ({ ...current, task: saved }));
  // Adding an item needs full rights (the people doing it can tick items, not change the list).
  const addItem = async (event) => {
    event.preventDefault();
    const text = newItem.trim();
    if (!text) return;
    await save({ checklist: [...(task.checklist || []), { text, done: false }] }, "add-item");
    setNewItem("");
  };
  const toggle = (index) => save({ checklist: task.checklist.map((item, at) => (at === index ? { ...item, done: !item.done } : item)) }, `check-${index}`);

  return <div className="max-w-(--page-read)">
    <BackLink to="/m/tasks/board">Tasks</BackLink>
    <header className="tk-detail__head">
      <div className="min-w-0">
        <p className="tk-label tk-label--lg">{task.label}{task.repeat && <span className="tk-meta"><Repeat2 size={13} aria-hidden="true" />{REPEAT[task.repeat.every]}</span>}</p>
        <h1 className="tk-detail__title"><span className="dash-header__record" data-record-target>{task.title}</span></h1>
      </div>
      <div className="tk-detail__actions">
        {canProgress && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setEditing(true)}><PencilLine size={15} aria-hidden="true" />Edit</button>}
        {next && <button type="button" className="dashboard-action dashboard-action--primary" disabled={Boolean(busy)} onClick={() => moveTask(task, next.status, setLocal)}><NextIcon size={15} aria-hidden="true" />{next.label}</button>}
        {task.canDelete && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={remove} disabled={busy === "delete"}><Trash2 size={15} aria-hidden="true" />Delete</button>}
      </div>
    </header>

    <div className="tk-detail">
      <div className="tk-detail__main">
        {task.status === "blocked" && <div className="tk-banner tk-banner--danger" role="status"><p><strong>Blocked:</strong> {task.blockedReason || "No reason given."}</p></div>}
        <section className="tk-panel">
          <h2 className="tk-panel__title">Details</h2>
          {task.description ? <p className="tk-prose">{task.description}</p> : <p className="tk-muted">No details added.</p>}
          {task.links?.length > 0 && <ul className="tk-linklist">{task.links.map((link) => <li key={link.url}>
            <a href={link.url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} aria-hidden="true" />{link.label || new URL(link.url).hostname}</a>
          </li>)}</ul>}
        </section>

        {(task.checklist?.length > 0 || task.rights === "all") && <section className="tk-panel">
          <div className="tk-panel__head"><h2 className="tk-panel__title">Checklist</h2>{task.checklist?.length > 0 && <p className="tk-muted">{task.checklistDone} of {task.checklist.length} done</p>}</div>
          {task.checklist?.length > 0 && <div className="tk-progress" role="img" aria-label={`${task.checklistDone} of ${task.checklist.length} done`}><span style={{ transform: `scaleX(${task.checklistDone / task.checklist.length})` }} /></div>}
          <ul className="tk-checklist">{task.checklist.map((item, index) => <li key={item.id}>
            <label>
              <input type="checkbox" checked={item.done} disabled={!canProgress || Boolean(busy)} onChange={() => toggle(index)} />
              <span data-done={item.done || undefined}>{item.text}</span>
            </label>
            {item.done && item.doneBy && <span className="tk-muted">{item.doneBy.name}</span>}
          </li>)}</ul>
          {task.rights === "all" && (task.checklist?.length || 0) < 50 && <form className="tk-additem" onSubmit={addItem}>
            <label className="sr-only" htmlFor="tk-new-item">New checklist item</label>
            <input id="tk-new-item" value={newItem} maxLength={300} onChange={(event) => setNewItem(event.target.value)} placeholder={task.checklist?.length ? "Add another step" : "Break it into steps"} disabled={busy === "add-item"} />
            <button type="submit" className="tk-quick" disabled={!newItem.trim() || busy === "add-item"}>{busy === "add-item" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}Add</button>
          </form>}
        </section>}

        <section className="tk-panel">
          <h2 className="tk-panel__title">Activity</h2>
          <ol className="tk-thread">
            {task.updates.map((entry) => <li key={entry.id} data-kind={entry.kind}>
              <Avatar name={entry.by?.name} size="sm" />
              <div className="min-w-0">
                <p className="tk-thread__line"><strong>{entry.by?.name}</strong> {entry.kind === "comment" ? null : describe(entry)} <span className="tk-muted">{formatDateTime(entry.at)}</span></p>
                {entry.kind === "comment" && <p className="tk-thread__comment"><CommentText entry={entry} /></p>}
              </div>
            </li>)}
          </ol>
          <form className="tk-comment" onSubmit={send}>
            <label className="sr-only" htmlFor="tk-comment">Comment</label>
            <div className="tk-comment__box">
              <textarea id="tk-comment" rows={2} maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Ask a question or share an update. Type @ to mention someone."
                onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) send(event); }} />
              <MentionSuggestions text={comment} task={task} onPick={setComment} />
            </div>
            <button type="submit" className="dashboard-action dashboard-action--primary" disabled={!comment.trim() || busy === "comment"}>
              {busy === "comment" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}Comment
            </button>
          </form>
        </section>
      </div>

      <aside className="tk-detail__side tk-panel">
        <dl className="tk-facts">
          <div><dt>Status</dt><dd>{canProgress ? <CustomSelect aria-label="Status" compact value={task.status} disabled={Boolean(busy)}
            onChange={(status) => (status === "blocked" ? setEditing("blocked") : moveTask(task, status, (next) => detail.setData((current) => ({ ...current, task: next }))))}
            options={Object.entries(STATUS).map(([value, meta]) => ({ value, label: meta.label }))} /> : <StatusPill status={task.status} />}</dd></div>
          <div><dt>Priority</dt><dd>{PRIORITY[task.priority].label}</dd></div>
          <div><dt>Due</dt><dd>{task.dueDate ? <DueLabel task={task} today={today} /> : <span className="tk-muted">No due date</span>}</dd></div>
          <div><dt>Doing it</dt><dd><ul className="tk-namelist">{task.assignees.map((person) => <li key={person.id}><Avatar name={person.name} size="sm" />{person.name}</li>)}</ul></dd></div>
          <div><dt>Given by</dt><dd>{task.createdBy.name}</dd></div>
          {task.estimateHours != null && <div><dt>Estimate</dt><dd>{task.estimateHours} h</dd></div>}
          {task.labels?.length > 0 && <div><dt>Labels</dt><dd className="tk-taglist">{task.labels.map((label) => <span key={label} className="tk-tag">{label}</span>)}</dd></div>}
          <div><dt>Created</dt><dd>{formatDateTime(task.createdAt)}</dd></div>
          {task.completedAt && <div><dt>Finished</dt><dd>{formatDateTime(task.completedAt)}</dd></div>}
        </dl>
        {detail.data.series?.length > 0 && <div className="tk-series">
          <h2 className="tk-panel__title">Other copies</h2>
          <ul>{detail.data.series.map((entry) => <li key={entry.id}><Link to={`/m/tasks/t/${entry.id}`}>{entry.label}</Link> <StatusPill status={entry.status} />{entry.dueDate && <span className="tk-muted">{relativeDay(entry.dueDate, today)}</span>}</li>)}</ul>
        </div>}
      </aside>
    </div>

    {editing && <TaskEditor open task={editing === "blocked" ? { ...task, status: "blocked" } : task} onClose={() => setEditing(false)}
      onSaved={(saved) => { setEditing(false); detail.setData((current) => ({ ...current, task: { ...saved, updates: saved.updates || current.task.updates } })); }} />}
  </div>;
}
