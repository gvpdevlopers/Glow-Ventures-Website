import { useId, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { SidePanel } from "../../components/dash";
import etfService from "./etfService";
import { fillTemplate, reason } from "./shared";
import Attachments from "./Attachments";
import TemplatePicker from "./TemplatePicker";
import { useAuth } from "../../context/authSessionContext";

const EMPTY = { mailboxId: "", to: "", cc: "", subject: "", text: "" };

/** A new email from one team mailbox: one at a time, to at most 10 people. */
export default function Compose({ open, onClose, mailboxes, onSent }) {
  const id = useId();
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // Until someone picks one, it sends from the first connected mailbox.
  const mailboxId = mailboxes.some((box) => box.id === form.mailboxId) ? form.mailboxId : mailboxes[0]?.id || "";
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const ready = mailboxId && form.to.trim() && form.subject.trim() && form.text.trim();
  const close = () => { if (!sending) { setError(""); onClose(); } };
  const send = async () => {
    if (!ready || sending) return;
    setSending(true); setError("");
    try {
      await etfService.send({ ...form, mailboxId, attachments: files.map(({ name, type, data }) => ({ name, type, data })) });
      toast.success(`Sent to ${form.to.trim()}.`);
      setForm({ ...EMPTY, mailboxId }); setFiles([]);
      onSent?.(); onClose();
    } catch (problem) {
      setError(reason(problem, "Couldn't send this. Try again."));
    } finally {
      setSending(false);
    }
  };
  return <SidePanel open={open} title="New email" size="lg" busy={sending} onClose={close}
    footer={<><button type="button" className="dashboard-action dashboard-action--secondary" onClick={close} disabled={sending}>Cancel</button>
      <button type="button" className="dashboard-action dashboard-action--primary" onClick={send} disabled={!ready || sending}>
        {sending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Send</button></>}>
    <div className="etf-form" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") send(); }}>
      <label className="etf-label" htmlFor={`${id}-from`}>From</label>
      {mailboxes.length ? <select id={`${id}-from`} className="etf-control" value={mailboxId} onChange={set("mailboxId")}>
        {mailboxes.map((box) => <option key={box.id} value={box.id}>{box.email}</option>)}
      </select> : <p className="etf-hint">No mailbox is connected yet.</p>}
      <label className="etf-label" htmlFor={`${id}-to`}>To</label>
      <input id={`${id}-to`} className="etf-control" value={form.to} onChange={set("to")} autoComplete="off" spellCheck={false} placeholder="name@client.com" />
      <label className="etf-label" htmlFor={`${id}-cc`}>Cc <span className="etf-optional">optional</span></label>
      <input id={`${id}-cc`} className="etf-control" value={form.cc} onChange={set("cc")} autoComplete="off" spellCheck={false} />
      <label className="etf-label" htmlFor={`${id}-subject`}>Subject</label>
      <input id={`${id}-subject`} className="etf-control" value={form.subject} onChange={set("subject")} maxLength={300} />
      <div className="etf-label-row">
        <label className="etf-label" htmlFor={`${id}-text`}>Message</label>
        <TemplatePicker disabled={sending} onPick={(template) => setForm((current) => ({
          ...current,
          subject: current.subject || fillTemplate(template.subject, { mailbox: mailboxes.find((box) => box.id === mailboxId)?.email, me: user?.name }),
          text: fillTemplate(template.text, { mailbox: mailboxes.find((box) => box.id === mailboxId)?.email, me: user?.name }) + (current.text ? `\n\n${current.text}` : ""),
        }))} />
      </div>
      <textarea id={`${id}-text`} className="etf-textarea" rows={10} value={form.text} onChange={set("text")} />
      <Attachments files={files} onChange={setFiles} disabled={sending} />
      <p className="etf-hint">Up to 10 people, separated by commas. It sends from the chosen mailbox and shows in its Gmail Sent folder.</p>
      {error && <p className="dash-field-error" role="alert">{error}</p>}
    </div>
  </SidePanel>;
}
