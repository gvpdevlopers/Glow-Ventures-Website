import { isVisiblePlatform } from "../../config/platforms";
import { useCallback, useEffect, useState } from "react";
import API from "../../services/api";
import ConfirmDialog from "../../components/ConfirmDialog";
import AddAccountForm from "../../components/employee/AddAccountForm";
import BulkPasteAccounts from "../../components/employee/BulkPasteAccounts";

export default function MyAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState(null);
  const fetchAccounts = useCallback(async () => {
    try { setLoading(true); setError(""); const res = await API.get("/platform-accounts/me"); setAccounts(res.data.filter(account => isVisiblePlatform(account.platform))); }
    catch { setError("Unable to load accounts. Please retry."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { fetchAccounts(); }, [fetchAccounts]);
  const toggleStatus = async (account) => {
    const status = account.status === "active" ? "not_active" : "active";
    setBusy(account._id); setError(""); setMessage("");
    try { await API.put(`/platform-accounts/me/${account._id}`, { status }); setMessage(`Account ${status === "active" ? "activated" : "deactivated"}.`); await fetchAccounts(); }
    catch { setError("Unable to update the account status. Please retry."); }
    finally { setBusy(null); }
  };
  const deleteAccount = async () => {
    setError(""); setMessage("");
    try { await API.delete(`/platform-accounts/me/${deleting._id}`); setMessage("Account deleted."); await fetchAccounts(); }
    catch { setError("Unable to delete the account. Please retry."); }
  };
  return <div className="space-y-6">
    {deleting && <ConfirmDialog title="Delete account?" description={`Remove ${deleting.username || "this account"} from My Accounts? This cannot be undone.`} onClose={() => setDeleting(null)} onConfirm={deleteAccount} />}
    <AddAccountForm refresh={fetchAccounts} />
    <BulkPasteAccounts refresh={fetchAccounts} />
    <div className="bg-white dark:bg-gray-800 p-4 rounded shadow">
      <h2 className="text-lg font-bold mb-3 dark:text-white">My Platform Accounts</h2>
      {error && <p className="employee-inline-error" role="alert">{error} <button type="button" className="underline" onClick={fetchAccounts}>Retry loading</button></p>}
      {message && <p role="status" className="employee-inline-success">{message}</p>}
      {loading ? <p role="status">Loading accounts...</p> : !error && <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b dark:text-white"><th>Platform</th><th>Username</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>
        {accounts.map(account => <tr key={account._id} className="border-b dark:text-gray-300"><td className="capitalize">{account.platform}</td><td>{account.username}</td><td><span className={account.status === "active" ? "text-green-600" : "text-red-600"}>{account.status === "active" ? "Active" : "Inactive"}</span></td><td><div className="employee-account-actions justify-end"><button type="button" disabled={busy === account._id} onClick={() => toggleStatus(account)}>{busy === account._id ? "Saving..." : account.status === "active" ? "Deactivate" : "Activate"}</button><button type="button" className="employee-account-delete" onClick={() => setDeleting(account)}>Delete</button></div></td></tr>)}
        {!accounts.length && <tr><td colSpan="4" className="text-center py-4">No accounts added yet.</td></tr>}
      </tbody></table></div>}
    </div>
  </div>;
}
