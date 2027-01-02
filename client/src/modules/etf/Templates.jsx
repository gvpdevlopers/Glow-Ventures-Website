import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import { EmptyState, LoadProblem, PageHeader, Panel, SidePanel, SkeletonRows } from "../../components/dash";
import etfService from "./etfService";
import { forgetTemplates } from "./templateCache";
import { reason } from "./shared";

const BLANKS = ["{client_name}", "{client_first_name}", "{mailbox}", "{my_name}"];

// Saved replies the team can drop into any reply or new email.
export default function Templates() {
  const load = useCallback(() => etfService.templates(), []);
  const page = useAsyncResource(load, { errorMessage: "Couldn't load the saved replies." });
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const list = page.data?.templates || [];

  const close = () => { if (!saving) { setEditing(null); setError(""); } };
  const save = async () => {
    setSaving(true); setError("");
    try {
      await etfService.saveTemplate(editing);
      forgetTemplates();
      toast.success(`${editing.name} saved.`);
      setEditing(null); page.reload();
    } catch (problem) {
      setError(reason(problem, "Couldn't save this. Try again."));
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    setSaving(true);
    try {
      await etfService.removeTemplate(editing.id);
      forgetTemplates();
      toast.success(`${editing.name} deleted.`);
      setEditing(null); page.reload();
    } catch (problem) {
      setError(reason(problem, "Couldn't delete this. Try again."));
    } finally {
      setSaving(false);
    }
  };
  const set = (key) => (event) => setEditing((current) => ({ ...current, [key]: event.target.value }));

  return <div className="etf-templates">
    <PageHeader title="Saved replies" actions={<button type="button" className="dashboard-action dashboard-action--primary"
      onClick={() => setEditing({ name: "", subject: "", text: "" })}><Plus size={15} aria-hidden="true" />New saved reply</button>} />
    <Panel>
      {page.error && !page.data ? <LoadProblem title="Couldn't load the saved replies" reason={page.error} onRetry={page.reload} />
        : !page.data ? <SkeletonRows rows={3} label="Loading saved replies" />
        : !list.length ? <EmptyState title="No saved replies yet" description="Save answers you send often, such as a price list or a thank-you, and insert them in one click." />
        : <ul className="etf-list">{list.map((item) => <li key={item.id}>
          <button type="button" className="etf-row etf-row--template" onClick={() => setEditing(item)}>
            <span className="etf-row__who">{item.name}</span>
            <span className="etf-row__main"><span className="etf-row__snippet">{item.text}</span></span>
            <span className="etf-row__box">{item.updatedBy && `Saved by ${item.updatedBy}`}</span>
          </button>
        </li>)}</ul>}
    </Panel>
    <SidePanel open={Boolean(editing)} title={editing?.id ? "Edit saved reply" : "New saved reply"} size="lg" busy={saving} onClose={close}
      footer={<>
        {editing?.id && <button type="button" className="dashboard-action dashboard-action--destructive" onClick={remove} disabled={saving}>Delete</button>}
        <button type="button" className="dashboard-action dashboard-action--secondary" onClick={close} disabled={saving}>Cancel</button>
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving || !editing?.name?.trim() || !editing?.text?.trim()}>
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Save</button>
      </>}>
      {editing && <div className="etf-form" onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") save(); }}>
        <label className="etf-label" htmlFor="etf-t-name">Name</label>
        <input id="etf-t-name" className="etf-control" value={editing.name} onChange={set("name")} maxLength={80} placeholder="Price list" />
        <label className="etf-label" htmlFor="etf-t-subject">Subject <span className="etf-optional">optional, used for new emails</span></label>
        <input id="etf-t-subject" className="etf-control" value={editing.subject} onChange={set("subject")} maxLength={300} />
        <label className="etf-label" htmlFor="etf-t-text">Text</label>
        <textarea id="etf-t-text" className="etf-textarea" rows={10} value={editing.text} onChange={set("text")} maxLength={10000} />
        <p className="etf-hint">These blanks fill in by themselves: {BLANKS.map((blank, index) => <span key={blank}>{index ? ", " : ""}<code>{blank}</code></span>)}.</p>
        {error && <p className="dash-field-error" role="alert">{error}</p>}
      </div>}
    </SidePanel>
  </div>;
}
