import { Fragment, useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import API from "../services/api";
import StatusSelect from "../components/StatusSelect";
import QuoraBulkActions from "../components/QuoraBulkActions";
import { useAuth } from "../contexts/AuthContext";

function ProfileLink({ url }) {
  let href = "";
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") href = parsed.href;
  } catch { /* A missing or invalid link cannot be opened. */ }
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className="employee-account-link">Open profile ↗</a> : <span>—</span>;
}

export default function QuoraArchive() {
  // View-only people can't archive, restore or delete, so they get no selection.
  const { canEdit } = useAuth();
  const [accounts, setAccounts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState("");
  const [state, setState] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
  return <div className="account-sheet-page space-y-6">
    <div className="quora-archive-heading"><div><h2 className="text-2xl font-bold">Quora account archive</h2><p>Reference all current and archived Quora accounts. Moving a User ID affects both profiles.</p></div><button className="employee-account-refresh" type="button" disabled={loading} onClick={fetchAccounts}><RefreshCw size={16} /> Refresh</button></div>
    {error && <p role="alert" className="employee-inline-error">{error} <button type="button" onClick={fetchAccounts}>Retry</button></p>}
    <div className="quora-archive-filters"><input aria-label="Search Quora archive" placeholder="Search User ID, name or email..." value={search} onChange={event => setSearch(event.target.value)} /><StatusSelect aria-label="Filter archive by state" value={state} onChange={event => setState(event.target.value)}><option value="all">All accounts</option><option value="active">Active</option><option value="archived">Archived</option></StatusSelect><span>{filtered.length} of {accounts.length} User IDs</span></div>
    {canEdit && <QuoraBulkActions selected={selected} onClear={() => setSelectedIds([])} onCompleted={fetchAccounts} showRestore />}
    <p className="employee-claim-note">Active accounts also appear in Quora Accounts. Archived accounts are kept for reference and excluded from verification.</p>
    <div className="overflow-x-auto employee-sheet-scroll" role="region" aria-label="Quora archive table" tabIndex={0}><table className="quora-profile-table text-sm"><thead><tr><th>{canEdit && <input type="checkbox" aria-label="Select all visible User IDs" checked={allSelected} disabled={!filtered.length} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, ...filtered.map(account => account._id)])] : old.filter(id => !filtered.some(account => account._id === id)))} />}</th><th>User ID</th><th>State</th><th>Name</th><th>Email</th><th>Password</th><th>Profile</th><th>Archived on</th><th>Reason</th></tr></thead><tbody>
      {loading || !filtered.length ? <tr><td colSpan="9" className="py-6 text-center">{loading ? "Loading accounts..." : "No accounts match your filters."}</td></tr> : filtered.map(account => {
        const profiles = [1, ...((account.name2 || account.email2 || account.password2 || account.profileUrl2) ? [2] : [])];
        return <Fragment key={account._id}>{profiles.map((number, index) => <tr key={number}>
          {index === 0 && <><td rowSpan={profiles.length}>{canEdit && <input type="checkbox" aria-label={`Select User ID ${account.userId} and both profiles`} checked={selectedIds.includes(account._id)} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, account._id])] : old.filter(id => id !== account._id))} />}</td><td rowSpan={profiles.length} className="quora-user-id">{account.userId}</td><td rowSpan={profiles.length}><span className={`quora-archive-state ${account.archivedAt ? "is-archived" : "is-active"}`}>{account.archivedAt ? "Archived" : "Active"}</span></td></>}
          <td className="quora-name">{account[`name${number}`] || "—"}</td><td className="quora-email">{account[`email${number}`] || "—"}</td><td className="quora-password">{account[`password${number}`] || "—"}</td><td className="quora-link"><ProfileLink url={number === 1 ? account.profileUrl : account.profileUrl2} /></td>
          {index === 0 && <><td rowSpan={profiles.length}>{account.archivedAt ? new Date(account.archivedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"}</td><td rowSpan={profiles.length}>{account.archiveReason || "—"}</td></>}
        </tr>)}</Fragment>;
      })}
    </tbody></table></div>
  </div>;
}
