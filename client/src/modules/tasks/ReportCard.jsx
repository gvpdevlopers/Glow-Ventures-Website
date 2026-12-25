import { useState } from "react";
import { CheckCheck, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import tasksService from "./tasksService";
import { STATUS, errorText, formatDateTime, formatTime, timeLabel, useTasks } from "./shared";

/** One sent report: the answers, tasks it moved, and the feedback thread. Leads can reply and mark it seen. */
export default function ReportCard({ report, showName = false, onChange }) {
  const { me, reportFields, isLead, settings } = useTasks();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = reportFields[report.kind] || [];
  const late = new Date(report.submittedAt) > new Date(new Date(`${report.date}T${report.due}:00+05:30`).getTime() + (settings?.graceMinutes ?? 15) * 60000);
  const mine = report.userId === me.id;
  const canReply = mine || isLead;

  const send = async (reviewed = false) => {
    setBusy(true);
    try {
      const { report: saved } = await tasksService.commentReport(report._id, reply, reviewed);
      setReply("");
      onChange?.(saved);
      if (reviewed && !reply.trim()) toast.success("Marked as seen");
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't send. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return <article className="tk-report">
    <header className="tk-report__head">
      <div className="min-w-0">
        <h3>{showName ? `${report.name} · ` : ""}{report.slotLabel}</h3>
        <p className="tk-muted">Sent {formatTime(report.submittedAt)}{late ? ` · due ${timeLabel(report.due)}, sent late` : ""}{report.editedAt ? ` · edited ${formatTime(report.editedAt)}` : ""}</p>
      </div>
      {report.reviewedBy && <span className="tk-pill" data-tone="success"><CheckCheck size={13} aria-hidden="true" />Seen by {report.reviewedBy.name}</span>}
    </header>
    <dl className="tk-report__answers">
      {fields.filter((field) => report.answers?.[field.key]).map((field) => <div key={field.key}>
        <dt>{field.label}</dt><dd>{report.answers[field.key]}</dd>
      </div>)}
      {report.hours != null && <div><dt>Hours worked</dt><dd>{report.hours} h</dd></div>}
    </dl>
    {report.taskUpdates?.length > 0 && <ul className="tk-report__moves">
      {report.taskUpdates.map((update, index) => <li key={`${update.taskId}-${index}`}><span className="tk-label">{update.label}</span>{update.title}: {STATUS[update.from]?.label} → <strong>{STATUS[update.to]?.label}</strong></li>)}
    </ul>}
    {report.comments?.length > 0 && <ol className="tk-report__thread">
      {report.comments.map((comment) => <li key={comment.id}><strong>{comment.by.name}</strong> <span className="tk-muted">{formatDateTime(comment.at)}</span><p>{comment.text}</p></li>)}
    </ol>}
    {canReply && <div className="tk-report__reply">
      <label className="sr-only" htmlFor={`reply-${report._id}`}>{mine ? "Reply" : "Feedback"}</label>
      <input id={`reply-${report._id}`} value={reply} maxLength={2000} onChange={(event) => setReply(event.target.value)} placeholder={mine ? "Reply…" : "Feedback or a question…"}
        onKeyDown={(event) => { if (event.key === "Enter" && reply.trim()) { event.preventDefault(); send(!mine); } }} />
      <button type="button" className="tk-icon-button" aria-label="Send" disabled={busy || !reply.trim()} onClick={() => send(!mine)}>{busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}</button>
      {!mine && !report.reviewedBy && <button type="button" className="tk-quick" disabled={busy} onClick={() => send(true)}><CheckCheck size={14} aria-hidden="true" />Mark seen</button>}
    </div>}
  </article>;
}
