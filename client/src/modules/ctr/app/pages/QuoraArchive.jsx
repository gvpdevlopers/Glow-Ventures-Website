import { Fragment, useCallback, useEffect, useState } from "react";
import { Archive, CalendarDays, Hash, KeyRound, Link2, Mail, Search, UserRound } from "lucide-react";
import API from "../services/api";
import StatusSelect from "../components/StatusSelect";
import QuoraBulkActions from "../components/QuoraBulkActions";
import { useAuth } from "../contexts/AuthContext";
import { Notice, RefreshButton } from "../components/ui";
import { Card, Detail, DetailRow, Initials, Pill, StatStrip } from "../components/v2";
import { formatDate } from "../utils/format";
import { SkeletonTableRows, SkeletonText } from "../../../../components/dash/Skeleton";

function ProfileLink({ url }) {
  let href = "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") href = parsed.href;
  } catch { /* A missing or invalid link cannot be opened. */ }
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className="v2-link">Open profile</a> : <span className="v2-muted">—</span>;
}

export default function QuoraArchive() {
  // View-only people can't archive, restore or delete, so they get no selection.
  const { canEdit, isAdmin } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);
  const fetchAccounts = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data } = await API.get("/quora-accounts/archive");
      if (!Array.isArray(data)) throw new Error("Invalid response");
      setAccounts(data); setSelectedIds([]);
    } catch { setError("Unable to load the Quora archive. Please try again."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);
  const filtered = accounts.filter(account => {
    const matchState = state === "all" || (state === "archived" ? !!account.archivedAt : !account.archivedAt);
    const query = search.trim().toLowerCase();
    return matchState && ["userId", "name1", "name2", "email1", "email2"].some(key => String(account[key] || "").toLowerCase().includes(query));
  }).sort((a, b) => String(a.userId ?? "").localeCompare(String(b.userId ?? ""), undefined, { numeric: true, sensitivity: "base" }));
  const selected = accounts.filter(account => selectedIds.includes(account._id));
  const allSelected = filtered.length > 0 && filtered.every(account => selectedIds.includes(account._id));
  const archivedCount = accounts.filter((account) => account.archivedAt).length;
  const current = filtered.find((account) => account._id === picked) || filtered[0] || null;
  const profilesOf = (account) => [1, ...((account.name2 || account.email2 || account.password2 || account.profileUrl2) ? [2] : [])];
  const nameOf = (account) => account.name1 || account.email1 || `User ID ${account.userId}`;
  const colSpan = canEdit ? 5 : 4;
  return <div className="v2-page account-sheet-page">
    <h1 className="sr-only">Archive</h1>
    <div className="v2-head">
      <p className="v2-head__line">Every current and archived Quora account in one place. Archiving or restoring a User ID moves both of its profiles. Archived accounts are kept for reference and left out of verification.</p>
      <div className="v2-head__actions"><RefreshButton onClick={fetchAccounts} busy={loading} /></div>
    </div>
    {error && <Notice onRetry={fetchAccounts}>{error}</Notice>}
    <StatStrip label="Quora archive" items={[
      { value: loading ? "—" : accounts.length, label: accounts.length === 1 ? "User ID" : "User IDs" },
      { value: loading ? "—" : accounts.length - archivedCount, label: "active", tone: "good" },
      { value: loading ? "—" : archivedCount, label: "archived" },
    ]} />
    <div className="v2-split">
      <Card flush>
        <div className="v2-toolbar">
          <label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search Quora archive</span><input placeholder="Search User ID, name or email" value={search} onChange={event => setSearch(event.target.value)} /></label>
          <StatusSelect aria-label="Filter archive by state" value={state} onChange={event => setState(event.target.value)}><option value="all">All accounts</option><option value="active">Active</option><option value="archived">Archived</option></StatusSelect>
          <span className="v2-toolbar__count">{filtered.length} of {accounts.length} User IDs</span>
        </div>
        {canEdit && selected.length > 0 && <div className="v2-toolbar"><QuoraBulkActions selected={selected} onClear={() => setSelectedIds([])} onCompleted={fetchAccounts} showRestore canDelete={isAdmin} /></div>}
        <div className="v2-table-wrap" role="region" aria-label="Quora archive table" tabIndex={0}>
          <table className="v2-table">
            <thead><tr>
              {canEdit && <th scope="col" className="v2-check"><input type="checkbox" className="dash-check" aria-label="Select all visible User IDs" checked={allSelected} disabled={!filtered.length} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, ...filtered.map(account => account._id)])] : old.filter(id => !filtered.some(account => account._id === id)))} /></th>}
              <th scope="col">Record</th><th scope="col">User ID</th><th scope="col">Archived on</th><th scope="col">State</th>
            </tr></thead>
            <tbody>
              {loading ? <SkeletonTableRows rows={6} columns={colSpan} label="Loading accounts" />
                : !filtered.length ? <tr><td colSpan={colSpan} className="v2-empty">{search || state !== "all" ? "No accounts match these filters." : "No Quora accounts yet."}</td></tr>
                : filtered.map((account) => {
                  const chosen = current?._id === account._id;
                  return <tr key={account._id} data-selectable="" data-selected={chosen || undefined} onClick={(event) => { if (!event.target.closest("button, a, input")) setPicked(account._id); }}>
                    {canEdit && <td className="v2-check"><input type="checkbox" className="dash-check" aria-label={`Select User ID ${account.userId} and both profiles`} checked={selectedIds.includes(account._id)} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, account._id])] : old.filter(id => id !== account._id))} /></td>}
                    <td><button type="button" className="v2-row-pick" aria-pressed={chosen} onClick={() => setPicked(account._id)}><Initials name={nameOf(account)} /><span className="v2-cell-main"><span><strong>{nameOf(account)}</strong><small>Quora · {profilesOf(account).length === 2 ? "2 profiles" : "1 profile"}</small></span></span></button></td>
                    <td>{account.userId}</td>
                    <td>{account.archivedAt ? formatDate(account.archivedAt) : <span className="v2-muted">—</span>}</td>
                    <td>{account.archivedAt ? <Pill dot>Archived</Pill> : <span className="v2-muted">Active</span>}</td>
                  </tr>;
                })}
            </tbody>
          </table>
        </div>
      </Card>
      {current ? <Detail mark={<Initials name={nameOf(current)} />} title={nameOf(current)} subtitle={`Quora account · ${current.archivedAt ? "Archived" : "Active"}`}>
        <DetailRow icon={Hash} label="User ID">{current.userId}</DetailRow>
        {profilesOf(current).map((number) => <Fragment key={number}>
          <DetailRow icon={UserRound} label={`Profile ${number}`}>{current[`name${number}`] || "—"}</DetailRow>
          <DetailRow icon={Mail} label="Email">{current[`email${number}`] || "—"}</DetailRow>
          <DetailRow icon={KeyRound} label="Password">{current[`password${number}`] || "—"}</DetailRow>
          <DetailRow icon={Link2} label="Profile link"><ProfileLink url={number === 1 ? current.profileUrl : current.profileUrl2} /></DetailRow>
        </Fragment>)}
        <DetailRow icon={CalendarDays} label="Archived on">{current.archivedAt ? formatDate(current.archivedAt) : "Not archived"}</DetailRow>
        <DetailRow icon={Archive} label="Reason">{current.archiveReason || "—"}</DetailRow>
      </Detail> : <aside className="v2-detail">{loading ? <SkeletonText lines={5} label="Loading" /> : <p className="v2-empty">Choose an account to see its details.</p>}</aside>}
    </div>
  </div>;
}
