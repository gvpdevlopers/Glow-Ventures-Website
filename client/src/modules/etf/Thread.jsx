import { useCallback, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, Loader2, Paperclip, RotateCcw } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import { BackLink, LoadProblem, PageHeader, RecordLoading, StatusDot } from "../../components/dash";
import etfService from "./etfService";
import { fullTime, reason, who } from "./shared";

const names = (list) => list.map((address) => address.name ? `${address.name} <${address.email}>` : address.email).join(", ");

// One conversation, read from Gmail when it opens. Mail is shown as plain text only.
export default function Thread() {
  const { id } = useParams();
  const load = useCallback(() => etfService.getThread(id), [id]);
  const page = useAsyncResource(load, { errorMessage: "Couldn't open this conversation." });
  const [text, setText] = useState("");
  const [replyAll, setReplyAll] = useState(false);
  const [sending, setSending] = useState(false);
  const [marking, setMarking] = useState(false);

  if (page.error && !page.data) return <><BackLink to="/m/etf">Replies</BackLink><LoadProblem page title="Couldn't open this conversation" reason={page.error} onRetry={page.reload} /></>;
  if (!page.data) return <RecordLoading back="/m/etf" backLabel="Replies" />;
  const { thread, messages, canReply } = page.data;
  const many = messages.some((message) => message.to.length + message.cc.length > 1);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const result = await etfService.reply(id, text, replyAll);
      toast.success(`Reply sent to ${[...result.to, ...result.cc].join(", ")}.`);
      setText("");
      page.reload();
    } catch (error) {
      toast.error(reason(error, "Couldn't send the reply. Try again."));
    } finally {
      setSending(false);
    }
  };
  const toggleDone = async () => {
    setMarking(true);
    try {
      const result = await etfService.setDone(id, thread.needsReply);
      page.setData((current) => ({ ...current, thread: result.thread }));
      toast.success(result.thread.needsReply ? "Back in Needs reply." : "Marked done.");
    } catch (error) {
      toast.error(reason(error, "Couldn't change this. Try again."));
    } finally {
      setMarking(false);
    }
  };

  return <div className="etf-thread">
    <BackLink to="/m/etf">Replies</BackLink>
    <PageHeader record title={thread.subject} actions={canReply && (thread.needsReply || thread.handledAt)
      ? <button type="button" className="dashboard-action dashboard-action--secondary" onClick={toggleDone} disabled={marking}>
        {thread.needsReply ? <><Check size={15} aria-hidden="true" />Mark done</> : <><RotateCcw size={15} aria-hidden="true" />Needs reply again</>}
      </button> : null}>
      <p className="etf-thread__meta">
        <span>{thread.mailbox}</span>
        {thread.needsReply ? <StatusDot tone="warning">Needs reply</StatusDot>
          : thread.handledBy ? <StatusDot tone="good">Done by {thread.handledBy}</StatusDot> : null}
      </p>
    </PageHeader>

    <ol className="etf-messages">{messages.map((message) => <li key={message.id} className="etf-message" data-ours={message.sentByUs || undefined}>
      <div className="etf-message__head">
        <span className="etf-message__from">{who(message.from)} <span className="etf-message__addr">{message.from.name ? message.from.email : ""}</span></span>
        <time dateTime={message.date}>{fullTime(message.date)}</time>
      </div>
      <p className="etf-message__to">To {names(message.to)}{message.cc.length ? `, cc ${names(message.cc)}` : ""}</p>
      <div className="etf-message__body">{message.text || "(No text in this message.)"}</div>
      {message.attachments.length > 0 && <ul className="etf-attachments">{message.attachments.map((file, index) => <li key={index}>
        <Paperclip size={14} aria-hidden="true" />{file.name}</li>)}</ul>}
    </li>)}</ol>

    {canReply && <section className="etf-reply" aria-label="Reply">
      <label className="etf-label" htmlFor="etf-reply">Reply from {thread.mailbox}</label>
      <textarea id="etf-reply" className="etf-textarea" rows={6} value={text} onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") send(); }} />
      <div className="etf-reply__foot">
        {many && <label className="etf-check"><input type="checkbox" checked={replyAll} onChange={(event) => setReplyAll(event.target.checked)} />Reply to everyone</label>}
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={send} disabled={!text.trim() || sending}>
          {sending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Send reply</button>
      </div>
      <p className="etf-hint">Sends in this Gmail conversation. Attachments are shown by name; open Gmail to download them.</p>
    </section>}
  </div>;
}
