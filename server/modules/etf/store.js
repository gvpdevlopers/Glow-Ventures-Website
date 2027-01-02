const { mongo } = require("mongoose");

// ETF's own database (MONGODB_URI_ETF). Raw collections, indexes made on first use.
class EtfError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; }
}
const notSetUp = () => new EtfError(503, "ETF is not set up yet: its database is missing. Ask the admin to add MONGODB_URI_ETF on the server.");
const CONNECT_TIMEOUT_MS = 8000;

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new EtfError(503, "The ETF database is not reachable. Try again shortly.")), ms);
  promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
});

function createMongoStore(getConnection) {
  let ready = null;
  const database = async () => {
    const connection = getConnection();
    if (!connection) throw notSetUp();
    if (connection.readyState !== 1) await withTimeout(connection.asPromise(), CONNECT_TIMEOUT_MS);
    const db = connection.db;
    ready ||= Promise.all([
      db.collection("etf_mailboxes").createIndex({ email: 1 }, { unique: true }),
      db.collection("etf_threads").createIndex({ mailboxId: 1, threadId: 1 }, { unique: true }),
      db.collection("etf_threads").createIndex({ needsReply: 1, lastMessageAt: -1 }),
      db.collection("etf_threads").createIndex({ lastMessageAt: -1 }),
      db.collection("etf_threads").createIndex({ "assignee.id": 1, lastMessageAt: -1 }),
      db.collection("etf_events").createIndex({ at: -1 }),
    ]).catch((error) => { ready = null; throw error; });
    await ready;
    return db;
  };
  return {
    mailboxes: async () => (await database()).collection("etf_mailboxes"),
    threads: async () => (await database()).collection("etf_threads"),
    events: async () => (await database()).collection("etf_events"),
    templates: async () => (await database()).collection("etf_templates"),
    meta: async () => (await database()).collection("etf_meta"),
  };
}

module.exports = { EtfError, notSetUp, createMongoStore, ObjectId: mongo.ObjectId };
