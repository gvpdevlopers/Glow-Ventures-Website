// Glow Hub worker: CTR Monitor's scheduled checks (Reddit, Quora and Instagram
// at 23:00 IST) and the minute-by-minute recovery of interrupted Apify runs.
// Runs as its own process so a long check never slows the API. Database leases
// in the module stop two processes running the same platform at once.
//
//   node workers/ctr.js
const dotenv = require("dotenv");

dotenv.config({ path: process.env.ENV_FILE || ".env", quiet: true });

const { connectCtr, startCtrSchedulers, isSharedDatabase } = require("../modules/ctr");

(async () => {
  if (isSharedDatabase()) {
    // The old CTR app runs the checks on the shared database; two schedulers would run them twice.
    console.log("CTR worker: CTR_SHARED_DB is on, so the old CTR app runs the scheduled checks. Nothing to do.");
    return;
  }
  const uri = process.env.MONGODB_URI_CTR;
  if (!uri) {
    console.error("CTR worker: MONGODB_URI_CTR is not set.");
    process.exit(1);
  }
  if (!process.env.APIFY_TOKEN) console.warn("CTR worker: APIFY_TOKEN is not set; scheduled checks will fail.");
  if (!(await connectCtr(uri))) process.exit(1);
  startCtrSchedulers();
  console.log("CTR worker: schedulers started.");
})();
