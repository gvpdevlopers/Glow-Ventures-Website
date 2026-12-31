import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import API from "../../services/api";
import StatusSelect from "../StatusSelect";
import { validateAccount } from "../../utils/accountValidation";
import { REDDIT_CTR_ENABLED } from "../../config/platforms";
import QuoraBulkActions from "../QuoraBulkActions";
import { useAuth } from "../../contexts/AuthContext";
import { countQuoraProfiles, getQuoraProfiles, hasUnmarkedWorkingQuoraProfile } from "../../utils/quoraProfiles";
import { Notice, RefreshButton } from "../ui";
import { AccountStatus, Card, Pill, StatStrip, StatusField, SubTabs } from "../v2";
import { useSheetScroll } from "../../utils/sheetScroll";
import { downloadFile, formatDate, formatTime } from "../../utils/format";
import { SkeletonLine, SkeletonTableRows } from "../../../../../components/dash/Skeleton";

// Who may do what (the server checks the same): everyone with edit access adds,
// edits, marks and changes status; a mark is undone by whoever made it or a
// manager; deleting and exporting (the file holds every password) are for managers.
const DESCRIPTIONS = {
  instagram: "The team's shared Instagram accounts. Mark an account when you have done today's CTR work on it.",
  reddit: "The team's shared Reddit accounts, two users each. Mark an account when you have done today's CTR work on it.",
  quora: "The team's shared Quora accounts, with up to two profiles per User ID. Mark each profile when its CTR work is done.",
};

const DETAILS = {
  instagram: { name: "Instagram", fields: [["userId", "User ID"], ["name", "Name"], ["username", "Username"], ["password", "Password"], ["link", "Profile link"]] },
  reddit: { name: "Reddit", fields: [["userId", "User ID"], ["name1", "Name 1"], ["email1", "Email 1"], ["password1", "Password 1"], ["name2", "Name 2"], ["email2", "Email 2"], ["password2", "Password 2"]] },
  quora: { name: "Quora", fields: [["userId", "User ID"], ["name1", "Name 1"], ["email1", "Email 1"], ["password1", "Password 1"], ["name2", "Name 2"], ["email2", "Email 2"], ["password2", "Password 2"], ["profileUrl", "Public profile URL 1"], ["profileUrl2", "Public profile URL 2"]] },
};

function UndoClaimDialog({ claim, accountId, profile, platform, onClose, onSaved }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);
  const undo = async () => {
    setBusy(true); setError("");
    try {
      await API.post("/ctr/undo-done", { claimId: claim._id, accountId, platform, ...(profile ? { profile } : {}) });
      await onSaved(); onClose();
    } catch (err) { setError(err.response?.data?.message || "Unable to undo this mark. Refresh and try again."); }
    finally { setBusy(false); }
  };
  return <dialog ref={dialog} className="reset-dialog" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="reset-dialog-header"><h2>Undo this mark?</h2><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button></div>
    <p>This removes today's mark for everyone, so the account shows as not marked again. It is only possible before verification has been tried.</p>
    {error && <p role="alert" className="reset-error">{error}</p>}
    <div className="reset-dialog-actions"><button type="button" onClick={onClose} disabled={busy}>Cancel</button><button type="button" onClick={undo} disabled={busy}>{busy ? "Please wait…" : "Undo mark"}</button></div>
  </dialog>;
}

function AccountDialog({ account, platform, mode, onClose, onSaved }) {
  const dialog = useRef(null);
  const fields = DETAILS[platform].fields;
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, account[key] || ""])));
  const [reset, setReset] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const profileChanged = platform === "quora" && values.profileUrl !== (account.profileUrl || "");
  const needsReset = (profileChanged && Boolean(account.baselineCapturedAt)) || (platform === "quora" && values.profileUrl2 !== (account.profileUrl2 || "") && Boolean(account.baseline2CapturedAt));
  useEffect(() => { dialog.current?.showModal(); }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (needsReset && !reset) { setError("Confirm that the existing baseline will be cleared."); return; }
    const changes = Object.fromEntries(fields.filter(([key]) => values[key] !== (account[key] || "")).map(([key]) => [key, values[key]]));
    if (mode === "edit" && !Object.keys(changes).length) { onClose(); return; }
    if (mode === "edit" || mode === "add") {
      const allErrors = validateAccount(platform, values);
      const changedErrors = mode === "add" ? allErrors : Object.fromEntries(Object.entries(allErrors).filter(([key]) => Object.hasOwn(changes, key)));
      if (Object.keys(changedErrors).length) { setFieldErrors(changedErrors); return; }
    }
    if (needsReset) changes.resetBaseline = true;
    setBusy(true); setError("");
    try {
      if (mode === "delete" && platform === "quora") await API.post("/quora-accounts/bulk", { action: "delete", ids: [account._id] });
      else if (mode === "delete") await API.delete(`/${platform}-accounts/${account._id}`);
      else if (mode === "add") await API.post(`/${platform}-accounts`, values);
      else await API.put(`/${platform}-accounts/${account._id}`, changes);
      onSaved(); onClose();
    } catch (err) { setError(err.response?.data?.message || `Unable to ${mode === "delete" ? "delete" : "save"} this account. Please try again.`); }
    finally { setBusy(false); }
  };
  return <dialog ref={dialog} className="reset-dialog employee-account-dialog" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <div className="reset-dialog-header"><span className="reset-dialog-icon">{mode === "delete" ? <Trash2 size={20} /> : <Pencil size={20} />}</span><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button></div>
      <h2>{mode === "delete" ? "Delete shared account?" : `${mode === "add" ? "Add" : "Edit"} ${DETAILS[platform].name} account`}</h2>
      {mode === "delete" ? <p>{platform === "quora" ? "This removes the whole User ID and both profiles from the active list and archive for the whole team. The record and history remain in the database, but are hidden from the application." : "This removes the account for the whole team. This action cannot be undone."}</p> : <>
        <p>{mode === "add" ? "Enter the first profile and optionally a second. Profile URLs are needed for verification." : "Changes are visible to everyone using this account."}</p>
        <div className="employee-account-fields">{fields.map(([key, label]) => <label key={key}>{label}<input value={values[key]} readOnly={mode === "add" && key === "userId"} onChange={(event) => { setValues((old) => ({ ...old, [key]: event.target.value })); setFieldErrors((old) => ({ ...old, [key]: "" })); }} aria-invalid={Boolean(fieldErrors[key])} autoComplete="off" />{fieldErrors[key] && <span className="reset-error" role="alert">{fieldErrors[key]}</span>}</label>)}</div>
        {needsReset && <label className="employee-baseline-confirm"><input type="checkbox" checked={reset} onChange={(event) => setReset(event.target.checked)} /> <span>Changing this profile clears its existing baseline. A new baseline must be captured before verification.</span></label>}
      </>}
      {error && <p role="alert" className="reset-error">{error}</p>}
      <div className="reset-dialog-actions"><button type="button" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "delete" ? "Delete account" : mode === "add" ? "Add account" : "Save changes"}</button></div>
    </form>
  </dialog>;
}

/** A value from the account with a copy button; secrets (passwords) stay hidden until shown. */
// "28 Dec" this year, "28 Dec 2025" otherwise, so the baseline note stays on one line.
const shortDate = (value) => { const d = new Date(value); if (Number.isNaN(d.getTime())) return formatDate(value); return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }), timeZone: "Asia/Kolkata" }); };

function CopyValue({ value, label, secret = false }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState("");
  if (value == null || value === "") return <span className="v2-muted">—</span>;
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(value)); setCopied("Copied"); }
    catch { setCopied("Copy failed"); }
    setTimeout(() => setCopied(""), 1800);
  };
  return <span className="v2-copy">
    <span className="v2-copy__text" data-secret={secret && !shown ? "" : undefined} title={secret && !shown ? undefined : String(value)}>{secret && !shown ? "••••••••" : value}</span>
    {secret && <button type="button" className="v2-icon-btn" onClick={() => setShown((was) => !was)} aria-label={`${shown ? "Hide" : "Show"} ${label}`} aria-pressed={shown}>{shown ? <EyeOff size={15} /> : <Eye size={15} />}</button>}
    <button type="button" className="v2-icon-btn" onClick={copy} aria-label={`Copy ${label}`}>{copied === "Copied" ? <Check size={15} /> : <Copy size={15} />}</button>
    <span className="v2-copy__done" role="status">{copied}</span>
  </span>;
}

function ProfileLink({ url, short = false }) {
  let href = "";
  try { const parsed = new URL(url); if (parsed.protocol === "https:" || parsed.protocol === "http:") href = parsed.href; } catch { /* shown as text */ }
  if (!url) return <span className="v2-muted">—</span>;
  if (!href) return <span>{url}</span>;
  return <a href={href} target="_blank" rel="noopener noreferrer" className="v2-link" title={href}>{short ? "Open profile" : href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}<ExternalLink size={14} aria-hidden="true" /></a>;
}

/** Today's mark for an account or profile: who marked it, Undo, or Mark done. */
function MarkCell({ claim, canEdit, canUndo, onUndo, onMark, disabled, busy, notWorking, loadingClaims, claimError, compact = false }) {
  if (claim) return <span className="v2-mark-cell">
    <Pill tone="good" dot>Marked</Pill>
    <small>By {claim.employeeId?.fullName || claim.employeeId?.username || "team member"}{(claim.markedDoneAt || claim.createdAt) && ` · ${formatTime(claim.markedDoneAt || claim.createdAt)}`}</small>
    {canEdit && canUndo && onUndo && <button type="button" className="v2-link v2-small" onClick={onUndo}>Undo mark</button>}
  </span>;
  if (!canEdit) return <span className="v2-muted">Not marked yet</span>;
  return <span className="v2-mark-cell">
    <button type="button" className={`v2-btn v2-btn--small${compact ? "" : " v2-btn--primary"}`} disabled={disabled} onClick={onMark}>{busy ? "Saving…" : "Mark done"}</button>
    {notWorking && <small>Account not working</small>}
    {loadingClaims && <small><SkeletonLine label="Loading today's marks" width="8rem" /></small>}
    {claimError && <small>Reload marks to continue</small>}
  </span>;
}

export default function EmployeeAccountManager({ platform }) {
  const config = DETAILS[platform];
  // View-only people (Glow Hub "view" level) see the lists without the controls that change them.
  const { canEdit, isAdmin, user } = useAuth();
  const area = isAdmin ? "/admin" : "/employee";
  const canUndo = (claim) => isAdmin || String(claim?.employeeId?._id || claim?.employeeId || "") === String(user?._id || "");
  const [exporting, setExporting] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [claims, setClaims] = useState({});
  const [loadingClaims, setLoadingClaims] = useState(true);
  const [claimError, setClaimError] = useState("");
  const [submitting, setSubmitting] = useState({});
  const [dialog, setDialog] = useState(null);
  const [undoDialog, setUndoDialog] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [capturing, setCapturing] = useState({});
  const [baselineMessages, setBaselineMessages] = useState({});
  const claimsEnabled = platform !== "reddit" || REDDIT_CTR_ENABLED;
  const sheet = useSheetScroll([loading, accounts, search, filter, platform, claimsEnabled]);

  const fetchAccounts = useCallback(async () => {
    setLoading(true); setError("");
    try { const { data } = await API.get(`/${platform}-accounts`); setAccounts(data || []); setSelectedIds([]); }
    catch { setError(`Unable to load ${config.name} accounts. Please try again.`); }
    finally { setLoading(false); }
  }, [platform, config.name]);
  const fetchClaims = useCallback(async () => {
    if (!claimsEnabled) { setLoadingClaims(false); return; }
    setLoadingClaims(true); setClaimError("");
    try {
      const { data } = await API.get(platform === "reddit" ? "/reddit/ctr/my-today" : "/ctr/today");
      if (!Array.isArray(data)) throw new Error("Invalid response");
      const next = {};
      for (const row of data) {
        if (platform !== "reddit" && row.platform !== platform) continue;
        const id = platform === "reddit" ? (row.redditAccountId?._id || row.redditAccountId) : row.accountId;
        const number = platform === "quora" ? /profile_([12])$/.exec(row.taskId || "")?.[1] : null;
        const key = platform === "quora" ? `${id}:${number || "legacy"}` : String(id);
        if (id && !next[key]) next[key] = row;
      }
      setClaims(next);
    } catch { setClaims({}); setClaimError("Unable to load today's CTR claims. Retry before marking an account."); }
    finally { setLoadingClaims(false); }
  }, [platform, claimsEnabled]);
  useEffect(() => { fetchAccounts(); fetchClaims(); }, [fetchAccounts, fetchClaims]);

  const markDone = async (id, profile = null) => {
    const key = profile ? `${id}:${profile}` : id;
    if (loadingClaims || claimError || claims[key] || submitting[key]) return;
    setSubmitting((old) => ({ ...old, [key]: true }));
    try {
      await API.post(platform === "reddit" ? "/reddit/ctr-done" : "/ctr/mark-done", platform === "reddit" ? { redditAccountId: id } : { accountId: id, platform, ...(profile ? { profile } : {}) });
      await fetchClaims();
    } catch (err) {
      if (err.response?.status === 409) await fetchClaims();
      else setClaimError("Unable to confirm that CTR was saved. Reload today's claims and try again.");
    } finally { setSubmitting((old) => ({ ...old, [key]: false })); }
  };
  const changeStatus = async (account, status) => {
    setError("");
    try { const { data } = await API.patch(`/${platform}-accounts/${account._id}/toggle`, { status }); setAccounts((old) => old.map((a) => a._id === account._id ? { ...a, status: data.status } : a)); }
    catch (err) { setError(err.response?.data?.message || "Unable to update status. Please try again."); }
  };
  const changeQuoraProfileStatus = async (account, profile, status) => {
    setError("");
    try { const { data } = await API.put(`/quora-accounts/${account._id}`, { [`profileStatus${profile}`]: status }); setAccounts(old => old.map(a => a._id === account._id ? data : a)); }
    catch (err) { setError(err.response?.data?.message || "Unable to update profile status."); }
  };
  const captureBaseline = async (account, profile = 1) => {
    if (capturing[account._id] || !(profile === 2 ? account.profileUrl2 : account.profileUrl)) return;
    setCapturing((old) => ({ ...old, [account._id]: true }));
    const messageKey = `${account._id}:${profile}`;
    setBaselineMessages((old) => ({ ...old, [messageKey]: null }));
    try {
      const { data } = await API.post(`/admin/quora-accounts/${account._id}/capture-baseline?profile=${profile}`, null, { timeout: 180000 });
      if (!data.success) throw new Error([data.message || "Baseline capture failed.", data.error].filter(Boolean).join(" "));
      setBaselineMessages((old) => ({ ...old, [messageKey]: { text: data.message || "Baseline captured.", error: false } }));
      await fetchAccounts();
    } catch (err) {
      const text = err.code === "ECONNABORTED" ? "The request timed out; capture may still finish. Refresh before retrying." : err.response?.data?.message || err.message || "Baseline capture failed.";
      setBaselineMessages((old) => ({ ...old, [messageKey]: { text, error: true } }));
    } finally { setCapturing((old) => ({ ...old, [account._id]: false })); }
  };
  const exportCSV = async () => {
    setError(""); setExporting(true);
    const problem = await downloadFile(`/${platform}-accounts/export/csv`, `${platform}_accounts.csv`, `Unable to export ${config.name} accounts. Please try again.`);
    setExporting(false);
    if (problem) setError(problem);
  };

  const filtered = accounts.filter((account) => {
    const matchesSearch = config.fields.some(([key]) => !key.toLowerCase().includes("password") && String(account[key] || "").toLowerCase().includes(search.toLowerCase()));
    const marked = platform === "quora" ? Boolean(claims[`${account._id}:legacy`]) || (Boolean(claims[`${account._id}:1`]) && (!(account.name2 || account.email2 || account.profileUrl2) || Boolean(claims[`${account._id}:2`]))) : Boolean(claims[account._id]);
    const missingBaseline = platform === "quora" && (!account.profileUrl || !account.baselineCapturedAt || [account.baselineFollowing, account.baselineAnswers, account.baselineQuestions].some(value => value == null) || (account.profileUrl2 && (!account.baseline2CapturedAt || [account.baseline2Following, account.baseline2Answers, account.baseline2Questions].some(value => value == null))));
    const hasNotWorking = platform === "quora" ? getQuoraProfiles(account).some(profile => profile.status === "not_working") : account.status === "not_working";
    const hasUnmarkedWorkingProfile = platform === "quora" ? hasUnmarkedWorkingQuoraProfile(account, claims) : !marked && account.status !== "not_working";
    const matchesFilter = ((filter === "marked" || filter === "not_marked") && (loadingClaims || claimError)) ? false : filter === "all" || (filter === "not_marked" && hasUnmarkedWorkingProfile) || (filter === "marked" && marked) || (filter === "not_working" && hasNotWorking) || (filter === "missing_baseline" && missingBaseline);
    return matchesSearch && matchesFilter;
  });
  if (platform === "quora") filtered.sort((a, b) => String(a.userId ?? "").localeCompare(String(b.userId ?? ""), undefined, { numeric: true, sensitivity: "base" }));
  // Show gaps only in the complete list, so filters never imply an account is missing.
  let rows = filtered;
  if (platform === "quora" && filter === "all" && !search.trim() && !error) {
    const numericIds = accounts.map(account => String(account.userId ?? "").trim()).filter(id => /^[1-9]\d*$/.test(id)).map(Number);
    const maxId = numericIds.length ? Math.max(...numericIds) : 0;
    if (maxId <= 1000) {
      const existing = new Set(numericIds);
      const gaps = Array.from({ length: maxId }, (_, index) => index + 1).filter(id => !existing.has(id)).map(id => ({ _missingUserId: id, userId: String(id) }));
      rows = [...filtered, ...gaps].sort((a, b) => String(a.userId ?? "").localeCompare(String(b.userId ?? ""), undefined, { numeric: true, sensitivity: "base" }));
    }
  }
  const profileCounts = platform === "quora" ? countQuoraProfiles(accounts) : null;
  const total = profileCounts?.total ?? accounts.length;
  const working = profileCounts?.working ?? accounts.filter((a) => a.status === "working").length;
  const suspicious = profileCounts?.suspicious ?? accounts.filter((a) => a.status === "suspicious").length;
  const notWorking = profileCounts?.not_working ?? accounts.filter((a) => a.status === "not_working").length;
  const selectedAccounts = accounts.filter(account => selectedIds.includes(account._id));
  const allVisibleSelected = filtered.length > 0 && filtered.every(account => selectedIds.includes(account._id));
  const toggleSelected = (id, checked) => setSelectedIds(old => checked ? [...new Set([...old, id])] : old.filter(item => item !== id));

  const claimOf = (account, number) => platform === "quora" ? claims[`${account._id}:${number}`] || claims[`${account._id}:legacy`] : claims[account._id];
  const markProps = (account, number, status) => {
    const key = platform === "quora" ? `${account._id}:${number}` : account._id;
    const claim = claimOf(account, number);
    return {
      claim, canEdit, loadingClaims, claimError: Boolean(claimError), busy: submitting[key], notWorking: status === "not_working",
      canUndo: claim && canUndo(claim) && (platform === "quora" ? claim.taskId !== "daily_ctr" : ["instagram", "reddit"].includes(platform)),
      onUndo: () => setUndoDialog(platform === "quora" ? { claim, accountId: account._id, profile: number } : { claim, accountId: account._id }),
      onMark: () => markDone(account._id, platform === "quora" ? number : null),
      disabled: loadingClaims || Boolean(claimError) || submitting[key] || status === "not_working",
    };
  };
  const headers = platform === "quora"
    ? ["User ID", ...(claimsEnabled ? ["Today's CTR"] : []), "Name", "Email", "Password", "Link", "Status", "Baseline", "Actions"]
    : ["User ID", ...(platform === "instagram" ? ["Name", "Username", "Password", "Link"] : ["User", "Name", "Email", "Password"]), "Status", "Actions"];
  if (platform !== "quora" && claimsEnabled) headers.unshift("Today's CTR");
  const colSpan = headers.length + (platform === "quora" && canEdit ? 1 : 0);
  const statusCell = (status, onChange, label) => canEdit ? <StatusField label={label} value={status} onChange={onChange} /> : <AccountStatus status={status} />;
  const actionsCell = (account, label) => canEdit ? <span className="v2-cell-actions">
    <button type="button" className="v2-btn v2-btn--small" onClick={() => setDialog({ account, mode: "edit" })} aria-label={`Edit ${label}`}><Pencil size={14} aria-hidden="true" /> Edit</button>
    {isAdmin && <button type="button" className="v2-icon-btn" onClick={() => setDialog({ account, mode: "delete" })} aria-label={`Delete ${label}`} title="Delete"><Trash2 size={16} aria-hidden="true" /></button>}
  </span> : <span className="v2-muted">—</span>;
  const baselineCell = (account, number) => {
    const captured = number === 1 ? account.baselineCapturedAt : account.baseline2CapturedAt;
    const url = number === 1 ? account.profileUrl : account.profileUrl2;
    const metrics = number === 1 ? [account.baselineFollowing, account.baselineAnswers, account.baselineQuestions] : [account.baseline2Following, account.baseline2Answers, account.baseline2Questions];
    const incomplete = captured && metrics.some((value) => value == null);
    const message = baselineMessages[`${account._id}:${number}`];
    return <span className="v2-mark-cell">
      <span className="v2-small">{incomplete ? "Incomplete: a manager needs to review it" : captured ? `Captured ${shortDate(captured)}` : url ? "Not captured" : "Profile link missing"}</span>
      {canEdit && !captured && <button type="button" className="v2-btn v2-btn--small" disabled={!url || capturing[account._id]} onClick={() => captureBaseline(account, number)} aria-label={`Capture baseline for profile ${number}`}>{capturing[account._id] ? "Capturing…" : "Capture"}</button>}
      {message && <small className={message.error ? "employee-inline-error" : "employee-inline-success"} role={message.error ? "alert" : "status"}>{message.text}</small>}
    </span>;
  };

  return <div className="v2-page account-sheet-page">
    {dialog && <AccountDialog account={dialog.account} platform={platform} mode={dialog.mode} onClose={() => setDialog(null)} onSaved={fetchAccounts} />}
    {undoDialog && <UndoClaimDialog {...undoDialog} platform={platform} onClose={() => setUndoDialog(null)} onSaved={fetchClaims} />}
    <h1 className="sr-only">{config.name} accounts</h1>
    <SubTabs group="accounts" label="Account pages" />
    <div className="v2-head">
      <p className="v2-head__line">{DESCRIPTIONS[platform]}</p>
      <div className="v2-head__actions">
        <RefreshButton onClick={() => { fetchAccounts(); fetchClaims(); }} busy={loading || loadingClaims} />
        {platform === "quora" && <Link className="v2-link" to={`${area}/quora-archive`}>View archive</Link>}
        {isAdmin && <button type="button" className="v2-btn" onClick={exportCSV} disabled={exporting}><Download size={16} aria-hidden="true" /> {exporting ? "Preparing…" : "Export CSV"}</button>}
        {canEdit && <Link className="v2-btn v2-btn--primary" to={`${area}/add-accounts`}><Plus size={16} aria-hidden="true" /> Add account</Link>}
      </div>
    </div>
    {error && <Notice onRetry={fetchAccounts}>{error}</Notice>}
    {claimError && <Notice onRetry={fetchClaims}>{claimError}</Notice>}
    <StatStrip label={`${config.name} account health`} items={[
      { value: loading ? "—" : total, label: platform === "quora" ? (total === 1 ? "profile" : "profiles") : (total === 1 ? "account" : "accounts") },
      { value: loading ? "—" : working, label: "working", tone: "good" },
      ...(suspicious || loading ? [{ value: loading ? "—" : suspicious, label: "suspicious", tone: "warn" }] : []),
      ...(notWorking || loading ? [{ value: loading ? "—" : notWorking, label: "not working", tone: "bad" }] : []),
    ]} />

    <Card flush>
      <div className="v2-toolbar">
        <label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search {config.name} accounts</span><input placeholder={platform === "instagram" ? "Search user ID, name or username" : "Search user ID, name or email"} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <StatusSelect aria-label="Filter accounts" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All accounts</option>{claimsEnabled && <option value="not_marked" disabled={loadingClaims || !!claimError}>Not marked today</option>}{claimsEnabled && <option value="marked" disabled={loadingClaims || !!claimError}>Marked today</option>}<option value="not_working">{platform === "quora" ? "Has a not working profile" : "Not working"}</option>{platform === "quora" && <option value="missing_baseline">Missing baseline</option>}</StatusSelect>
        {sheet.overflows && <span className="v2-sheet-scroll">
          <span className="v2-sheet-scroll__hint">Drag the table or use the arrow keys</span>
          <button type="button" className="v2-icon-btn" aria-label="Scroll table left" onClick={() => sheet.scrollBy(-320)}><ChevronLeft size={17} /></button>
          <button type="button" className="v2-icon-btn" aria-label="Scroll table right" onClick={() => sheet.scrollBy(320)}><ChevronRight size={17} /></button>
        </span>}
        <span className="v2-toolbar__count">{(loadingClaims || claimError) && (filter === "marked" || filter === "not_marked") ? "Marks unavailable" : platform === "quora" ? `${filtered.length} of ${accounts.length} User IDs` : `${filtered.length} of ${accounts.length} accounts`}</span>
      </div>
      {platform === "quora" && canEdit && selectedAccounts.length > 0 && <div className="v2-toolbar"><QuoraBulkActions selected={selectedAccounts} onClear={() => setSelectedIds([])} onCompleted={fetchAccounts} canDelete={isAdmin} /></div>}
      <div className="v2-table-wrap" role="region" aria-label={`${config.name} accounts table`} tabIndex={0} {...sheet.props}>
        <table className="v2-table v2-table--sheet">
          <thead><tr>
            {platform === "quora" && canEdit && <th scope="col" className="v2-check"><input type="checkbox" className="dash-check" aria-label="Select all visible Quora User IDs" checked={allVisibleSelected} disabled={!filtered.length} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, ...filtered.map(account => account._id)])] : old.filter(id => !filtered.some(account => account._id === id)))} /></th>}
            {headers.map((label) => <th scope="col" key={label}>{label === "Actions" ? <span className="sr-only">Actions</span> : label}</th>)}
          </tr></thead>
          <tbody>
            {loading ? <SkeletonTableRows rows={6} columns={colSpan} label="Loading accounts" />
              : !rows.length ? <tr><td colSpan={colSpan} className="v2-empty">{search || filter !== "all" ? "No accounts match these filters." : `No ${config.name} accounts yet.`}</td></tr>
              : platform === "quora" ? rows.map((account) => {
                if (account._missingUserId) return <tr key={`missing-${account._missingUserId}`}>
                  {canEdit && <td className="v2-check" />}
                  <td><strong>{account.userId}</strong></td>
                  <td colSpan={colSpan - (canEdit ? 2 : 1)}><span className="v2-muted">No account</span>{canEdit && <> <button type="button" className="v2-btn v2-btn--small" onClick={() => setDialog({ account, mode: "add" })} aria-label={`Add Quora account for user ${account.userId}`}>Add account</button></>}</td>
                </tr>;
                const numbers = getQuoraProfiles(account).map((profile) => profile.number);
                return <Fragment key={account._id}>{numbers.map((number, index) => {
                  const status = account[`profileStatus${number}`] || account.status;
                  const first = index === 0;
                  return <tr key={number} data-group={first ? "start" : "next"}>
                    {canEdit && first && <td rowSpan={numbers.length} className="v2-check"><input type="checkbox" className="dash-check" aria-label={`Select User ID ${account.userId} and both profiles`} checked={selectedIds.includes(account._id)} onChange={event => toggleSelected(account._id, event.target.checked)} /></td>}
                    {first && <td rowSpan={numbers.length}><strong>{account.userId}</strong></td>}
                    {claimsEnabled && <td><MarkCell {...markProps(account, number, status)} compact /></td>}
                    <td className="v2-col-short"><CopyValue value={account[`name${number}`]} label={`profile ${number} name`} /></td>
                    <td><CopyValue value={account[`email${number}`]} label={`profile ${number} email`} /></td>
                    <td className="v2-col-short"><CopyValue value={account[`password${number}`]} label={`profile ${number} password`} /></td>
                    <td><ProfileLink url={number === 1 ? account.profileUrl : account.profileUrl2} short /></td>
                    <td>{statusCell(status, (event) => changeQuoraProfileStatus(account, number, event.target.value), `Status for user ${account.userId} profile ${number}`)}</td>
                    <td className="v2-col-wrap">{baselineCell(account, number)}</td>
                    {first && <td rowSpan={numbers.length}>{actionsCell(account, `user ${account.userId}`)}</td>}
                  </tr>;
                })}</Fragment>;
              })
              : platform !== "instagram" ? rows.map((account) => {
                // Two Reddit users per account, one under the other like Quora's profiles, so the sheet fits the screen.
                const label = account.userId || account.name1 || "account";
                const users = [1, 2].filter((user) => user === 1 || account[`name${user}`] || account[`email${user}`] || account[`password${user}`]);
                return <Fragment key={account._id}>{users.map((user, index) => {
                  const first = index === 0, span = users.length;
                  return <tr key={user} data-group={first ? "start" : "next"}>
                    {claimsEnabled && first && <td rowSpan={span}><MarkCell {...markProps(account, 1, account.status)} compact /></td>}
                    {first && <td rowSpan={span}><strong>{account.userId || "—"}</strong></td>}
                    <td className="v2-sub">User {user}</td>
                    <td className="v2-col-short"><CopyValue value={account[`name${user}`]} label={`user ${user} name`} /></td>
                    <td><CopyValue value={account[`email${user}`]} label={`email ${user}`} /></td>
                    <td className="v2-col-short"><CopyValue value={account[`password${user}`]} label={`password ${user}`} /></td>
                    {first && <td rowSpan={span}>{statusCell(account.status, (event) => changeStatus(account, event.target.value), `Status for ${label}`)}</td>}
                    {first && <td rowSpan={span}>{actionsCell(account, label)}</td>}
                  </tr>;
                })}</Fragment>;
              })
              : rows.map((account) => {
                const label = account.username || account.userId || account.name1 || "account";
                return <tr key={account._id}>
                  {claimsEnabled && <td><MarkCell {...markProps(account, 1, account.status)} compact /></td>}
                  <td><strong>{account.userId || "—"}</strong></td>
                  <td className="v2-col-short"><CopyValue value={account.name} label="name" /></td>
                  <td><CopyValue value={account.username} label="username" /></td>
                  <td className="v2-col-short"><CopyValue value={account.password} label="password" /></td>
                  <td><ProfileLink url={account.link} short /></td>
                  <td>{statusCell(account.status, (event) => changeStatus(account, event.target.value), `Status for ${label}`)}</td>
                  <td>{actionsCell(account, label)}</td>
                </tr>;
              })}
          </tbody>
        </table>
      </div>
    </Card>
  </div>;
}
