import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Inbox, PenSquare, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import useAsyncResource from "../../hooks/useAsyncResource";
import { EmptyState, LoadProblem, PageHeader, Panel, Segmented, SkeletonRows, StatusDot } from "../../components/dash";
import { ListSearch } from "../../components/dash/list";
import { useAuth } from "../../context/authSessionContext";
import { hasModule } from "../../utils/hubAccess";
import etfService from "./etfService";
import Compose from "./Compose";
import { mailTime, reason, who } from "./shared";

const VIEWS = [
  { key: "needs_reply", label: "Needs reply", count: "needsReply" },
  { key: "overdue", label: "Overdue", count: "overdue" },
  { key: "follow_up", label: "Follow up", count: "followUp" },
  { key: "mine", label: "Mine", count: "mine" },
  { key: "all", label: "All mail" },
];
const EMPTY = {
  needs_reply: ["No client is waiting for a reply", "New client replies from every mailbox show here within a couple of minutes."],
  overdue: ["Nothing is overdue", "Client emails waiting longer than the reply time show here."],
  follow_up: ["Nobody to follow up with", "Emails we sent that a client hasn't answered for a few days show here."],
  mine: ["Nothing is with you", "Conversations given to you show here."],
  all: ["No mail yet", "Mail from the last 30 days shows here once the mailboxes are checked."],
};

// Every mailbox's conversations in one list. "Needs reply" is a conversation whose last
// message came from a client (outside our domains) and that nobody has answered or marked done.
export default function Replies() {
  const { user } = useAuth();
  const canSend = hasModule(user, "etf", "edit");
  const canSync = hasModule(user, "etf", "manage");
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some((entry) => entry.key === params.get("view")) ? params.get("view") : "needs_reply";
  const setView = (next) => setParams((current) => { const copy = new URLSearchParams(current); if (next === "needs_reply") copy.delete("view"); else copy.set("view", next); return copy; }, { replace: true });
  const [mailbox, setMailbox] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [composing, setComposing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  // Older pages, kept only while they follow the first page they were loaded after.
  const [more, setMore] = useState({ after: null, rows: [], loading: false, done: false });
  useEffect(() => { const timer = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(timer); }, [search]);

  const status = useAsyncResource(useCallback(() => etfService.status(), []), { errorMessage: "Couldn't open ETF." });
  const load = useCallback(() => etfService.listThreads({ view, mailbox: mailbox || undefined, q: q || undefined }), [view, mailbox, q]);
  const list = useAsyncResource(load, { errorMessage: "Couldn't load the conversations." });
  // New mail arrives on the server every couple of minutes: look again every minute while the tab is open.
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === "visible") { list.reload(); status.reload(); } }, 60000);
    return () => clearInterval(timer);
  }, [list, status]);

  const rows = useMemo(() => [...(list.data?.threads || []), ...(more.after === list.data ? more.rows : [])], [list.data, more]);
  const hasMore = more.after === list.data && more.rows.length ? !more.done : Boolean(list.data?.more);
  const loadMore = async () => {
    const last = rows[rows.length - 1];
    const after = list.data;
    setMore((current) => ({ ...current, after, rows: current.after === after ? current.rows : [], loading: true }));
    try {
      const page = await etfService.listThreads({ view, mailbox: mailbox || undefined, q: q || undefined, before: last.lastMessageAt });
      setMore((current) => ({ after, rows: [...current.rows, ...page.threads], loading: false, done: !page.more }));
    } catch (error) {
      toast.error(reason(error, "Couldn't load more."));
      setMore((current) => ({ ...current, loading: false }));
    }
  };
  const syncNow = async () => {
    setSyncing(true);
    try {
      const result = await etfService.syncNow();
      if (result.failed) toast.error(`${result.synced} mailboxes checked, ${result.failed} couldn't be. See Email accounts.`);
      else toast.success(`All ${result.synced} mailboxes checked.`);
      list.reload(); status.reload();
    } catch (error) {
      toast.error(reason(error, "Couldn't check the mailboxes. Try again."));
    } finally {
      setSyncing(false);
    }
  };

  const info = status.data;
  if (status.error && !info) return <LoadProblem page title="ETF can't open" reason={status.error} onRetry={status.reload} />;
  const actions = <>
    {canSync && info?.configured && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={syncNow} disabled={syncing}>
      <RefreshCw size={15} aria-hidden="true" className={syncing ? "animate-spin" : undefined} />{syncing ? "Checking…" : "Check now"}</button>}
    {canSend && <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setComposing(true)} disabled={!info?.mailboxes?.length}>
      <PenSquare size={15} aria-hidden="true" />New email</button>}
  </>;

  return <div className="etf-replies">
    <PageHeader title="Replies" actions={actions} />
    {info && !info.configured && <Panel><EmptyState icon={Inbox} title="Mail isn't connected yet"
      description={canSync ? "Connect Google and add the team's mailboxes under Email accounts. Client replies show here once they're checked."
        : "An admin is connecting the team's mailboxes. Client replies will show here once that's done."}
      action={canSync ? <Link className="dashboard-action dashboard-action--secondary" to="/m/etf/accounts">Open Email accounts</Link> : null} /></Panel>}
    {info?.configured && <>
      <div className="etf-bar">
        <Segmented label="Show" value={view} onChange={setView} options={VIEWS.map((entry) => ({ value: entry.key,
          label: <>{entry.label}{entry.count && info[entry.count] ? <span className="dash-segmented__count">{info[entry.count]}</span> : null}</> }))} />
        <select className="etf-control etf-control--inline" aria-label="Mailbox" value={mailbox} onChange={(event) => setMailbox(event.target.value)}>
          <option value="">All mailboxes</option>
          {info.mailboxes.map((box) => <option key={box.id} value={box.id}>{box.email}</option>)}
        </select>
        <ListSearch value={search} onChange={setSearch} label="Search conversations" placeholder="Search client, subject or mailbox" />
      </div>
      {info.syncProblems > 0 && canSync && <p className="etf-note">{info.syncProblems} {info.syncProblems === 1 ? "mailbox" : "mailboxes"} couldn't be checked. <Link to="/m/etf/accounts">See why</Link></p>}
      <Panel>
        {list.error && !list.data ? <LoadProblem title="Couldn't load the conversations" reason={list.error} onRetry={list.reload} />
          : !list.data ? <SkeletonRows rows={6} label="Loading conversations" />
          : !rows.length ? <EmptyState icon={Inbox} title={q ? "Nothing matches this search" : EMPTY[view][0]}
            description={q ? "Try a client's name, an address or part of the subject." : EMPTY[view][1]} />
          : <ul className="etf-list">{rows.map((thread) => <li key={thread.id}>
            <Link to={`/m/etf/t/${thread.id}`} className="etf-row" data-unread={thread.unread || undefined}>
              <span className="etf-row__who">{who(thread.needsReply ? thread.client || thread.lastFrom : thread.lastFrom)}
                {thread.messageCount > 1 && <span className="etf-row__count">{thread.messageCount}</span>}</span>
              <span className="etf-row__main"><span className="etf-row__subject">{thread.subject}</span>
                <span className="etf-row__snippet">{thread.snippet}</span></span>
              <span className="etf-row__box">{thread.overdue ? <StatusDot tone="warning">Over {info.settings?.replyHours || 24} h</StatusDot>
                : thread.assignee ? <>With {thread.assignee.name}</> : thread.mailbox}</span>
              <time className="etf-row__time" dateTime={thread.lastMessageAt}>{mailTime(thread.lastMessageAt)}</time>
            </Link>
          </li>)}</ul>}
      </Panel>
      {hasMore && <div className="etf-more"><button type="button" className="dashboard-action dashboard-action--secondary" onClick={loadMore} disabled={more.loading}>
        {more.loading ? "Loading…" : "Show older"}</button></div>}
    </>}
    <Compose open={composing} onClose={() => setComposing(false)} mailboxes={info?.mailboxes || []} onSent={() => list.reload()} />
  </div>;
}
