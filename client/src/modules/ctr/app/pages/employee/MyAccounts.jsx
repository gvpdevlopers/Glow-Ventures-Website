// "My accounts": the platform profiles a person uses for their own work, apart
// from the shared team accounts. Add one, paste many, switch them on and off.
// No passwords are kept here.
import { useCallback, useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { BHW_ENABLED, isVisiblePlatform } from "../../config/platforms";
import API from "../../services/api";
import ConfirmDialog from "../../components/ConfirmDialog";
import { Notice, PageHead, PlatformBadge, RefreshButton } from "../../components/ui";
import { SubTabs } from "../../components/v2";
import { PLATFORM_NAMES, errorText, formatDate } from "../../utils/format";
import { SkeletonLine, SkeletonTable } from "../../../../../components/dash/Skeleton";

const PLATFORMS = ["instagram", "reddit", "quora", ...(BHW_ENABLED ? ["bhw"] : [])];
const MAX_ROWS = 200;
const isLink = (value) => { try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; } };

function check({ platform, username, profileLink }) {
  const errors = {};
  if (!PLATFORMS.includes(platform)) errors.platform = `Platform must be one of ${PLATFORMS.map((key) => PLATFORM_NAMES[key]).join(", ")}.`;
  if (!username) errors.username = "Username is required.";
  else if (username.length > 120) errors.username = "Username can be at most 120 characters.";
  if (!profileLink) errors.profileLink = "Profile link is required.";
  else if (!isLink(profileLink)) errors.profileLink = "Profile link must be a full link starting with https://";
  return errors;
}

export default function MyAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [listNotice, setListNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState({ platform: "instagram", username: "", profileLink: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [addNotice, setAddNotice] = useState(null);
  const [bulkText, setBulkText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try { const { data } = await API.get("/platform-accounts/me"); setAccounts((data || []).filter((account) => isVisiblePlatform(account.platform))); }
    catch (error) { setLoadError(errorText(error, "Could not load your accounts. Try again.")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const addOne = async (event) => {
    event.preventDefault();
    const values = { platform: form.platform, username: form.username.trim(), profileLink: form.profileLink.trim() };
    const errors = check(values);
    setFieldErrors(errors); setAddNotice(null);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      await API.post("/platform-accounts", { ...values, status: "active" });
      setForm((old) => ({ ...old, username: "", profileLink: "" }));
      setAddNotice({ tone: "success", text: `Added ${values.username} (${PLATFORM_NAMES[values.platform]}).` });
      await load();
    } catch (error) {
      setAddNotice({ tone: "error", text: errorText(error, "Could not add the account. Check the details and try again.") });
    } finally { setSaving(false); }
  };

  const addMany = async () => {
    const rows = bulkText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    setBulkResult(null);
    if (!rows.length) { setBulkResult({ tone: "error", text: "Paste at least one row first." }); return; }
    if (rows.length > MAX_ROWS) { setBulkResult({ tone: "error", text: `Paste at most ${MAX_ROWS} rows at a time.` }); return; }
    setBulkBusy(true);
    const failed = []; const problems = []; let added = 0;
    for (const [index, line] of rows.entries()) {
      const cells = (line.includes("\t") ? line.split("\t") : line.split(",")).map((cell) => cell.trim());
      const values = { platform: (cells[0] || "").toLowerCase(), username: cells[1] || "", profileLink: cells[2] || "" };
      const errors = cells.length > 3 ? { columns: "has more than 3 columns." } : check(values);
      if (Object.keys(errors).length) { failed.push(line); problems.push(`Row ${index + 1}: ${Object.values(errors).join(" ")}`); continue; }
      try { await API.post("/platform-accounts", { ...values, status: "active" }); added += 1; }
      catch (error) { failed.push(line); problems.push(`Row ${index + 1}: ${errorText(error, "could not be confirmed. Check your list before you try it again.")}`); }
    }
    setBulkText(failed.join("\n"));
    setBulkResult({ tone: failed.length ? (added ? "warning" : "error") : "success", added, problems });
    setBulkBusy(false);
    if (added) await load();
  };

  const toggle = async (account) => {
    const status = account.status === "active" ? "not_active" : "active";
    setBusy(account._id); setListNotice(null);
    try {
      await API.put(`/platform-accounts/me/${account._id}`, { status });
      setAccounts((old) => old.map((item) => (item._id === account._id ? { ...item, status } : item)));
      setListNotice({ tone: "success", text: `${account.username} is now ${status === "active" ? "active" : "inactive"}.` });
    } catch (error) {
      setListNotice({ tone: "error", text: errorText(error, "Could not change the status. Try again.") });
    } finally { setBusy(null); }
  };

  const remove = async () => {
    setListNotice(null);
    try {
      await API.delete(`/platform-accounts/me/${deleting._id}`);
      setListNotice({ tone: "success", text: `Deleted ${deleting.username}.` });
      await load();
    } catch (error) {
      setListNotice({ tone: "error", text: errorText(error, "Could not delete the account. Try again.") });
    }
  };

  const field = (key, label, hint) => <div className="ctr-field">
    <label htmlFor={`my-${key}`}>{label}</label>
    <input id={`my-${key}`} value={form[key]} autoComplete="off" aria-invalid={Boolean(fieldErrors[key]) || undefined}
      aria-describedby={[hint && `my-${key}-hint`, fieldErrors[key] && `my-${key}-error`].filter(Boolean).join(" ") || undefined}
      onChange={(event) => { setForm((old) => ({ ...old, [key]: event.target.value })); setFieldErrors((old) => ({ ...old, [key]: "" })); }} />
    {hint && <span id={`my-${key}-hint`} className="ctr-field-hint">{hint}</span>}
    {fieldErrors[key] && <span id={`my-${key}-error`} className="ctr-field-error">{fieldErrors[key]}</span>}
  </div>;

  return <div className="v2-page ctr-page">
    <SubTabs group="accounts" label="Account pages" />
    {deleting && <ConfirmDialog title="Delete this account?" description={`${deleting.username} (${PLATFORM_NAMES[deleting.platform] || deleting.platform}) will be removed from My accounts. This cannot be undone.`} onClose={() => setDeleting(null)} onConfirm={remove} />}
    <PageHead title="My accounts" description="Platform accounts you use for your own work, apart from the shared team accounts. No passwords are kept here.">
      <RefreshButton onClick={load} busy={loading} />
    </PageHead>

    <div className="ctr-grid-2">
      <section className="ctr-card" aria-labelledby="my-add-one">
        <div className="ctr-card-head"><div><h2 id="my-add-one">Add an account</h2></div></div>
        <form onSubmit={addOne} noValidate>
          <div className="ctr-segmented" role="group" aria-label="Platform">
            {PLATFORMS.map((key) => <button key={key} type="button" aria-pressed={form.platform === key} onClick={() => setForm((old) => ({ ...old, platform: key }))}>{PLATFORM_NAMES[key]}</button>)}
          </div>
          <div className="ctr-form-grid ctr-after">
            {field("username", "Username")}
            {field("profileLink", "Profile link", "The full link, starting with https://")}
          </div>
          <div className="ctr-form-actions"><button type="submit" className="ctr-btn ctr-btn-primary" disabled={saving}>{saving ? "Adding…" : "Add account"}</button></div>
        </form>
        {addNotice && <div className="ctr-after"><Notice tone={addNotice.tone}>{addNotice.text}</Notice></div>}
      </section>

      <section className="ctr-card" aria-labelledby="my-add-many">
        <div className="ctr-card-head"><div><h2 id="my-add-many">Paste many</h2><p>One account per line: platform, username and profile link. Copy the cells from a spreadsheet, or separate them with commas.</p></div></div>
        <div className="ctr-field">
          <label htmlFor="my-bulk">Rows</label>
          <textarea id="my-bulk" value={bulkText} onChange={(event) => setBulkText(event.target.value)} spellCheck={false} placeholder="instagram, your.username, https://www.instagram.com/your.username/" />
        </div>
        <div className="ctr-form-actions"><button type="button" className="ctr-btn" onClick={addMany} disabled={bulkBusy}>{bulkBusy ? "Adding…" : "Add rows"}</button></div>
        {bulkResult && <div className="ctr-after">
          <Notice tone={bulkResult.tone}>{bulkResult.text || `${bulkResult.added} added${bulkResult.problems.length ? `; ${bulkResult.problems.length} not added. Those rows are still in the box.` : "."}`}</Notice>
          {bulkResult.problems?.length > 0 && <ul className="ctr-results-list">{bulkResult.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
        </div>}
      </section>
    </div>

    {loadError && <Notice onRetry={load}>{loadError}</Notice>}
    {listNotice && <Notice tone={listNotice.tone}>{listNotice.text}</Notice>}
    <section className="ctr-card" aria-labelledby="my-list">
      <div className="ctr-card-head"><div><h2 id="my-list">Your accounts</h2><p>{loading ? <SkeletonLine label="Loading" width="10rem" /> : `${accounts.length} account${accounts.length === 1 ? "" : "s"}, ${accounts.filter((account) => account.status === "active").length} active.`}</p></div></div>
      {loading && !accounts.length ? <SkeletonTable bare rows={5} columns={4} label="Loading your accounts" />
        : !accounts.length ? <p className="ctr-empty">{loadError ? "Your accounts could not be loaded." : "No accounts yet. Add your first one above."}</p>
        : <div className="ctr-table-scroll"><table className="ctr-table">
          <thead><tr><th scope="col">Platform</th><th scope="col">Username</th><th scope="col">Profile</th><th scope="col">Status</th><th scope="col">Added</th><th scope="col" className="ctr-num">Actions</th></tr></thead>
          <tbody>{accounts.map((account) => <tr key={account._id}>
            <td><PlatformBadge platform={account.platform} /></td>
            <th scope="row">{account.username}</th>
            <td>{isLink(account.profileLink) ? <a href={account.profileLink} target="_blank" rel="noreferrer noopener">Open profile<span className="sr-only"> of {account.username} (opens in a new tab)</span></a> : "—"}</td>
            <td><span className={`ctr-result ${account.status === "active" ? "ctr-result-done" : "ctr-result-inactive"}`}>{account.status === "active" ? "Active" : "Inactive"}</span></td>
            <td className="ctr-nowrap">{formatDate(account.createdAt)}</td>
            <td className="ctr-num"><span className="ctr-row-actions">
              <button type="button" className="ctr-btn ctr-btn-small" disabled={busy === account._id} onClick={() => toggle(account)}>{busy === account._id ? "Saving…" : account.status === "active" ? "Deactivate" : "Activate"}<span className="sr-only"> {account.username}</span></button>
              <button type="button" className="ctr-btn ctr-btn-small ctr-btn-danger" onClick={() => setDeleting(account)}><Trash2 size={14} aria-hidden="true" /> Delete<span className="sr-only"> {account.username}</span></button>
            </span></td>
          </tr>)}</tbody>
        </table></div>}
    </section>
  </div>;
}
