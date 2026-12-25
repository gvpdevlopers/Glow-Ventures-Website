// Team Tasks storage, all in its own database (MONGODB_URI_TASKS):
//
//   tasks_items      one document per task, with its checklist, links and updates thread
//   tasks_reports    one per person, date and report slot (_id "userId:YYYY-MM-DD:slot")
//   tasks_schedules  one per person: which reports they send and when (_id = user id)
//   tasks_days       leave, half days and holidays
//   tasks_reviews    month-end reviews (_id "userId:YYYY-MM")
//   tasks_nudges     "please send your report" reminders a lead sent
//   tasks_meta       the task number counter and the module settings
//
// Without MONGODB_URI_TASKS every call answers 503 "not set up", like HR.

const { TaskError } = require("./rules");

const NAMES = Object.freeze({
  items: "tasks_items", reports: "tasks_reports", schedules: "tasks_schedules", days: "tasks_days",
  reviews: "tasks_reviews", nudges: "tasks_nudges", meta: "tasks_meta",
});
const CONNECT_TIMEOUT_MS = 8000;

const notSetUp = () => new TaskError(503, "Team Tasks is not set up yet: its database is missing. Ask the admin to add MONGODB_URI_TASKS on the server.");

const withTimeout = (promise, ms) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new TaskError(503, "The Team Tasks database is not reachable. Try again shortly.")), ms);
  promise.then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
});

const INDEXES = {
  items: [
    [{ "assignees.id": 1, status: 1 }],
    [{ "createdBy.id": 1, createdAt: -1 }],
    [{ status: 1, dueDate: 1 }],
    [{ number: 1 }, { unique: true }],
    [{ updatedAt: -1 }],
  ],
  reports: [[{ date: 1, userId: 1 }], [{ userId: 1, date: -1 }]],
  days: [[{ date: 1, userId: 1 }, { unique: true }]],
  reviews: [[{ month: 1 }]],
  nudges: [[{ to: 1, at: -1 }], [{ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }]],
};

/**
 * `getConnection` returns a mongoose connection, or null when Team Tasks has no
 * database of its own. Returns the raw MongoDB collections by short name.
 */
function createMongoStore(getConnection) {
  let ready = null;
  const database = async () => {
    const connection = getConnection();
    if (!connection) throw notSetUp();
    if (connection.readyState !== 1) await withTimeout(connection.asPromise(), CONNECT_TIMEOUT_MS);
    return connection.db;
  };
  return {
    async collections() {
      const db = await database();
      const all = Object.fromEntries(Object.entries(NAMES).map(([key, name]) => [key, db.collection(name)]));
      ready ??= Promise.all(Object.entries(INDEXES).flatMap(([key, list]) => list.map(([spec, options]) => all[key].createIndex(spec, options || {}))))
        .catch((error) => { ready = null; throw error; });
      await ready;
      return all;
    },
    /** The next task number: T-1, T-2, ... */
    async nextNumber() {
      const { meta } = await this.collections();
      const result = await meta.findOneAndUpdate({ _id: "counter" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after" });
      return (result?.value ?? result)?.seq;
    },
  };
}

module.exports = { NAMES, createMongoStore, notSetUp };
