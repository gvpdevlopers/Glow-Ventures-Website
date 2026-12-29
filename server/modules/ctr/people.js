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

const escapeRegExp = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Shared database (CTR_SHARED_DB=true): the hub and the old CTR app use the
 * same database, so the hub must leave the old app's people alone. Each hub
 * person is linked once to a CTR login, saved as hubUserId on that login:
 *   1. a login already linked to them;
 *   2. else an unlinked login with the same email, then the same username;
 *   3. else a new login for them, with a password nobody knows, so they sign
 *      in through Glow Hub only and their work shows their name in both apps.
 * The hub never changes a linked login's name, role or status; CTR access in
 * the hub comes from the hub level alone.
 *
 * @param findPerson  async (id) => hub account { _id, name, email, username } or null
 * @param levelOf     (hubUser) => "view" | "edit" | "manage" | null
 * @param hashPassword async (text) => a bcrypt hash
 */
function createSharedPeople({ findPerson, levelOf, hashPassword, model = User, ttlMs = 60 * 1000, now = Date.now, randomPassword }) {
  const links = new Map();
  const pending = new Map();
  const logins = () => model.collection;

  async function freeUsername(base) {
    const root = String(base || "member").trim().toLowerCase().replace(/\s+/g, ".").slice(0, 60) || "member";
    for (let n = 0; n < 50; n += 1) {
      const name = n === 0 ? root : `${root}.hub${n === 1 ? "" : n}`;
      if (!(await logins().findOne({ username: name }, { projection: { _id: 1 } }))) return name;
    }
    throw new Error("Could not find a free CTR username.");
  }

  async function claim(filter, key) {
    const login = await logins().findOneAndUpdate(
      { ...filter, hubUserId: { $exists: false } },
      { $set: { hubUserId: key } },
      { returnDocument: "after", sort: { createdAt: 1 } },
    );
    return login?.value === undefined ? login : login.value;
  }

  async function link(hubUser, level) {
    const key = String(hubUser._id);
    const linked = await logins().findOne({ hubUserId: key });
    if (linked) return linked;
    const account = (await findPerson(hubUser._id)) || { name: hubUser.name };
    const email = String(account.email || "").trim();
    const username = String(account.username || "").trim();
    let login = null;
    if (email) login = await claim({ email: new RegExp(`^${escapeRegExp(email)}$`, "i") }, key);
    if (!login && username) login = await claim({ username }, key);
    if (login) return login;
    for (let tries = 0; tries < 3; tries += 1) {
      const at = new Date(now());
      const doc = {
        fullName: account.name || hubUser.name || "Glow Hub member",
        username: await freeUsername(username || email.split("@")[0] || account.name),
        email,
        passwordHash: await hashPassword(randomPassword()),
        tokenVersion: 0,
        role: roleFor(level),
        isActive: true,
        createdByAdminId: null,
        lastLogin: null,
        hubUserId: key,
        createdAt: at,
        updatedAt: at,
      };
      try {
        const { insertedId } = await logins().insertOne(doc);
        return { ...doc, _id: insertedId };
      } catch (error) {
        if (error?.code !== 11000) throw error;
        const raced = await logins().findOne({ hubUserId: key });
        if (raced) return raced;
      }
    }
    throw new Error("Could not create a CTR login for this person.");
  }

  /** The CTR record for the signed-in hub person: their linked CTR login. */
  async function current(hubUser) {
    const level = levelOf(hubUser);
    const key = String(hubUser._id);
    let cached = links.get(key);
    if (!cached || now() - cached.at > ttlMs) {
      if (!pending.has(key)) pending.set(key, link(hubUser, level).finally(() => pending.delete(key)));
      const login = await pending.get(key);
      cached = { id: login._id, fullName: login.fullName || hubUser.name, at: now() };
      links.set(key, cached);
    }
    return { _id: cached.id, fullName: cached.fullName, role: roleFor(level), level, isActive: true };
  }

  return { current, refresh: () => Promise.resolve(), syncAll: () => Promise.resolve(), roleFor };
}

module.exports = { createPeopleMirror, createSharedPeople, roleFor };
