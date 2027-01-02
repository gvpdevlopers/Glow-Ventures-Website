import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, MailPlus, RefreshCw, Trash2 } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import { EmptyState, LoadProblem, PageHeader, Panel, Section, SidePanel, SkeletonRows, StatusDot } from "../../components/dash";
import etfService from "./etfService";

const STATUS = {
  connected: { tone: "good", label: "Connected" },
  failed: { tone: "danger", label: "Failed" },
  untested: { tone: "neutral", label: "Not tested" },
  checking: { tone: "active", label: "Checking" },
};
const reason = (error, fallback) => error?.response?.data?.message || fallback;
const when = (value) => {
  if (!value) return "Never";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export default function EmailAccounts() {
  const load = useCallback(() => Promise.all([etfService.status(), etfService.listMailboxes()])
    .then(([status, list]) => ({ status, mailboxes: list.mailboxes })), []);
  const page = useAsyncResource(load, { errorMessage: "Couldn't load the mailboxes." });
  const [checking, setChecking] = useState(() => new Set());
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);

  const mailboxes = useMemo(() => page.data?.mailboxes || [], [page.data]);
  const status = page.data?.status;
  const groups = useMemo(() => {
    const byDomain = new Map();
    for (const box of mailboxes) byDomain.set(box.domain, [...(byDomain.get(box.domain) || []), box]);
    return [...byDomain.entries()];
  }, [mailboxes]);
  const counts = useMemo(() => ({
    connected: mailboxes.filter((box) => box.status === "connected").length,
    failed: mailboxes.filter((box) => box.status === "failed").length,
  }), [mailboxes]);

  const replace = (updated) => page.setData((current) => ({
    ...current, mailboxes: current.mailboxes.map((box) => updated.find((next) => next.id === box.id) || box),
  }));
  const testOne = async (box) => {
    setChecking((current) => new Set(current).add(box.id));
    try {
      const { mailbox } = await etfService.testMailbox(box.id);
      replace([mailbox]);
      if (mailbox.status === "connected") toast.success(`${mailbox.email} is connected.`);
      else toast.error(`${mailbox.email} couldn't connect.`);
    } catch (error) {
      toast.error(reason(error, "Couldn't test this mailbox. Try again."));
    } finally {
      setChecking((current) => { const next = new Set(current); next.delete(box.id); return next; });
    }
  };
  const testAll = async () => {
    setChecking(new Set(mailboxes.map((box) => box.id)));
    try {
      const result = await etfService.testAll();
      replace(result.mailboxes);
      if (result.failed) toast.error(`${result.connected} connected, ${result.failed} failed. The reason is next to each one.`);
      else toast.success(`All ${result.connected} mailboxes are connected.`);
    } catch (error) {
      toast.error(reason(error, "Couldn't test the mailboxes. Try again."));
    } finally {
      setChecking(new Set());
    }
  };
  const remove = async () => {
    const box = removing;
    try {
      await etfService.removeMailbox(box.id);
      page.setData((current) => ({ ...current, mailboxes: current.mailboxes.filter((item) => item.id !== box.id) }));
      toast.success(`${box.email} removed from ETF.`);
      setRemoving(null);
    } catch (error) {
      toast.error(reason(error, "Couldn't remove this mailbox. Try again."));
    }
  };

  const busyAll = checking.size > 1;
  const actions = <>
    {mailboxes.length > 0 && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={testAll}
      disabled={busyAll || !status?.configured} title={status?.configured ? undefined : "Connect Google first"}>
      {busyAll ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
      {busyAll ? "Testing…" : "Test all"}
    </button>}
    <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setAdding(true)}>
      <MailPlus size={15} aria-hidden="true" />Add mailboxes
    </button>
  </>;

  if (page.error && !page.data) return <LoadProblem page title="Email accounts can't open" reason={page.error} onRetry={page.reload} />;
  return <div className="etf-accounts">
    <PageHeader title="Email accounts" actions={actions} />
    {status && !status.configured && <SetupPanel status={status} />}
    <TimesPanel />
    {status?.configured && <p className="etf-summary" aria-live="polite">
      {mailboxes.length} mailboxes · {counts.connected} connected{counts.failed ? ` · ${counts.failed} failed` : ""}
    </p>}
    {!page.data ? <Panel><SkeletonRows rows={4} label="Loading mailboxes" /></Panel>
      : !mailboxes.length ? <Panel><EmptyState icon={MailPlus} title="No mailboxes yet"
        description="Add the team's addresses. Paste them all at once; they group by domain."
        action={<button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setAdding(true)}>Add mailboxes</button>} /></Panel>
      : groups.map(([domain, boxes]) => <Section key={domain} title={domain} note={`${boxes.length} ${boxes.length === 1 ? "mailbox" : "mailboxes"}`}>
        <Panel className="overflow-x-auto">
          <table className="dash-table etf-table">
            <thead><tr><th>Mailbox</th><th>Status</th><th>Last checked</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{boxes.map((box) => {
              const shown = checking.has(box.id) ? STATUS.checking : STATUS[box.status] || STATUS.untested;
              return <tr key={box.id}>
                <td><span className="etf-email">{box.email}</span>
                  {box.status === "failed" && box.lastError && !checking.has(box.id) && <span className="etf-error">{box.lastError}</span>}</td>
                <td><StatusDot tone={shown.tone}>{shown.label}</StatusDot></td>
                <td className="whitespace-nowrap">{when(box.lastCheckAt)}</td>
                <td className="etf-row-actions">
                  <button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact"
                    onClick={() => testOne(box)} disabled={checking.has(box.id) || !status?.configured}>Test connection</button>
                  <button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--icon"
                    aria-label={`Remove ${box.email}`} onClick={() => setRemoving(box)}><Trash2 size={15} aria-hidden="true" /></button>
                </td>
              </tr>;
            })}</tbody>
          </table>
        </Panel>
      </Section>)}
    <AddMailboxes open={adding} onClose={() => setAdding(false)} onAdded={(added) => {
      page.setData((current) => ({ ...current, mailboxes: [...current.mailboxes, ...added].sort((a, b) => a.domain.localeCompare(b.domain) || a.email.localeCompare(b.email)) }));
    }} />
    <SidePanel open={Boolean(removing)} title="Remove this mailbox?" size="sm" onClose={() => setRemoving(null)}
      description={removing ? `${removing.email} leaves ETF. Nothing changes in Gmail, and you can add it again later.` : ""}
      footer={<><button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setRemoving(null)}>Keep it</button>
        <button type="button" className="dashboard-action dashboard-action--destructive" onClick={remove}>Remove</button></>}>
      <span />
    </SidePanel>
  </div>;
}

function SetupPanel({ status }) {
  return <Section title="Connect Google" note={status.problem || "The hub needs Google's permission to read and send from the team's mailboxes."}>
    <Panel className="etf-setup">
      {status.clientId ? <ol>
        <li>In each Google Workspace, open the Admin console, then Security, Access and data control, API controls, Manage domain-wide delegation.</li>
        <li>Choose Add new and paste the client ID <code>{status.clientId}</code>.</li>
        <li>Paste these scopes, separated by commas: <code>{status.scopes.join(",")}</code>.</li>
        <li>Authorize, then come back here and use Test connection on one mailbox.</li>
      </ol> : <p>Once the service account key is on the server, this shows the client ID to allow in each Workspace's Admin console.</p>}
    </Panel>
  </Section>;
}

function AddMailboxes({ open, onClose, onAdded }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!saving) { setError(""); onClose(); } };
  const save = async () => {
    setSaving(true); setError("");
    try {
      const result = await etfService.addMailboxes(text);
      onAdded(result.added);
      const parts = [`${result.added.length} added`];
      if (result.alreadyThere.length) parts.push(`${result.alreadyThere.length} already in ETF`);
      if (result.invalid.length) parts.push(`skipped ${result.invalid.join(", ")}`);
      toast.success(`${parts.join(", ")}.`);
      setText(""); onClose();
    } catch (problem) {
      setError(reason(problem, "Couldn't add these. Try again."));
    } finally {
      setSaving(false);
    }
  };
  return <SidePanel open={open} title="Add mailboxes" busy={saving} onClose={close}
    description="Paste one or more addresses, separated by commas, spaces or new lines."
    footer={<><button type="button" className="dashboard-action dashboard-action--secondary" onClick={close} disabled={saving}>Cancel</button>
      <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving || !text.trim()}>
        {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}Add mailboxes</button></>}>
    <label className="etf-label" htmlFor="etf-addresses">Addresses</label>
    <textarea id="etf-addresses" className="etf-textarea" rows={8} value={text} onChange={(event) => setText(event.target.value)}
      placeholder={"sales@example.com\nsupport@example.com"} autoComplete="off" spellCheck={false}
      onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && text.trim()) save(); }} />
    {error && <p className="dash-field-error" role="alert">{error}</p>}
  </SidePanel>;
}

/** How long a client may wait before a reply is overdue, and when our sent emails need a follow-up. */
function TimesPanel() {
  const load = useCallback(() => etfService.settings(), []);
  const page = useAsyncResource(load, { errorMessage: "Couldn't load the times." });
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const saved = page.data?.settings;
  const shown = draft || saved;
  if (!shown) return null;
  const dirty = draft && (draft.replyHours !== saved.replyHours || draft.followUpDays !== saved.followUpDays);
  const save = async () => {
    setSaving(true);
    try {
      const result = await etfService.saveSettings({ replyHours: Number(draft.replyHours), followUpDays: Number(draft.followUpDays) });
      page.setData({ settings: result.settings }); setDraft(null);
      toast.success("Times saved.");
    } catch (error) {
      toast.error(reason(error, "Couldn't save the times. Try again."));
    } finally {
      setSaving(false);
    }
  };
  const set = (key) => (event) => setDraft({ ...shown, [key]: event.target.value === "" ? "" : Number(event.target.value) });
  return <Section title="Reply times" note="Used for Overdue, Follow up and Reports.">
    <Panel className="etf-times">
      <label className="etf-label" htmlFor="etf-reply-hours">A client's email is overdue after
        <span className="etf-inline"><input id="etf-reply-hours" type="number" min={1} max={168} className="etf-control etf-control--number" value={shown.replyHours} onChange={set("replyHours")} /> hours</span></label>
      <label className="etf-label" htmlFor="etf-follow-days">Follow up when a client hasn't answered us for
        <span className="etf-inline"><input id="etf-follow-days" type="number" min={1} max={30} className="etf-control etf-control--number" value={shown.followUpDays} onChange={set("followUpDays")} /> days</span></label>
      {dirty && <div className="etf-times__foot">
        <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setDraft(null)} disabled={saving}>Discard</button>
        <button type="button" className="dashboard-action dashboard-action--primary" onClick={save} disabled={saving}>Save times</button>
      </div>}
    </Panel>
  </Section>;
}
