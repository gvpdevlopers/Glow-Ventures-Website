const { ApifyClient } = require("apify-client");
const { recordActorRun, recordActorStartIntent, getRecoveryActor } = require("./verificationRun.service");

const client = new ApifyClient({
  token: process.env.APIFY_TOKEN,
});

async function fetchInstagramProfile(username) {
  const target = username.trim().toLowerCase();
  const recoveredId = getRecoveryActor(target);
  if (!recoveredId) await recordActorStartIntent(target);
  let started;
  try {
    started = recoveredId ? await client.run(recoveredId).get() : await client.actor("apify/instagram-profile-scraper").start({
      usernames: [username],
    }, { timeout: 120 });
  } catch (error) {
    // Apify refused the start (bad token, no credit, no permission), so no actor
    // run exists. Timeouts and lost responses stay in STARTING for manual review.
    if (!recoveredId && [401, 402, 403].includes(error?.statusCode)) await recordActorRun(null, "FAILED");
    throw error;
  }
  if (!started) throw new Error("Previous Instagram actor run was not found");
  await recordActorRun(started.id, started.status, started.usageTotalUsd ?? null, target);
  const run = await client.run(started.id).waitForFinish({ waitSecs: 150 });
  await recordActorRun(run.id, run.status, run.usageTotalUsd ?? null, null, run.finishedAt);
  if (run.status !== "SUCCEEDED") throw new Error(`Instagram actor ${run.status}`);

  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  return items[0];
}

module.exports = { fetchInstagramProfile };
