// HR storage, all in the HR database (MONGODB_URI_HR, the HR department's own cluster):
//
//   hr_pages               one document per editable page or form (hiring process, billing form)
//   hr_billing_responses   what clients sent through the billing form
//   hr_meta                counters and settings (response numbers, Google Sheet backup)
//   hr_candidates          the hiring pipeline: candidates, their stage and timeline (candidates.js)
//
// Saves of pages, forms and responses carry the revision or version they started
// from. If someone else saved in the meantime the save is refused, so nobody
// overwrites changes they never saw.

const { HrError } = require("./hiringProcess");

const COLLECTIONS = Object.freeze({ pages: "hr_pages", responses: "hr_billing_responses", meta: "hr_meta", candidates: "hr_candidates" });
const CANDIDATE_LIMIT = 2000;
const CONNECT_TIMEOUT_MS = 8000;
const LIST_LIMIT = 2000;
// Left out of response lists: they are only needed on a response's own page.
const LIST_PROJECTION = { agreement: 0, history: 0, submitted: 0, acceptedFrom: 0 };

const conflict = (what = "this page") => new HrError(409, `Someone else saved ${what} while you were editing. Reload to see their changes, then make yours again.`);
const notSetUp = () => new HrError(503, "HR is not set up yet: its database is missing. Ask the admin to add MONGODB_URI_HR on the server.");

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new HrError(503, "The HR database is not reachable. Try again shortly.")), ms);
  promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
});

const isResponseId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);

/**
 * A store on a mongoose connection (see db/connections.js). `getConnection`
 * returns null when HR has no database of its own; every call then answers 503.
 */
function createMongoStore(getConnection) {
  let indexesReady = null;
  const database = async () => {
    const connection = getConnection();
    if (!connection) throw notSetUp();
    if (connection.readyState !== 1) await withTimeout(connection.asPromise(), CONNECT_TIMEOUT_MS);
    return connection;
  };
  const collection = async (name) => (await database()).db.collection(COLLECTIONS[name]);
  const responses = async () => {
    const found = await collection("responses");
    indexesReady ??= Promise.all([
      found.createIndex({ createdAt: -1 }),
      found.createIndex({ status: 1, createdAt: -1 }),
    ]).catch((error) => { indexesReady = null; throw error; });
    await indexesReady;
    return found;
  };
  const objectId = (id) => {
    const { mongo } = require("mongoose");
    return new mongo.ObjectId(id);
  };
  const plain = (doc) => (doc ? { ...doc, _id: String(doc._id) } : null);

  return {
    async get(id) {
      return (await collection("pages")).findOne({ _id: id });
    },
    /** Saves `doc` if the stored revision is still `revision` (0 when nothing is stored yet). Returns the new revision. */
    async save(id, doc, revision) {
      const pages = await collection("pages");
      const next = revision + 1;
      if (revision === 0) {
        try {
          await pages.insertOne({ ...doc, _id: id, revision: next });
        } catch (error) {
          if (error?.code === 11000) throw conflict();
          throw error;
        }
        return next;
      }
      const result = await pages.replaceOne({ _id: id, revision }, { ...doc, revision: next });
      if (result.matchedCount === 0) throw conflict();
      return next;
    },

    /** Stores a new response and gives it the next reference number. */
    async addResponse(doc) {
      const counter = await (await collection("meta")).findOneAndUpdate(
        { _id: "billing-counter" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" },
      );
      // The driver returns the updated counter document itself.
      const number = counter?.value;
      if (!Number.isInteger(number)) throw new Error("Could not number the billing response.");
      const saved = { ...doc, number, version: 1 };
      const result = await (await responses()).insertOne(saved);
      return plain({ ...saved, _id: result.insertedId });
    },
    async listResponses() {
      const docs = await (await responses()).find({}, { projection: LIST_PROJECTION }).sort({ createdAt: -1 }).limit(LIST_LIMIT).toArray();
      return docs.map(plain);
    },
    /** Every response with its full record, oldest first, for exports and the sheet backup. */
    async allResponses() {
      const docs = await (await responses()).find({}, { projection: { agreement: 0 } }).sort({ createdAt: 1 }).toArray();
      return docs.map(plain);
    },
    async getResponse(id) {
      if (!isResponseId(id)) return null;
      return plain(await (await responses()).findOne({ _id: objectId(id) }));
    },
    /** Applies `set` if the response is still at `version`; adds `entry` to its history. Returns the updated response. */
    async updateResponse(id, version, set, entry) {
      if (!isResponseId(id)) return null;
      const updated = await (await responses()).findOneAndUpdate(
        { _id: objectId(id), version },
        { $set: set, $inc: { version: 1 }, $push: { history: { $each: [entry], $slice: -50 } } },
        { returnDocument: "after" },
      );
      if (updated) return plain(updated);
      if (await this.getResponse(id)) throw conflict("this response");
      return null;
    },
    async removeResponse(id) {
      if (!isResponseId(id)) return false;
      return (await (await responses()).deleteOne({ _id: objectId(id) })).deletedCount === 1;
    },
    async countResponses(filter = {}) {
      return (await responses()).countDocuments(filter);
    },
    async recentResponses(since, limit = 20) {
      const docs = await (await responses()).find({ createdAt: { $gte: since } }, { projection: LIST_PROJECTION }).sort({ createdAt: -1 }).limit(limit).toArray();
      return docs.map(plain);
    },

    async listCandidates() {
      const docs = await (await collection("candidates")).find({}).sort({ updatedAt: -1 }).limit(CANDIDATE_LIMIT).toArray();
      return docs.map(plain);
    },
    async getCandidate(id) {
      if (!isResponseId(id)) return null;
      return plain(await (await collection("candidates")).findOne({ _id: objectId(id) }));
    },
    async addCandidate(doc) {
      const saved = { ...doc, version: 1 };
      const result = await (await collection("candidates")).insertOne(saved);
      return plain({ ...saved, _id: result.insertedId });
    },
    /** Applies `set` if the candidate is still at `version`; adds `entry` to their timeline. */
    async updateCandidate(id, version, set, entry) {
      if (!isResponseId(id)) return null;
      const updated = await (await collection("candidates")).findOneAndUpdate(
        { _id: objectId(id), version },
        { $set: set, $inc: { version: 1 }, $push: { history: { $each: [entry], $slice: -50 } } },
        { returnDocument: "after" },
      );
      if (updated) return plain(updated);
      if (await this.getCandidate(id)) throw conflict("this candidate");
      return null;
    },
    async removeCandidate(id) {
      if (!isResponseId(id)) return false;
      return (await (await collection("candidates")).deleteOne({ _id: objectId(id) })).deletedCount === 1;
    },

    async getMeta(id) {
      return (await collection("meta")).findOne({ _id: id });
    },
    async setMeta(id, fields) {
      await (await collection("meta")).updateOne({ _id: id }, { $set: fields }, { upsert: true });
    },
  };
}

/** The same store in memory, for tests. */
function createMemoryStore(seed = {}) {
  const data = new Map(Object.entries(JSON.parse(JSON.stringify(seed))));
  const responses = new Map();
  const meta = new Map();
  const candidates = new Map();
  let counter = 0;
  let lastId = 0;
  const copy = (value) => (value == null ? null : structuredClone(value));
  const listView = ({ agreement, history, submitted, acceptedFrom, ...rest }) => copy(rest);
  const newest = () => [...responses.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.number - a.number);
  return {
    data,
    responses,
    meta,
    async get(id) { return copy(data.get(id)); },
    async save(id, doc, revision) {
      const current = data.get(id);
      if ((current?.revision || 0) !== revision) throw conflict();
      const next = revision + 1;
      data.set(id, { ...copy(doc), _id: id, revision: next });
      return next;
    },
    async addResponse(doc) {
      counter += 1;
      lastId += 1;
      const saved = { ...copy(doc), _id: lastId.toString(16).padStart(24, "0"), number: counter, version: 1 };
      responses.set(saved._id, saved);
      return copy(saved);
    },
    async listResponses() { return newest().map(listView); },
    async allResponses() { return newest().reverse().map(({ agreement, ...rest }) => copy(rest)); },
    async getResponse(id) { return copy(responses.get(id) || null); },
    async updateResponse(id, version, set, entry) {
      const current = responses.get(id);
      if (!current) return null;
      if (current.version !== version) throw conflict("this response");
      const next = { ...current, ...copy(set), version: version + 1, history: [...(current.history || []), copy(entry)].slice(-50) };
      responses.set(id, next);
      return copy(next);
    },
    async removeResponse(id) { return responses.delete(id); },
    async countResponses(filter = {}) {
      return [...responses.values()].filter((doc) => Object.entries(filter).every(([key, value]) => doc[key] === value)).length;
    },
    async recentResponses(since, limit = 20) {
      return newest().filter((doc) => new Date(doc.createdAt) >= since).slice(0, limit).map(listView);
    },
    async listCandidates() { return [...candidates.values()].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)).map(copy); },
    async getCandidate(id) { return copy(candidates.get(id) || null); },
    async addCandidate(doc) {
      lastId += 1;
      const saved = { ...copy(doc), _id: lastId.toString(16).padStart(24, "0"), version: 1 };
      candidates.set(saved._id, saved);
      return copy(saved);
    },
    async updateCandidate(id, version, set, entry) {
      const current = candidates.get(id);
      if (!current) return null;
      if (current.version !== version) throw conflict("this candidate");
      const next = { ...current, ...copy(set), version: version + 1, history: [...(current.history || []), copy(entry)].slice(-50) };
      candidates.set(id, next);
      return copy(next);
    },
    async removeCandidate(id) { return candidates.delete(id); },
    async getMeta(id) { return copy(meta.get(id) || null); },
    async setMeta(id, fields) { meta.set(id, { ...(meta.get(id) || { _id: id }), ...copy(fields) }); },
  };
}

module.exports = { COLLECTIONS, createMongoStore, createMemoryStore, isResponseId };
