const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const { CashbookError, planWrite } = require("./rules");
const { moduleLevel } = require("../../utils/moduleAccess");

// Cash Book (Glow Hub Phase 2). Mounted at /api/m/cashbook behind `protect` and
// requireModule("cashbook"), so every request already has a signed-in person
// with at least view access, and every change has at least edit access.
//
//   GET  /me      the signed-in person as the Cash Book screen knows them
//   POST /write   one change: { c, op, id, data } (see rules.js)
//   GET  /stream  Server-Sent Events: the accounts, txns and chat collections,
//                 sent in full on connect and after every change
//
// Levels: manage = the Boss (sees and changes everything), edit = team member,
// view = sees what a team member sees and cannot change anything.

const HEARTBEAT_MS = 25_000;
// Streams end after a while so the browser reconnects through `protect` again,
// which notices a signed-out or deactivated account.
const STREAM_MAX_MS = 10 * 60_000;

const counts = (t) => Boolean(t) && !t.deleted && t.status !== "rejected";
const isBoxTake = (t) => counts(t) && t.type === "in" && t.source === "box";
const rupees = (n) => `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n)}`;

/**
 * Entry numbers and the cash box, which need every entry: a new entry gets the
 * next number (two people adding at once no longer share one), and cash taken
 * from the box can't be more than is left in it, as the screen already checks.
 */
function settleEntry(plan, current, all) {
  if (!current) plan.doc.no = Object.values(all).reduce((max, t) => Math.max(max, Number(t && t.no) || 0), 0) + 1;
  const doc = plan.doc;
  if (!isBoxTake(doc) || (isBoxTake(current) && doc.amount <= Number(current.amount))) return;
  let left = 0;
  for (const [id, t] of Object.entries(all)) {
    if (id === plan.id || !counts(t)) continue;
    if (t.type === "client") left += Number(t.amount) || 0;
    else if (isBoxTake(t)) left -= Number(t.amount) || 0;
  }
  left = Math.round(left * 100) / 100;
  if (doc.amount > left) throw new CashbookError(409, `Only ${rupees(Math.max(0, left))} is left in the cash box.`);
}

const roleFor = (level) => (level === "manage" ? "admin" : "staff");

/** The Cash Book account for one hub person, in the shape the screen expects. */
function accountFor(user, profiles = {}) {
  const level = moduleLevel(user, "cashbook");
  if (!level) return null;
  const id = String(user._id);
  return {
    username: id,
    login: user.username || user.email || "",
    name: user.name,
    role: roleFor(level),
    title: profiles[id]?.title || "",
    readOnly: level === "view",
    // The screen checks these exist; nothing secret is sent.
    hash: "-",
    salt: "-",
  };
}

/**
 * @param store        see store.js
 * @param listPeople   async () => hub accounts that may have Cash Book access
 */
function createCashbookRouter({ store, listPeople }) {
  const router = express.Router();
  const clients = new Set();

  const accounts = async () => {
    const [people, profiles] = await Promise.all([listPeople(), store.all("profiles")]);
    const out = {};
    for (const person of people) {
      const account = accountFor(person, profiles);
      if (account) out[account.username] = account;
    }
    return out;
  };

  const collection = (c) => (c === "accounts" ? accounts() : store.all(c));

  const send = (client, message) => {
    if (client.res.writableEnded || client.res.destroyed) {
      clients.delete(client);
      return;
    }
    client.res.write(`data: ${JSON.stringify(message)}\n\n`);
  };

  // Everyone with Cash Book access sees every entry, as in the old app. Before
  // each update, streams of people who have since lost access are closed.
  const broadcast = async (c) => {
    if (!clients.size) return;
    const [message, people] = await Promise.all([
      collection(c).then((docs) => ({ type: "col", c, docs })),
      listPeople(),
    ]);
    const allowed = new Set(people.filter((person) => moduleLevel(person, "cashbook")).map((person) => String(person._id)));
    for (const client of clients) {
      if (!allowed.has(client.user)) {
        clients.delete(client);
        client.res.end();
        continue;
      }
      send(client, message);
    }
  };

  const me = async (req) => {
    const profile = await store.get("profiles", String(req.user._id));
    return accountFor(req.user, { [String(req.user._id)]: profile || {} });
  };

  router.use(express.json({ limit: "200kb" }), rejectUnsafeKeys);

  router.get("/me", async (req, res, next) => {
    try {
      // The full account list carries the hub login name, which req.user lacks.
      const account = (await accounts())[String(req.user._id)] || await me(req);
      res.set("Cache-Control", "no-store").json({ account });
    } catch (error) {
      next(error);
    }
  });

  // Cash in the box for the hub home, worked out as the app's boxState() does:
  // client payments in, minus cash the team took from the box.
  router.get("/summary", async (req, res, next) => {
    try {
      let collected = 0;
      let taken = 0;
      for (const t of Object.values(await store.all("txns") || {})) {
        if (!t || t.deleted || t.status === "rejected") continue;
        const amount = Number(t.amount) || 0;
        if (t.type === "client") collected += amount;
        else if (t.type === "in" && t.source === "box") taken += amount;
      }
      const round = (n) => Math.round(n * 100) / 100;
      res.set("Cache-Control", "no-store").json({ collected: round(collected), taken: round(taken), left: round(collected - taken) });
    } catch (error) {
      next(error);
    }
  });

  router.post("/write", async (req, res, next) => {
    try {
      if (!req.is("application/json")) throw new CashbookError(415, "JSON only.");
      const writer = await me(req);
      if (!writer || writer.readOnly) throw new CashbookError(403, "You can view the Cash Book but not change it.");
      const { c, id } = req.body || {};
      let current = null;
      if (c === "accounts") current = (await accounts())[String(id || "")] || null;
      else if (c === "txns" || c === "chat") current = id ? await store.get(c, String(id)) : null;

      const plan = planWrite(writer, req.body, current);
      if (plan.c === "txns" && !plan.remove) settleEntry(plan, current, (await store.all("txns")) || {});
      if (plan.remove) await store.remove(plan.c, plan.id);
      else await store.put(plan.c, plan.id, plan.doc);

      res.set("Cache-Control", "no-store").json({ id: plan.id });
      broadcast(plan.c === "profiles" ? "accounts" : plan.c).catch((error) => console.error("Cash Book broadcast:", error.message));
    } catch (error) {
      next(error);
    }
  });

  router.get("/stream", async (req, res, next) => {
    let snapshot;
    try {
      snapshot = await Promise.all(["accounts", "txns", "chat"].map(async (c) => ({ type: "col", c, docs: await collection(c) })));
    } catch (error) {
      next(error);
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    });
    const client = { res, user: String(req.user._id) };
    clients.add(client);
    for (const message of snapshot) send(client, message);

    const heartbeat = setInterval(() => {
      if (res.writableEnded) return;
      res.write(": ping\n\n");
    }, HEARTBEAT_MS);
    const expiry = setTimeout(() => res.end(), STREAM_MAX_MS);
    const close = () => {
      clearInterval(heartbeat);
      clearTimeout(expiry);
      clients.delete(client);
    };
    req.on("close", close);
    res.on("error", close);
  });

  router.use((req, res) => res.status(404).json({ error: "Not found." }));

  // eslint-disable-next-line no-unused-vars
  router.use((error, req, res, next) => {
    if (error instanceof CashbookError) return res.status(error.status).json({ error: error.message });
    if (error?.type === "entity.too.large") return res.status(413).json({ error: "Too large." });
    if (error?.type === "entity.parse.failed") return res.status(400).json({ error: "Bad JSON." });
    console.error("Cash Book:", error);
    return res.status(500).json({ error: "Server error. Try again." });
  });

  router.clients = clients;
  return router;
}

module.exports = { createCashbookRouter, accountFor, roleFor };
