// Disposable stack for the browser end-to-end tests (client/e2e). Never touches a configured database:
// it starts its own MongoDB in a temporary folder, seeds test accounts, runs the API and the dashboard,
// prints one JSON "ready" line, and removes everything when it gets "stop" on stdin (or its parent exits).
//
//   node scripts/e2eStack.js --start
//
// MongoDB binary: E2E_MONGOD, else the default Windows install path, else "mongod" on PATH.
const fs = require("node:fs/promises");
const { writeFileSync } = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const net = require("node:net");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");

const root = path.resolve(__dirname, "../..");
const PREFIX = "glow-e2e-";
const PASSWORD = "E2e-Local-Only-2026!";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function freePort() {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

function mongodBinary() {
  if (process.env.E2E_MONGOD) return process.env.E2E_MONGOD;
  const windows = "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe";
  return process.platform === "win32" ? windows : "mongod";
}

// Nothing from the developer's shell or .env may reach the API: no real database, payment or API key.
function isolateEnvironment(directory, { mongoPort, apiPort, uiPort }) {
  for (const key of Object.keys(process.env)) {
    if (/^(MONGO|MONGODB_|RAZORPAY_|SMMQUALITY_|APIFY_|YOUTUBE_|GSC_|GOOGLE_|CTR_|ADMIN_|MIGRATION_|HUB_)/.test(key)) delete process.env[key];
  }
  const envFile = path.join(directory, "empty.env");
  writeFileSync(envFile, "# intentionally empty: e2e settings come from e2eStack.js\n");
  const db = (name) => `mongodb://127.0.0.1:${mongoPort}/${name}?directConnection=true`;
  const ui = `http://localhost:${uiPort}`;
  Object.assign(process.env, {
    ENV_FILE: envFile,
    NODE_ENV: "development", CI: "true", PORT: String(apiPort), CLIENT_URL: ui, AUTH_COOKIE_SAME_SITE: "lax",
    JWT_SECRET: randomBytes(32).toString("hex"), CTR_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
    MONGO_URI: db("e2e_core"), MONGODB_URI_RANKING: db("e2e_ranking"), MONGODB_URI_CASHBOOK: db("e2e_cashbook"),
    MONGODB_URI_RELAY: db("e2e_relay"), MONGODB_URI_CTR: db("e2e_ctr"), MONGODB_URI_HR: db("e2e_hr"), MONGODB_URI_TASKS: db("e2e_tasks"), MONGODB_URI_ETF: db("e2e_etf"),
    RAZORPAY_KEY_ID: "e2e_local_only", RAZORPAY_KEY_SECRET: "e2e_local_only", RAZORPAY_WEBHOOK_SECRET: "e2e_local_only",
    GLOW_DEV_API: "off", // the dev server must never start an API of its own here
    ENABLE_SCHEDULED_ACTIVATION: "false", GSC_SCHEDULER_ENABLED: "false", YOUTUBE_SCHEDULER_ENABLED: "false",
    VITE_API_URL: `http://localhost:${apiPort}/api`,
  });
  for (const [key, value] of Object.entries(process.env)) {
    if (/^MONGO/.test(key) && !value.startsWith(`mongodb://127.0.0.1:${mongoPort}/`)) throw new Error(`Refusing to start: ${key} is not the disposable database.`);
  }
  return ui;
}

async function seed(mongoose) {
  const bcrypt = require("bcryptjs");
  const User = require("../models/User");
  const Service = require("../models/Service");
  const Order = require("../models/Order");
  const initial = require("../utils/initialSeoDevelopmentServices");
  for (const service of initial) await new Service({ ...service, isActive: true }).save();
  const services = await Service.find({ isActive: true }).sort({ name: 1 });
  const hash = await bcrypt.hash(PASSWORD, 10);
  const everything = { mode: "groups", groups: ["content", "seo", "development"], serviceIds: [] };
  const [owner, staff, viewer, client, client2, outsider] = await User.create([
    { name: "E2E Owner", email: "owner@e2e.invalid", username: "e2e.owner", password: hash, role: "admin", isOwner: true, isActive: true },
    { name: "E2E Staff", email: "staff@e2e.invalid", username: "e2e.staff", password: hash, role: "employee", isActive: true,
      modules: [{ key: "content", level: "edit" }, { key: "cashbook", level: "edit" }, { key: "relay", level: "edit" }] },
    { name: "E2E Viewer", email: "viewer@e2e.invalid", username: "e2e.viewer", password: hash, role: "employee", isActive: true,
      modules: [{ key: "relay", level: "view" }, { key: "cashbook", level: "view" }, { key: "tasks", level: "view" }] },
    { name: "E2E Client", email: "client@e2e.invalid", username: "e2e.client", password: hash, role: "client", isActive: true, serviceAccess: everything },
    // For access tests: a second client who must never see the first client's orders,
    // and a staff member with no modules ticked.
    { name: "E2E Other Client", email: "client2@e2e.invalid", username: "e2e.client2", password: hash, role: "client", isActive: true, serviceAccess: everything },
    { name: "E2E No Modules", email: "outsider@e2e.invalid", username: "e2e.outsider", password: hash, role: "employee", isActive: true, modules: [] },
  ]);
  let firstOrder;
  // Enough orders to need a second page in the admin list (25 a page).
  const statuses = ["pending", "in_progress", "completed", "on_hold", "processing"];
  for (let i = 0; i < 30; i++) {
    const svc = services[i % services.length];
    const order = new Order({
      client: client._id, service: svc._id, orderNumber: `GV-E2E-${String(1000 + i)}`, quantity: 1,
      paymentMethod: i % 3 === 0 ? "cod" : "online", orderStatus: statuses[i % statuses.length], paymentStatus: i % 4 === 0 ? "paid" : "pending",
      amount: 1000 * (i + 1), subtotal: Math.round((1000 * (i + 1)) / 1.18),
      serviceSnapshot: { serviceId: svc._id, name: svc.name, slug: svc.slug, category: svc.category, description: svc.description, pricingType: svc.pricingType, basePrice: svc.basePrice || 0, unit: svc.unit },
    });
    await order.save();
    firstOrder ??= order;
    await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: new Date(Date.now() - i * 86400000) } });
  }
  // SMM Support: a few requests so the queue, filters and dialogs have something to show.
  const relay = mongoose.connection.client.db("e2e_relay").collection("supportrequests");
  const at = new Date().toISOString();
  await relay.insertMany(["refill", "speedup", "cancellation"].map((type, i) => ({
    orderId: String(700100 + i), type, channel: "whatsapp", notes: "", status: "pending", version: 0, createdAt: at, updatedAt: at,
    order: { orderId: String(700100 + i), user: `buyer_${i}`, charge: 2.5, link: "https://example.com/post", startCount: 100, current: null, quantity: 1000, finalQuantity: null, service: "Instagram Views", orderStatus: "In progress", remains: 200, createdAt: at, mode: "Auto" },
    createdBy: { id: String(staff._id), name: staff.name }, assignedTo: { id: String(staff._id), name: staff.name }, archivedAt: null, refundAmount: null,
    history: [{ at, action: "Logged request", kind: "created", by: "team", actorId: String(staff._id), actorName: staff.name }],
  })));
  return { owner, staff, viewer, client, client2, outsider, services, firstOrder };
}

async function main() {
  if (process.argv[2] !== "--start") {
    console.log("Use --start to run the disposable end-to-end stack. Send \"stop\" on stdin to remove it.");
    return;
  }
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), PREFIX));
  const ports = { mongoPort: await freePort(), apiPort: await freePort(), uiPort: await freePort() };
  const child = spawn(mongodBinary(), ["--dbpath", directory, "--bind_ip", "127.0.0.1", "--port", String(ports.mongoPort),
    "--replSet", "glowE2E", "--quiet", "--logpath", path.join(directory, "mongod.log")], { windowsHide: true, stdio: "ignore" });
  const exited = once(child, "exit").catch(() => undefined);
  let spawnError; child.on("error", (error) => { spawnError = error; });
  let client, vite, mongoose, server, stopping = false;

  const cleanup = async () => {
    if (stopping) return;
    stopping = true;
    await vite?.close().catch(() => {});
    await new Promise((resolve) => (server ? server.close(() => resolve()) : resolve())).catch(() => {});
    await mongoose?.disconnect().catch(() => {});
    await client?.close().catch(() => {});
    if (child.exitCode === null) child.kill();
    await exited;
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith(PREFIX)) throw new Error("Unsafe e2e cleanup target");
    await fs.rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  const stop = () => cleanup().then(() => console.log("e2e stack stopped")).catch((error) => console.error("cleanup:", error.message)).finally(() => process.exit(0));

  try {
    const ui = isolateEnvironment(directory, ports);
    mongoose = require("mongoose");
    const adminUri = `mongodb://127.0.0.1:${ports.mongoPort}/admin?directConnection=true`;
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      if (spawnError) throw new Error(`Could not start mongod (${spawnError.message}). Set E2E_MONGOD to its path.`);
      if (child.exitCode !== null) throw new Error("Disposable MongoDB exited during startup");
      try { client = new mongoose.mongo.MongoClient(adminUri, { serverSelectionTimeoutMS: 500 }); await client.connect(); break; }
      catch { await client?.close(); client = null; await wait(150); }
    }
    if (!client) throw new Error("Disposable MongoDB startup timed out");
    await client.db("admin").command({ replSetInitiate: { _id: "glowE2E", members: [{ _id: 0, host: `127.0.0.1:${ports.mongoPort}` }] } });
    while (!(await client.db("admin").command({ hello: 1 })).isWritablePrimary) {
      if (Date.now() > deadline) throw new Error("Disposable replica set startup timed out");
      await wait(100);
    }

    await mongoose.connect(process.env.MONGO_URI);
    const seeded = await seed(mongoose);

    // The API listens on PORT when required; keep a handle so it can be closed.
    const http = require("node:http");
    const listen = http.Server.prototype.listen;
    http.Server.prototype.listen = function patched(...args) { server = this; return listen.apply(this, args); };
    require("../server");
    http.Server.prototype.listen = listen;
    const api = `http://localhost:${ports.apiPort}/api`;
    for (;;) {
      try { if ((await fetch(`${api}/health`)).ok) break; } catch { /* not up yet */ }
      if (Date.now() > deadline + 20000) throw new Error("API did not start");
      await wait(150);
    }

    const { createServer } = await import(pathToFileURL(path.join(root, "client/node_modules/vite/dist/node/index.js")).href);
    vite = await createServer({ root: path.join(root, "client"), cacheDir: path.join(directory, "vite-cache"), configLoader: "native",
      server: { host: "localhost", port: ports.uiPort, strictPort: true }, logLevel: "warn" });
    await vite.listen();

    console.log(JSON.stringify({
      ready: true, ui, api, password: PASSWORD,
      accounts: { owner: "e2e.owner", staff: "e2e.staff", viewer: "e2e.viewer", client: "e2e.client", client2: "e2e.client2", outsider: "e2e.outsider" },
      ids: { client: String(seeded.client._id), client2: String(seeded.client2._id), staff: String(seeded.staff._id), order: String(seeded.firstOrder._id) },
    }));

    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (data) => { if (data.includes("stop")) stop(); });
    process.stdin.on("end", stop);
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    setTimeout(stop, 60 * 60 * 1000).unref();
  } catch (error) {
    try { console.error((await fs.readFile(path.join(directory, "mongod.log"), "utf8")).split("\n").slice(-4).join("\n")); } catch { /* no log */ }
    console.error(error.message);
    await cleanup().catch(() => {});
    process.exit(1);
  }
}

main();
