const { summarizeThread } = require("./mail");
const { explainGoogleError } = require("./google");

// Keeps ETF's copy of each mailbox's recent threads up to date. The first sync of a mailbox
// takes the last FIRST_SYNC_DAYS days; after that Gmail's history says which threads changed.
// Only each thread's headers and a short preview are kept: bodies are read from Gmail when
// someone opens a thread.

const FIRST_SYNC_DAYS = 30;
const FIRST_SYNC_THREADS = 150;
const CHANGED_THREADS_MAX = 300;
const CONCURRENCY = 4;

const status = (error) => error?.response?.status || error?.status || error?.code;

async function inPool(items, size, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const item = items[next++]; await fn(item); }
  }));
}

function createSync({ store, google, now = () => new Date(), log = console }) {
  let running = null;

  const ourDomains = async () => new Set((await (await store.mailboxes()).distinct("domain")).map((domain) => domain.toLowerCase()));

  async function saveThread(threads, box, thread, ours) {
    const summary = summarizeThread(thread, ours);
    if (!summary) { await threads.deleteOne({ mailboxId: box._id, threadId: thread.id }); return; }
    const existing = await threads.findOne({ mailboxId: box._id, threadId: thread.id }, { projection: { handledAt: 1, waitingSince: 1, replyBy: 1 } });
    const handled = existing?.handledAt && existing.handledAt >= summary.lastMessageAt;
    const needsReply = summary.fromClient && !handled;
    // waitingSince: when the client's unanswered message arrived. Its end is a reply, timed for Reports.
    let waitingSince = existing?.waitingSince || null;
    const events = await store.events();
    const event = (type, extra) => events.insertOne({ type, mailboxId: box._id, mailbox: box.email, threadId: thread.id, subject: summary.subject,
      client: summary.client?.email || "", ...extra });
    if (needsReply && !waitingSince) {
      waitingSince = summary.lastMessageAt;
      await event("received", { at: summary.lastMessageAt });
    } else if (!needsReply && waitingSince && summary.lastFrom && !summary.fromClient && existing && !handled) {
      await event("replied", { at: summary.lastMessageAt, clientAt: waitingSince,
        minutes: Math.max(0, Math.round((summary.lastMessageAt - waitingSince) / 60000)), by: existing.replyBy || null });
      waitingSince = null;
    } else if (!needsReply) waitingSince = null;
    // Who replied from the hub, kept until Gmail shows their message.
    const replyBy = waitingSince ? existing?.replyBy || null : null;
    await threads.updateOne({ mailboxId: box._id, threadId: thread.id }, {
      $set: { ...summary, mailbox: box.email, domain: box.domain, needsReply: needsReply && !replyBy, waitingSince, replyBy, syncedAt: now() },
      $setOnInsert: { handledAt: null, handledBy: null, assignee: null },
    }, { upsert: true });
  }

  async function refreshThreads(box, gmail, ids, ours) {
    const threads = await store.threads();
    await inPool([...ids], CONCURRENCY, async (id) => {
      try {
        await saveThread(threads, box, await gmail.getThread(box.email, id, "metadata"), ours);
      } catch (error) {
        if (status(error) === 404) await threads.deleteOne({ mailboxId: box._id, threadId: id });
        else throw error;
      }
    });
  }

  async function firstSync(box, gmail, ours) {
    const { historyId } = await gmail.profile(box.email);
    const ids = new Set();
    let pageToken;
    do {
      const page = await gmail.listThreads(box.email, { q: `newer_than:${FIRST_SYNC_DAYS}d -in:spam -in:trash -in:drafts`, maxResults: 100, pageToken });
      for (const thread of page.threads || []) if (ids.size < FIRST_SYNC_THREADS) ids.add(thread.id);
      pageToken = ids.size < FIRST_SYNC_THREADS ? page.nextPageToken : null;
    } while (pageToken);
    await refreshThreads(box, gmail, ids, ours);
    return String(historyId);
  }

  async function changedSince(box, gmail) {
    const ids = new Set();
    let pageToken; let latest = box.historyId;
    do {
      const page = await gmail.listHistory(box.email, { startHistoryId: box.historyId, pageToken });
      for (const entry of page.history || []) {
        for (const kind of ["messagesAdded", "labelsAdded", "labelsRemoved"]) {
          for (const item of entry[kind] || []) if (item.message?.threadId) ids.add(item.message.threadId);
        }
      }
      if (page.historyId) latest = String(page.historyId);
      pageToken = page.nextPageToken;
    } while (pageToken && ids.size < CHANGED_THREADS_MAX);
    return { ids, latest };
  }

  /** Brings one mailbox up to date. Never throws: a failure is saved on the mailbox. */
  async function syncMailbox(box, gmail, ours) {
    const mailboxes = await store.mailboxes();
    try {
      let historyId;
      if (!box.syncedAt || !box.historyId) historyId = await firstSync(box, gmail, ours);
      else {
        try {
          const { ids, latest } = await changedSince(box, gmail);
          await refreshThreads(box, gmail, ids, ours);
          historyId = latest;
        } catch (error) {
          // Gmail keeps about a week of history: past that, start again from recent mail.
          if (status(error) !== 404) throw error;
          historyId = await firstSync(box, gmail, ours);
        }
      }
      await mailboxes.updateOne({ _id: box._id }, { $set: { historyId, syncedAt: now(), syncError: "", status: "connected", lastCheckAt: now(), lastError: "" } });
      return { email: box.email, ok: true };
    } catch (error) {
      const message = explainGoogleError(error);
      await mailboxes.updateOne({ _id: box._id }, { $set: { syncError: message, lastSyncTryAt: now() } });
      log.warn?.(`ETF: ${box.email} didn't sync: ${error?.message || error}`);
      return { email: box.email, ok: false, error: message };
    }
  }

  /** Every connected mailbox. One run at a time: a second call waits for the one running. */
  function syncAll() {
    if (running) return running;
    running = (async () => {
      const setup = google();
      if (!setup.configured) return { synced: 0, failed: 0, skipped: "not configured" };
      const mailboxes = await store.mailboxes();
      const boxes = await mailboxes.find({ status: { $in: ["connected", "untested"] } }).toArray();
      const ours = await ourDomains();
      const results = [];
      await inPool(boxes, 3, async (box) => { results.push(await syncMailbox(box, setup.gmail, ours)); });
      return { synced: results.filter((item) => item.ok).length, failed: results.filter((item) => !item.ok).length, at: now() };
    })().finally(() => { running = null; });
    return running;
  }

  /** One thread again, right after we send in it. */
  async function refreshOne(box, threadId) {
    const setup = google();
    if (!setup.configured) return;
    await refreshThreads(box, setup.gmail, [threadId], await ourDomains());
  }

  return { syncAll, syncMailbox, refreshOne, isRunning: () => Boolean(running) };
}

module.exports = { createSync, FIRST_SYNC_DAYS };
