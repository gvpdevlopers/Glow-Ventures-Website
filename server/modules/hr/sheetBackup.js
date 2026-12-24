// Keeps a copy of the billing responses in a Google Sheet, as a backup outside
// the HR database. A few seconds after any change (a new response, an edit, a
// deletion or a new form field) the "Billing responses" tab is rewritten in full,
// so it always matches Glow Hub. Google Sheets keeps every earlier state under
// File > Version history.
//
// It signs in with the server's Google credentials, as the Ranking module does
// (Application Default Credentials: GOOGLE_APPLICATION_CREDENTIALS pointing at a
// service account key). HR shares the sheet with that service account as an
// Editor, then pastes the sheet's link in Glow Hub (HR > Billing responses).

const { HrError } = require("./hiringProcess");
const { formOf } = require("./billingForm");
const { responseTable } = require("./responseTable");

const META_ID = "sheet-backup";
const FORM_ID = "billing-form";
const TAB = "Billing responses";
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const ACCOUNT_RETRY_MS = 5 * 60 * 1000;

/** The spreadsheet id from a sheet link (or a bare id), or null. */
const sheetIdFrom = (input) => {
  const text = String(input ?? "").trim();
  const match = text.match(/^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,})(?:[/?#]|$)/) || text.match(/^([A-Za-z0-9_-]{30,})$/);
  return match ? match[1] : null;
};

const sheetUrl = (sheetId) => `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;

/** The server's Google access, created on first use so the module loads without it. */
function googleAccess() {
  let auth = null;
  let account = null;
  const authorize = () => {
    const { google } = require("googleapis");
    auth ??= new google.auth.GoogleAuth({ scopes: SCOPES });
    return { google, auth };
  };
  return {
    async sheets() {
      const { google, auth: client } = authorize();
      return google.sheets({ version: "v4", auth: client });
    },
    /** The service account's email, to share the sheet with; null when the server has no Google credentials. */
    account() {
      if (account && (account.email || Date.now() - account.at < ACCOUNT_RETRY_MS)) return account.promise;
      const promise = (async () => {
        try { return (await authorize().auth.getCredentials()).client_email || null; } catch { return null; }
      })();
      account = { promise, at: Date.now(), email: null };
      promise.then((email) => { if (account?.promise === promise) account.email = email; });
      return promise;
    },
  };
}

/** A message HR can act on, for an error from Google. */
const explain = (error, account) => {
  const status = [error?.response?.status, error?.status, error?.code].map(Number).find(Number.isInteger) || 0;
  const text = String(error?.message || "");
  if (/has not been used|is disabled|SERVICE_DISABLED|accessNotConfigured/i.test(text)) {
    return "The Google Sheets API is turned off in the server's Google Cloud project. Turn it on there, then try again.";
  }
  if (/default credentials|invalid_grant|unauthorized_client|invalid_client|ENOENT/i.test(text)) {
    return "The server has no working Google credentials. Ask the admin to set GOOGLE_APPLICATION_CREDENTIALS.";
  }
  if (status === 403) return `Glow Hub can't edit this sheet. Share it with ${account || "the server's Google service account"} as an Editor, then try again.`;
  if (status === 404) return "No Google Sheet was found at this link. Check the link and try again.";
  return "Google Sheets did not answer. Try again shortly.";
};

/**
 * @param store    see store.js
 * @param google   { sheets(), account() }; tests pass a fake
 * @param delayMs  how long to wait after a change before writing, so bursts of changes write once
 */
function createSheetBackup({ store, google = googleAccess(), delayMs = 5000, log = console } = {}) {
  let timer = null;
  let chain = Promise.resolve();

  const settings = async () => (await store.getMeta(META_ID)) || {};

  /** Writes every response to the sheet's tab and returns the number of rows. */
  async function write(sheetId) {
    const [doc, responses] = await Promise.all([store.get(FORM_ID), store.allResponses()]);
    const table = responseTable(formOf(doc), responses);
    const sheets = await google.sheets();
    const { data } = await sheets.spreadsheets.get({ spreadsheetId: sheetId, fields: "sheets.properties(sheetId,title,gridProperties)" });
    let tab = data.sheets?.find((sheet) => sheet.properties?.title === TAB)?.properties;
    if (!tab) {
      const added = await sheets.spreadsheets.batchUpdate({
        spreadsheetId: sheetId,
        requestBody: { requests: [{ addSheet: { properties: { title: TAB, gridProperties: { rowCount: 2, columnCount: 1, frozenRowCount: 1 } } } }] },
      });
      tab = added.data.replies[0].addSheet.properties;
    }
    // The tab is sized to the table exactly, so rows and columns from an earlier,
    // longer copy disappear. One spare row: Sheets can't freeze every row.
    const need = { rowCount: Math.max(table.length, 2), columnCount: table[0].length };
    const grid = { rowCount: tab.gridProperties?.rowCount || 0, columnCount: tab.gridProperties?.columnCount || 0 };
    const resize = (size) => ({
      updateSheetProperties: { properties: { sheetId: tab.sheetId, gridProperties: { ...size, frozenRowCount: 1 } }, fields: "gridProperties(rowCount,columnCount,frozenRowCount)" },
    });
    const roomy = { rowCount: Math.max(need.rowCount, grid.rowCount), columnCount: Math.max(need.columnCount, grid.columnCount) };
    if (roomy.rowCount !== grid.rowCount || roomy.columnCount !== grid.columnCount) {
      await sheets.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [resize(roomy)] } });
    }
    // RAW: every value stays text, so nothing a client typed runs as a formula.
    await sheets.spreadsheets.values.update({ spreadsheetId: sheetId, range: `'${TAB}'!A1`, valueInputOption: "RAW", requestBody: { values: table } });
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: {
        requests: [
          resize(need),
          { repeatCell: { range: { sheetId: tab.sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: "userEnteredFormat.textFormat.bold" } },
        ],
      },
    });
    return table.length - 1;
  }

  async function run() {
    const { sheetId } = await settings();
    if (!sheetId) return { skipped: true };
    try {
      const rows = await write(sheetId);
      const syncedAt = new Date();
      await store.setMeta(META_ID, { lastSyncedAt: syncedAt, lastError: null, lastErrorAt: null, rows });
      return { rows, syncedAt };
    } catch (error) {
      const message = explain(error, await google.account());
      log.error?.("HR sheet backup failed:", error?.message || error);
      await store.setMeta(META_ID, { lastError: message, lastErrorAt: new Date() }).catch(() => {});
      throw new HrError(502, message);
    }
  }

  // One write at a time, in order.
  const queue = () => {
    const next = chain.then(run);
    chain = next.catch(() => {});
    return next;
  };

  return {
    TAB,
    /** Writes the sheet a few seconds from now; calls in the meantime are merged into one write. */
    schedule() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        queue().catch(() => {});
      }, delayMs);
      timer.unref?.();
    },
    /** Writes the sheet now and returns { rows, syncedAt }, or throws HrError(502) with what went wrong. */
    async syncNow() {
      clearTimeout(timer);
      timer = null;
      const { sheetId } = await settings();
      if (!sheetId) throw new HrError(400, "Connect a Google Sheet first.");
      return queue();
    },
    async status() {
      const [current, account] = await Promise.all([settings(), google.account()]);
      return {
        sheetUrl: current.sheetId ? sheetUrl(current.sheetId) : null,
        tab: TAB,
        account,
        lastSyncedAt: current.lastSyncedAt || null,
        rows: Number.isInteger(current.rows) ? current.rows : null,
        lastError: current.lastError || null,
        lastErrorAt: current.lastErrorAt || null,
      };
    },
    /**
     * Connects the sheet at `link` after a first full write proves Glow Hub can
     * edit it. An empty link disconnects the backup; the sheet itself is kept.
     */
    async connect(link) {
      const text = String(link ?? "").trim();
      if (!text) {
        await store.setMeta(META_ID, { sheetId: null, lastSyncedAt: null, rows: null, lastError: null, lastErrorAt: null });
        return this.status();
      }
      const sheetId = sheetIdFrom(text);
      if (!sheetId) throw new HrError(400, "Paste the link of a Google Sheet. It starts with https://docs.google.com/spreadsheets/.", { field: "sheet" });
      await chain;
      let rows;
      try {
        rows = await write(sheetId);
      } catch (error) {
        log.error?.("HR sheet backup could not connect:", error?.message || error);
        throw new HrError(400, explain(error, await google.account()), { field: "sheet" });
      }
      await store.setMeta(META_ID, { sheetId, lastSyncedAt: new Date(), rows, lastError: null, lastErrorAt: null });
      return this.status();
    },
    /** Resolves once nothing is waiting or writing (for tests). */
    async idle() {
      while (timer) await new Promise((resolve) => setTimeout(resolve, 5));
      await chain;
    },
  };
}

module.exports = { createSheetBackup, sheetIdFrom, explain, TAB, META_ID };
