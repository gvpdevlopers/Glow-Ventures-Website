// Instagram and Quora checks read public profiles through Apify. Without its
// settings a run cannot work, so the screens say so instead of starting one
// (a start that never reaches Apify would otherwise look like a lost run).
// Reddit checks read Reddit's public pages and need nothing here.
function apifySetupProblem(platform) {
  if (!["instagram", "quora"].includes(platform)) return null;
  if (!process.env.APIFY_TOKEN) return "Verification is not set up on this server yet: it needs the Apify token (APIFY_TOKEN).";
  if (platform === "quora" && !process.env.APIFY_QUORA_ACTOR_ID) return "Quora verification is not set up on this server yet: it needs the Apify actor (APIFY_QUORA_ACTOR_ID).";
  return null;
}

// Messages startRun throws when an earlier run needs a person to look at it first.
const BLOCKED = /^(A previous verification must be recovered|Previous actor start has an unknown outcome|Cannot check the previous Apify run)/;

/** Starts a verification run and answers the request (202, 409 or 503). */
async function answerStart(res, platform, label, start) {
  const problem = apifySetupProblem(platform);
  if (problem) return res.status(503).json({ message: problem });
  try {
    if (!(await start())) return res.status(409).json({ message: `${label} verification is already running.` });
    return res.status(202).json({ message: `${label} verification started.` });
  } catch (error) {
    if (BLOCKED.test(error?.message || "")) return res.status(409).json({ message: `${error.message}.` });
    console.error(`Could not start ${label} verification:`, error?.message);
    return res.status(500).json({ message: "Could not start verification. Check the server logs." });
  }
}

module.exports = { apifySetupProblem, answerStart };
