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
  return {
    async mailboxes() {
      const connection = getConnection();
      if (!connection) throw notSetUp();
      if (connection.readyState !== 1) await withTimeout(connection.asPromise(), CONNECT_TIMEOUT_MS);
      const collection = connection.db.collection("etf_mailboxes");
      ready ||= collection.createIndex({ email: 1 }, { unique: true }).catch((error) => { ready = null; throw error; });
      await ready;
      return collection;
    },
  };
}

module.exports = { EtfError, notSetUp, createMongoStore, ObjectId: mongo.ObjectId };
