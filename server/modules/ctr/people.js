// Keeps CTR's people collection (models/User.js) in step with Glow Hub. CTR
// stores who did what as references to that collection, so the hub copies the
// name, login and CTR role of everyone with CTR access into it:
//   - the person making a request, on every request (cached for a minute);
//   - everyone with access, at most once a minute, so lists show current names.
// People who lose access or are deactivated stay, marked inactive, so their
// past work keeps its name.
const User = require("./models/User");

const roleFor = (level) => (level === "manage" ? "admin" : "employee");

/**
 * @param listPeople  async () => active hub staff accounts { _id, name, email, username, role, modules, isOwner }
 * @param levelOf     (hubUser) => "view" | "edit" | "manage" | null
 */
function createPeopleMirror({ listPeople, levelOf, model = User, ttlMs = 60 * 1000, now = Date.now }) {
  const seen = new Map();
  let lastSync = 0;
  let syncing = null;

  async function syncAll() {
    const people = (await listPeople())
      .map((user) => ({ user, level: levelOf(user) }))
      .filter(({ level }) => level);
    const ids = people.map(({ user }) => user._id);
    if (people.length) {
      await model.bulkWrite(people.map(({ user, level }) => ({
        updateOne: {
          filter: { _id: user._id },
          update: { $set: {
            fullName: user.name,
            username: user.username || user.email || "",
            email: user.email || "",
            role: roleFor(level),
            level,
            isActive: true,
            hubAccount: true,
          } },
          upsert: true,
        },
      })));
    }
    await model.updateMany(
      { _id: { $nin: ids }, hubAccount: { $ne: false }, isActive: true },
      { $set: { isActive: false, level: null } },
    );
    lastSync = now();
    seen.clear();
  }

  /** Refreshes everyone when the last refresh is over a minute old. */
  function refresh() {
    if (now() - lastSync < ttlMs) return Promise.resolve();
    if (!syncing) syncing = syncAll().finally(() => { syncing = null; });
    return syncing;
  }

  /** The CTR record for the signed-in hub person (req.user from the hub). */
  async function current(hubUser) {
    const level = levelOf(hubUser);
    const id = hubUser._id;
    const person = { _id: id, fullName: hubUser.name, role: roleFor(level), level, isActive: true };
    const key = `${person.fullName}|${level}`;
    const cached = seen.get(String(id));
    if (!cached || cached.key !== key || now() - cached.at > ttlMs) {
      // The hub session holds no email or login; the full refresh fills those in.
      await model.updateOne(
        { _id: id },
        { $set: { fullName: person.fullName, role: person.role, level, isActive: true, hubAccount: true } },
        { upsert: true },
      );
      seen.set(String(id), { key, at: now() });
    }
    return person;
  }

  return { current, refresh, syncAll, roleFor };
}

module.exports = { createPeopleMirror, roleFor };
