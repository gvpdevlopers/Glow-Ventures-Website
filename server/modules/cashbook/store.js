// Cash Book storage in its own database (MONGODB_URI_CASHBOOK).
//
// Each entry, chat message and team title is one document whose _id is the id
// the screen uses. The fields are kept exactly as the old data.json had them,
// so the screens did not need to change.

const COLLECTION_NAMES = Object.freeze({ txns: "cashbook_txns", chat: "cashbook_chat", profiles: "cashbook_profiles" });

const collectionName = (c) => {
  const name = COLLECTION_NAMES[c];
  if (!name) throw new Error(`Unknown Cash Book collection: ${c}`);
  return name;
};

const withoutId = ({ _id, ...rest }) => rest;

/** A store on a mongoose connection (see db/connections.js). */
function createMongoStore(getConnection) {
  const collection = async (c) => {
    const connection = getConnection();
    if (connection.readyState !== 1) await connection.asPromise();
    return connection.db.collection(collectionName(c));
  };

  return {
    async all(c) {
      const docs = await (await collection(c)).find({}).toArray();
      return Object.fromEntries(docs.map((doc) => [String(doc._id), withoutId(doc)]));
    },
    async get(c, id) {
      const doc = await (await collection(c)).findOne({ _id: id });
      return doc ? withoutId(doc) : null;
    },
    async put(c, id, doc) {
      await (await collection(c)).replaceOne({ _id: id }, { ...withoutId(doc), _id: id }, { upsert: true });
    },
    async remove(c, id) {
      await (await collection(c)).deleteOne({ _id: id });
    },
  };
}

/** The same store in memory, for tests. */
function createMemoryStore(seed = {}) {
  const data = { txns: {}, chat: {}, profiles: {}, ...JSON.parse(JSON.stringify(seed)) };
  const copy = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));
  return {
    data,
    async all(c) { collectionName(c); return copy(data[c]); },
    async get(c, id) { collectionName(c); return copy(data[c][id] || null); },
    async put(c, id, doc) { collectionName(c); data[c][id] = copy(doc); },
    async remove(c, id) { collectionName(c); delete data[c][id]; },
  };
}

module.exports = { COLLECTION_NAMES, createMongoStore, createMemoryStore };
