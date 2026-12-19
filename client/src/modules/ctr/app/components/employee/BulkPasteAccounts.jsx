import { isVisiblePlatform } from "../../config/platforms";
import { useState } from "react";
import API from "../../services/api";

export default function BulkPasteAccounts({ refresh }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleBulkSubmit = async () => {
    const rows = text.split("\n").map(row => row.trim()).filter(Boolean);
    setError(""); setMessage("");
    if (!rows.length) { setError("Paste at least one account first."); return; }
    if (rows.some(row => !isVisiblePlatform(row.split(",")[0]))) { setError("One or more selected platforms are currently unavailable."); return; }
    setBusy(true);
    const failed = []; let added = 0;
    for (const row of rows) {
      const [platform, username, profileLink] = row.split(",");
      if (!platform?.trim() || !username?.trim() || !profileLink?.trim()) { failed.push(row); continue; }
      try { await API.post("/platform-accounts", { platform: platform.trim().toLowerCase(), username: username.trim(), profileLink: profileLink.trim(), status: "active" }); added++; }
      catch { failed.push(row); }
    }
    setText(failed.join("\n"));
    if (added) { setMessage(`${added} account(s) added.`); refresh(); }
    if (failed.length) setError(`${failed.length} row(s) could not be confirmed and remain above. Check your accounts before retrying in case a request succeeded.`);
    setBusy(false);
  };

  return (
    <div className="bg-white dark:bg-gray-800 p-4 rounded shadow">
      <h2 className="text-lg font-bold mb-3 dark:text-white">
        Bulk Paste (Google Sheet Style)
      </h2>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows="5"
        className="w-full p-2 border rounded mb-3"
        placeholder="platform,username,profileLink"
      />

      {error && <p className="employee-inline-error" role="alert">{error}</p>}
      {message && <p className="employee-inline-success" role="status">{message}</p>}
      <button
        disabled={busy}
        onClick={handleBulkSubmit}
        className="bg-green-600 text-white px-4 py-1 rounded"
      >
        {busy ? "Adding..." : "Add in Bulk"}
      </button>
    </div>
  );
}
