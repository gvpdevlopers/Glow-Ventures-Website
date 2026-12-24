import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Search, Trash2, X } from "lucide-react";
import API from "../../services/api";
import StatusSelect from "../StatusSelect";
import { validateAccount } from "../../utils/accountValidation";
import { REDDIT_CTR_ENABLED } from "../../config/platforms";
import QuoraBulkActions from "../QuoraBulkActions";
import { useAuth } from "../../contexts/AuthContext";
import { countQuoraProfiles, getQuoraProfiles, hasUnmarkedWorkingQuoraProfile } from "../../utils/quoraProfiles";
import { ExportButton, Metrics, Notice, PageHead, RefreshButton } from "../ui";
import { downloadFile, formatDate, formatDateTime, formatTime } from "../../utils/format";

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

function CopyableAccountValue({ value, label }) {
  const [message, setMessage] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(value)); setMessage("Copied"); }
    catch { setMessage("Copy failed"); }
  };
  return <span className="employee-copy-value-wrap"><button type="button" className="employee-copy-value" onClick={copy} aria-label={`Copy ${label}`} title={`Copy ${label}`}>{value}</button>{message && <small role="status">{message}</small>}</span>;
}

function AccountValue({ field, value, copyable = false }) {
  if (value == null || value === "") return "-";
  if (copyable) return <CopyableAccountValue value={value} label={field.replace(/([A-Z0-9])/g, " $1").toLowerCase()} />;
  if (field === "link" || field === "profileUrl" || field === "profileUrl2") {
    try {
      const url = new URL(value);
      if (url.protocol === "http:" || url.protocol === "https:") value = url.href;
      else return value;
    } catch { /* Display invalid saved URLs as text. */ }
    if (value.startsWith("http://") || value.startsWith("https://")) return <a href={value} target="_blank" rel="noopener noreferrer" className="employee-account-link" title={value}>Open profile <span aria-hidden="true">&#8599;</span></a>;
  }
  return value;
}

export default function EmployeeAccountManager({ platform }) {
  const config = DETAILS[platform];
  // View-only people (Glow Hub "view" level) see the lists without the controls that change them.
  const { canEdit, isAdmin, user } = useAuth();
  const canUndo = (claim) => isAdmin || String(claim?.employeeId?._id || claim?.employeeId || "") === String(user?._id || "");
  const [overflows, setOverflows] = useState(false);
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
  const sheetRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const stickyHeaderRef = useRef(null);
  const wideSheet = ["instagram", "quora", "reddit"].includes(platform);

  // The scroll buttons only show when the table is wider than its box.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const check = () => setOverflows(sheet.scrollWidth > sheet.clientWidth + 1);
    const observer = new ResizeObserver(check);
    observer.observe(sheet);
    const table = sheet.querySelector("table");
    if (table) observer.observe(table);
    check();
    return () => observer.disconnect();
  }, [loading, accounts, search, filter, platform]);

  useEffect(() => {
    if (!wideSheet) return;
    const sheet = sheetRef.current;
    const sticky = stickyHeaderRef.current;
    const workspace = sheet?.closest(".app-content");
    if (!sheet || !sticky || !workspace) return;
    const update = () => {
      const table = sheet.querySelector("table");
      const header = table?.querySelector("thead");
      if (!header) return;
      const sheetRect = sheet.getBoundingClientRect();
      const top = workspace.getBoundingClientRect().top;
      const visible = header.getBoundingClientRect().top < top && sheetRect.bottom > top + header.offsetHeight;
      sticky.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      const cloneTable = document.createElement("table");
      const clone = header.cloneNode(true);
      // The sticky header is a visual copy and cannot receive clicks.
      // Avoid presenting a nonfunctional copy of the select-all checkbox.
      clone.querySelectorAll('input[type="checkbox"]').forEach(input => input.replaceWith(document.createTextNode("Select")));
      cloneTable.className = table.className;
      cloneTable.style.cssText = `table-layout:fixed;width:${table.getBoundingClientRect().width}px;min-width:0;transform:translateX(${-sheet.scrollLeft}px)`;
      const originalCells = header.querySelectorAll("th");
      clone.querySelectorAll("th").forEach((cell, index) => {
        const width = originalCells[index].getBoundingClientRect().width;
        cell.style.width = `${width}px`;
        cell.style.minWidth = `${width}px`;
        cell.style.maxWidth = `${width}px`;
      });
      cloneTable.appendChild(clone);
      sticky.replaceChildren(cloneTable);
    };
    workspace.addEventListener("scroll", update, { passive: true });
    sheet.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    update();
    return () => { workspace.removeEventListener("scroll", update); sheet.removeEventListener("scroll", update); window.removeEventListener("resize", update); observer.disconnect(); };
  }, [wideSheet, platform, loading, accounts, search, filter, claimsEnabled]);

  const startSheetDrag = (event) => {
    if (!wideSheet || event.currentTarget.scrollWidth <= event.currentTarget.clientWidth || event.pointerType !== "mouse" || event.button !== 0 || (event.target.closest("button, a, input, select, textarea, [role=button], [role=listbox], [role=option]") && !event.target.closest(".employee-copy-value"))) return;
    suppressClickRef.current = false;
    dragRef.current = { x: event.clientX, scrollLeft: event.currentTarget.scrollLeft, moved: false, pointerId: event.pointerId };
  };
  const moveSheetDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.x;
    if (!drag.moved && Math.abs(distance) < 5) return;
    if (!drag.moved) { drag.moved = true; suppressClickRef.current = true; event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.classList.add("is-dragging"); }
    event.currentTarget.scrollLeft = drag.scrollLeft - distance;
    event.preventDefault();
  };
  const endSheetDrag = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    event.currentTarget.classList.remove("is-dragging");
    if (dragRef.current.moved) setTimeout(() => { suppressClickRef.current = false; }, 0);
    dragRef.current = null;
  };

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
  let quoraRows = filtered;
  if (platform === "quora" && filter === "all" && !search.trim() && !error) {
    const numericIds = accounts.map(account => String(account.userId ?? "").trim()).filter(id => /^[1-9]\d*$/.test(id)).map(Number);
    const maxId = numericIds.length ? Math.max(...numericIds) : 0;
    if (maxId <= 1000) {
      const existing = new Set(numericIds);
      const gaps = Array.from({ length: maxId }, (_, index) => index + 1).filter(id => !existing.has(id)).map(id => ({ _missingUserId: id, userId: String(id) }));
      quoraRows = [...filtered, ...gaps].sort((a, b) => String(a.userId ?? "").localeCompare(String(b.userId ?? ""), undefined, { numeric: true, sensitivity: "base" }));
    }
  }
  const profileCounts = platform === "quora" ? countQuoraProfiles(accounts) : null;
  const counts = [
    { label: platform === "quora" ? "Profiles" : "Accounts", value: profileCounts?.total ?? accounts.length },
    { label: "Working", value: profileCounts?.working ?? accounts.filter((a) => a.status === "working").length, tone: "good" },
    { label: "Suspicious", value: profileCounts?.suspicious ?? accounts.filter((a) => a.status === "suspicious").length, tone: "warning" },
    { label: "Not working", value: profileCounts?.not_working ?? accounts.filter((a) => a.status === "not_working").length, tone: "bad" },
  ];
  const selectedAccounts = accounts.filter(account => selectedIds.includes(account._id));
  const allVisibleSelected = filtered.length > 0 && filtered.every(account => selectedIds.includes(account._id));
  const toggleSelected = (id, checked) => setSelectedIds(old => checked ? [...new Set([...old, id])] : old.filter(item => item !== id));
  return <div className="account-sheet-page space-y-6">
    {dialog && <AccountDialog account={dialog.account} platform={platform} mode={dialog.mode} onClose={() => setDialog(null)} onSaved={fetchAccounts} />}
    {undoDialog && <UndoClaimDialog {...undoDialog} platform={platform} onClose={() => setUndoDialog(null)} onSaved={fetchClaims} />}
    <PageHead title={`${config.name} accounts`} description={DESCRIPTIONS[platform]}>
      {isAdmin && <ExportButton onClick={exportCSV} busy={exporting} />}
      <RefreshButton onClick={() => { fetchAccounts(); fetchClaims(); }} busy={loading || loadingClaims} />
    </PageHead>
    {error && <Notice onRetry={fetchAccounts}>{error}</Notice>}
    {claimError && <Notice onRetry={fetchClaims}>{claimError}</Notice>}
    <Metrics label={`${config.name} account health`} loading={loading || Boolean(error)} items={counts} />
    <div className="employee-filter-row"><label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search {config.name} accounts</span><input placeholder={platform === "instagram" ? "Search user ID, name or username" : "Search user ID, name or email"} value={search} onChange={(e) => setSearch(e.target.value)} /></label><StatusSelect aria-label="Filter accounts" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All accounts</option>{claimsEnabled && <option value="not_marked" disabled={loadingClaims || !!claimError}>Not marked today</option>}{claimsEnabled && <option value="marked" disabled={loadingClaims || !!claimError}>Marked today</option>}<option value="not_working">{platform === "quora" ? "Has a not working account" : "Not working"}</option>{platform === "quora" && <option value="missing_baseline">Missing baseline</option>}</StatusSelect><span>{(loadingClaims || claimError) && (filter === "marked" || filter === "not_marked") ? "Claim data unavailable" : platform === "quora" ? `${filtered.length} of ${accounts.length} User IDs` : `${filtered.length} of ${accounts.length} accounts`}</span></div>
    {platform === "quora" && canEdit && <QuoraBulkActions selected={selectedAccounts} onClear={() => setSelectedIds([])} onCompleted={fetchAccounts} canDelete={isAdmin} />}
    {wideSheet && overflows && <div className="employee-sheet-toolbar"><div className="employee-sheet-scroll-actions" style={{ marginLeft: "auto" }}><button type="button" aria-label="Scroll table left" onClick={() => sheetRef.current?.scrollBy({ left: -320, behavior: "smooth" })}><ChevronLeft size={17} /></button><button type="button" aria-label="Scroll table right" onClick={() => sheetRef.current?.scrollBy({ left: 320, behavior: "smooth" })}><ChevronRight size={17} /></button></div></div>}
    {wideSheet && <div className="employee-sheet-sticky"><div ref={stickyHeaderRef} className="employee-sheet-sticky-content" aria-hidden="true" /></div>}
    <div ref={sheetRef} className={`overflow-x-auto employee-sheet-scroll${wideSheet ? " employee-sheet-wide" : ""}`} role="region" aria-label={`${config.name} accounts table`} tabIndex={0} onClickCapture={(event) => { if (suppressClickRef.current) { event.preventDefault(); event.stopPropagation(); suppressClickRef.current = false; } }} onPointerDown={startSheetDrag} onPointerMove={moveSheetDrag} onPointerUp={endSheetDrag} onPointerCancel={endSheetDrag} onLostPointerCapture={endSheetDrag}>{platform === "quora" ? <table className="quora-profile-table text-sm"><thead><tr><th>User ID</th><th>CTR</th><th>Name</th><th>Email</th><th>Password</th><th>Link</th><th>Status</th><th>Baseline</th><th>Actions</th><th>{canEdit && <input type="checkbox" aria-label="Select all visible Quora User IDs" checked={allVisibleSelected} disabled={!filtered.length} onChange={event => setSelectedIds(old => event.target.checked ? [...new Set([...old, ...filtered.map(account => account._id)])] : old.filter(id => !filtered.some(account => account._id === id)))} />}</th></tr></thead><tbody>{loading || !filtered.length ? <tr><td colSpan="10" className="py-6 text-center">{loading ? "Loading accounts…" : "No accounts match your filters."}</td></tr> : quoraRows.map(account => { if (account._missingUserId) return <tr key={`missing-${account._missingUserId}`}><td className="quora-user-id">{account.userId}</td><td colSpan="7">- <span className="text-gray-500 dark:text-gray-400">No account</span></td><td><button type="button" onClick={() => setDialog({ account, mode: "add" })} aria-label={`Add Quora account for user ${account.userId}`}>Add account</button></td><td></td></tr>; const numbers = [1, ...((account.name2 || account.email2 || account.profileUrl2) ? [2] : [])]; return <Fragment key={account._id}>{numbers.map((number, index) => { const claim = claims[`${account._id}:${number}`] || claims[`${account._id}:legacy`]; const status = account[`profileStatus${number}`] || account.status; const url = number === 1 ? account.profileUrl : account.profileUrl2; const captured = number === 1 ? account.baselineCapturedAt : account.baseline2CapturedAt; const metrics = number === 1 ? [account.baselineFollowing, account.baselineAnswers, account.baselineQuestions] : [account.baseline2Following, account.baseline2Answers, account.baseline2Questions]; const incomplete = captured && metrics.some(value => value == null); const baselineMessage = baselineMessages[`${account._id}:${number}`]; return <tr key={number} className={index === 0 ? "quora-group-start" : "quora-group-next"}>
      {index === 0 && <td rowSpan={numbers.length} className="quora-user-id"><AccountValue field="userId" value={account.userId} copyable />{claims[`${account._id}:legacy`] && <small className="quora-legacy-note">Previously marked for both accounts.</small>}</td>}
      <td><div className="employee-claim-cell">{claim ? <><span className="employee-claim-marked">Marked</span>{canEdit && canUndo(claim) && claim.taskId !== "daily_ctr" && <button type="button" className="employee-claim-button" onClick={() => setUndoDialog({ claim, accountId: account._id, profile: number })}>Undo</button>}<small>By {claim.employeeId?.fullName || claim.employeeId?.username || "team member"}{claim.markedDoneAt && ` · ${formatTime(claim.markedDoneAt)}`}</small></> : <>{canEdit ? <button type="button" className="employee-claim-button" disabled={loadingClaims || !!claimError || submitting[`${account._id}:${number}`] || status === "not_working"} onClick={() => markDone(account._id, number)}>{submitting[`${account._id}:${number}`] ? "Saving…" : "Mark done"}</button> : <small>Not marked yet</small>}{status === "not_working" && <small>Account not working</small>}{claimError && <small>Reload claims to continue</small>}</>}</div></td>
      {[[`name${number}`, "name"], [`email${number}`, "email"], [`password${number}`, "password"]].map(([key, label]) => <td key={key} className={`quora-${label}`}><AccountValue field={key} value={account[key]} copyable /></td>)}
      <td className="quora-link"><AccountValue field={number === 1 ? "profileUrl" : "profileUrl2"} value={url} /></td>
      <td><StatusSelect aria-label={`Account ${number} status for user ${account.userId}`} disabled={!canEdit} value={status} onChange={e => changeQuoraProfileStatus(account, number, e.target.value)}><option value="working">Working</option><option value="suspicious">Suspicious</option><option value="not_working">Not Working</option></StatusSelect></td>
      <td><div className="quora-profile-baseline"><span>{incomplete ? "Incomplete baseline: a manager needs to review it" : captured ? `Captured ${formatDate(captured)}` : url ? "Not captured" : "Profile URL missing"}</span>{canEdit && !captured && <button type="button" className="employee-account-refresh" disabled={!url || capturing[account._id]} onClick={() => captureBaseline(account, number)}>{capturing[account._id] ? "Capturing…" : "Capture baseline"}</button>}{baselineMessage && <p className={baselineMessage.error ? "employee-inline-error" : "employee-inline-success"} role={baselineMessage.error ? "alert" : "status"}>{baselineMessage.text}</p>}</div></td>
      {index === 0 && <td rowSpan={numbers.length}>{canEdit ? <div className="employee-account-actions"><button type="button" onClick={() => setDialog({ account, mode: "edit" })} aria-label={`Edit user ${account.userId}`}><Pencil size={15} /> Edit user</button>{isAdmin && <button type="button" className="employee-account-delete" onClick={() => setDialog({ account, mode: "delete" })} aria-label={`Delete user ${account.userId}`}><Trash2 size={15} /> Delete user</button>}</div> : "-"}</td>}
      {index === 0 && <td rowSpan={numbers.length}>{canEdit && <input type="checkbox" aria-label={`Select User ID ${account.userId} and both profiles`} checked={selectedIds.includes(account._id)} onChange={event => toggleSelected(account._id, event.target.checked)} />}</td>}
    </tr>})}</Fragment>})}</tbody></table> : <table className="w-full text-sm"><thead><tr><th>Sr</th><th className="employee-sheet-userId">User ID</th><th>Status</th>{claimsEnabled && <th>Today's CTR</th>}{config.fields.filter(([key]) => key !== "userId").map(([key, label]) => <th key={key} className={`employee-sheet-${key}`}>{label}</th>)}{platform === "quora" && <th>Baseline</th>}<th>Actions</th></tr></thead><tbody>
      {loading || !filtered.length ? <tr><td colSpan={config.fields.length + (claimsEnabled ? 4 : 3) + (platform === "quora" ? 1 : 0)} className="py-6 text-center">{loading ? "Loading accounts…" : search || filter !== "all" ? "No accounts match your filters." : `No ${config.name} accounts found.`}</td></tr> : filtered.map((account, index) => <tr key={account._id}><td>{index + 1}</td><td className="employee-sheet-userId"><AccountValue field="userId" value={account.userId} copyable /></td>
      <td><StatusSelect aria-label={`Status for ${account.username || account.userId || account.name1 || "account"}`} disabled={!canEdit} value={account.status} onChange={(e) => changeStatus(account, e.target.value)}><option value="working">Working</option><option value="suspicious">Suspicious</option><option value="not_working">Not Working</option></StatusSelect></td>
      {claimsEnabled && <td><div className="employee-claim-cell">{claims[account._id] ? <><span className="employee-claim-marked">Marked</span>{canEdit && canUndo(claims[account._id]) && ["instagram", "reddit"].includes(platform) && <button type="button" className="employee-claim-button" onClick={() => setUndoDialog({ claim: claims[account._id], accountId: account._id })}>Undo</button>}<small>By {claims[account._id].employeeId?.fullName || claims[account._id].employeeId?.username || "team member"}{(claims[account._id].markedDoneAt || claims[account._id].createdAt) && ` · ${formatTime(claims[account._id].markedDoneAt || claims[account._id].createdAt)}`}</small></> : <>{canEdit ? <button type="button" className="employee-claim-button" disabled={loadingClaims || !!claimError || submitting[account._id] || account.status === "not_working"} onClick={() => markDone(account._id)}>{submitting[account._id] ? "Saving…" : "Mark done"}</button> : <small>Not marked yet</small>}{account.status === "not_working" && <small>Account not working</small>}{loadingClaims && <small>Loading today's marks…</small>}{claimError && <small>Reload claims to continue</small>}</>}</div></td>}
      {config.fields.filter(([key]) => key !== "userId").map(([key]) => <td key={key} className={`employee-sheet-${key}`}><AccountValue field={key} value={account[key]} copyable={/^(name|username|email|password)([12])?$/.test(key)} /></td>)}
      {platform === "quora" && <td><div className="employee-baselines">{[1, 2].filter((number) => number === 1 || account.profileUrl2).map((number) => { const captured = number === 1 ? account.baselineCapturedAt : account.baseline2CapturedAt; const url = number === 1 ? account.profileUrl : account.profileUrl2; const message = baselineMessages[`${account._id}:${number}`]; const metrics = number === 1 ? [account.baselineFollowing, account.baselineAnswers, account.baselineQuestions] : [account.baseline2Following, account.baseline2Answers, account.baseline2Questions]; const incomplete = captured && metrics.some(value => value == null); return <div className="employee-baseline" key={number}><strong>Profile {number}</strong><span>{incomplete ? "Incomplete baseline: a manager needs to review it" : captured ? `Captured ${formatDateTime(captured)}` : url ? "Not captured" : "Profile URL missing"}</span>{canEdit && !captured && <button type="button" onClick={() => captureBaseline(account, number)} disabled={capturing[account._id] || !url} className="employee-account-refresh">{capturing[account._id] ? "Capturing…" : "Capture baseline"}</button>}{message && <p className={message.error ? "employee-inline-error" : "employee-inline-success"} role={message.error ? "alert" : "status"}>{message.text}</p>}</div>; })}</div></td>}
      <td>{canEdit ? <div className="employee-account-actions"><button type="button" onClick={() => setDialog({ account, mode: "edit" })} aria-label={`Edit ${account.username || account.userId || account.name1 || "account"}`}><Pencil size={15} /> Edit</button>{isAdmin && <button type="button" className="employee-account-delete" onClick={() => setDialog({ account, mode: "delete" })} aria-label={`Delete ${account.username || account.userId || account.name1 || "account"}`}><Trash2 size={15} /> Delete</button>}</div> : "-"}</td></tr>)}
    </tbody></table>}</div>
  </div>;
}
