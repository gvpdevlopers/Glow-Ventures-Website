// "Add accounts" for managers and the team: one account at a time, or many
// rows pasted from a spreadsheet (copied cells are tab-separated; plain
// comma-separated lines work too). The server checks every row again.
import { useState } from "react";
import { Link } from "react-router-dom";
import API from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { validateAccount } from "../utils/accountValidation";
import { Notice, PageHead } from "./ui";
import { PLATFORM_NAMES, errorText } from "../utils/format";

const FORMS = {
  instagram: {
    fields: [
      ["name", "Name"], ["username", "Username"],
      ["userId", "User ID", "Numbers only, as on the profile."], ["password", "Password"],
      ["link", "Profile link", "The full link, starting with https://", true],
    ],
    columns: ["name", "username", "userId", "password", "link"],
  },
  reddit: {
    fields: [
      ["userId", "User ID", null, true],
      ["name1", "Name 1"], ["email1", "Email 1"], ["password1", "Password 1", null, true],
      ["name2", "Name 2"], ["email2", "Email 2"], ["password2", "Password 2", null, true],
    ],
    columns: ["userId", "name1", "email1", "password1", "name2", "email2", "password2"],
  },
  quora: {
    fields: [
      ["userId", "User ID", null, true],
      ["name1", "Name 1"], ["email1", "Email 1"], ["password1", "Password 1"],
      ["profileUrl", "Profile 1 link", "Needed for verification, for example https://www.quora.com/profile/Name"],
      ["name2", "Name 2 (optional)"], ["email2", "Email 2 (optional)"], ["password2", "Password 2 (optional)"],
      ["profileUrl2", "Profile 2 link (optional)"],
    ],
    columns: ["userId", "name1", "email1", "password1", "name2", "email2", "password2", "profileUrl", "profileUrl2"],
  },
};
const COLUMN_LABELS = { name: "Name", username: "Username", userId: "User ID", password: "Password", link: "Profile link", name1: "Name 1", email1: "Email 1", password1: "Password 1", name2: "Name 2", email2: "Email 2", password2: "Password 2", profileUrl: "Profile 1 link", profileUrl2: "Profile 2 link" };
const MAX_ROWS = 200;

/** Splits pasted text into rows of values (tabs when the row has them, else commas). */
function parseRows(text, columns) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const cells = (line.includes("\t") ? line.split("\t") : line.split(",")).map((cell) => cell.trim());
    return { line, values: Object.fromEntries(columns.map((key, index) => [key, cells[index] ?? ""])), extra: cells.length > columns.length };
  });
}

export default function AddAccountsPage() {
  const { isAdmin } = useAuth();
  const area = isAdmin ? "/admin" : "/employee";
  const [platform, setPlatform] = useState("instagram");
  const form = FORMS[platform];
  const [values, setValues] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [bulkText, setBulkText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const choose = (next) => { setPlatform(next); setValues({}); setFieldErrors({}); setNotice(null); setBulkResult(null); };
  const accountsLink = <Link to={`${area}/${platform}`}>Open {PLATFORM_NAMES[platform]} accounts</Link>;

  const addOne = async (event) => {
    event.preventDefault();
    const errors = validateAccount(platform, values);
    setFieldErrors(errors); setNotice(null);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      await API.post(`/${platform}-accounts`, Object.fromEntries(Object.entries(values).filter(([, value]) => String(value).trim() !== "")));
      setNotice({ tone: "success", text: <>Added user ID {values.userId}. {accountsLink}</> });
      setValues({}); setFieldErrors({});
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error, "Could not add the account. Check the details and try again.") });
    } finally { setSaving(false); }
  };

  const addMany = async () => {
    const rows = parseRows(bulkText, form.columns);
    setBulkResult(null);
    if (!rows.length) { setBulkResult({ tone: "error", text: "Paste at least one row first." }); return; }
    if (rows.length > MAX_ROWS) { setBulkResult({ tone: "error", text: `Paste at most ${MAX_ROWS} rows at a time.` }); return; }
    setBulkBusy(true);
    const failed = []; const problems = []; let added = 0;
    for (const [index, row] of rows.entries()) {
      const errors = row.extra ? { columns: `has more than ${form.columns.length} columns. If a value has a comma in it, copy the cells from a spreadsheet instead.` } : validateAccount(platform, row.values);
      if (Object.keys(errors).length) { failed.push(row.line); problems.push(`Row ${index + 1}: ${Object.values(errors).join(" ")}`); continue; }
      try {
        await API.post(`/${platform}-accounts`, Object.fromEntries(Object.entries(row.values).filter(([, value]) => value !== "")));
        added += 1;
      } catch (error) {
        failed.push(row.line);
        problems.push(`Row ${index + 1}: ${errorText(error, "could not be confirmed. Check the list before you try it again.")}`);
      }
    }
    setBulkText(failed.join("\n"));
    setBulkResult({ tone: failed.length ? (added ? "warning" : "error") : "success", added, problems });
    setBulkBusy(false);
  };

  return <div className="ctr-page">
    <PageHead title="Add accounts" description="Add shared accounts for the whole team, one at a time or as rows pasted from a spreadsheet." />
    <div className="ctr-segmented" role="group" aria-label="Platform">
      {Object.keys(FORMS).map((key) => <button key={key} type="button" aria-pressed={platform === key} onClick={() => choose(key)}>{PLATFORM_NAMES[key]}</button>)}
    </div>

    <section className="ctr-card" aria-labelledby="ctr-add-one">
      <div className="ctr-card-head"><div><h2 id="ctr-add-one">Add one {PLATFORM_NAMES[platform]} account</h2><p>{platform === "quora" ? "A User ID can hold two profiles. Leave the second profile empty if there is only one." : "Every field is needed."}</p></div></div>
      <form onSubmit={addOne} noValidate>
        <div className="ctr-form-grid">
          {form.fields.map(([key, label, hint, wide]) => {
            const id = `ctr-add-${key}`;
            return <div key={`${platform}-${key}`} className={`ctr-field${wide ? " ctr-field-wide" : ""}`}>
              <label htmlFor={id}>{label}</label>
              <input id={id} value={values[key] || ""} autoComplete="off" inputMode={platform === "instagram" && key === "userId" ? "numeric" : undefined}
                aria-invalid={Boolean(fieldErrors[key]) || undefined} aria-describedby={[hint && `${id}-hint`, fieldErrors[key] && `${id}-error`].filter(Boolean).join(" ") || undefined}
                onChange={(event) => { setValues((old) => ({ ...old, [key]: event.target.value })); setFieldErrors((old) => ({ ...old, [key]: "" })); }} />
              {hint && <span id={`${id}-hint`} className="ctr-field-hint">{hint}</span>}
              {fieldErrors[key] && <span id={`${id}-error`} className="ctr-field-error">{fieldErrors[key]}</span>}
            </div>;
          })}
        </div>
        <div className="ctr-form-actions">
          <button type="submit" className="ctr-btn ctr-btn-primary" disabled={saving}>{saving ? "Adding…" : "Add account"}</button>
        </div>
      </form>
      {notice && <div className="ctr-after"><Notice tone={notice.tone}>{notice.text}</Notice></div>}
    </section>

    <section className="ctr-card" aria-labelledby="ctr-add-many">
      <div className="ctr-card-head"><div><h2 id="ctr-add-many">Paste many {PLATFORM_NAMES[platform]} accounts</h2><p>One account per line, in this column order. Copy the cells straight from Google Sheets or Excel, or separate values with commas.</p></div></div>
      <p className="ctr-field-hint ctr-columns" id="ctr-bulk-columns">{form.columns.map((key) => <code key={key} className="ctr-code">{COLUMN_LABELS[key]}</code>)}</p>
      <div className="ctr-field">
        <label htmlFor="ctr-bulk">Rows</label>
        <textarea id="ctr-bulk" value={bulkText} onChange={(event) => setBulkText(event.target.value)} aria-describedby="ctr-bulk-columns" spellCheck={false} />
      </div>
      <div className="ctr-form-actions">
        <button type="button" className="ctr-btn ctr-btn-primary" onClick={addMany} disabled={bulkBusy}>{bulkBusy ? "Adding…" : "Add rows"}</button>
        <span className="ctr-count">{(() => { const count = bulkText.split(/\r?\n/).filter((line) => line.trim()).length; return count ? `${count} row${count === 1 ? "" : "s"}` : ""; })()}</span>
      </div>
      {bulkResult && <div className="ctr-after">
        <Notice tone={bulkResult.tone}>{bulkResult.text || <>{bulkResult.added} added{bulkResult.problems.length ? `; ${bulkResult.problems.length} not added. Those rows are still in the box above.` : "."} {bulkResult.added > 0 && accountsLink}</>}</Notice>
        {bulkResult.problems?.length > 0 && <ul className="ctr-results-list">{bulkResult.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
      </div>}
    </section>
  </div>;
}
