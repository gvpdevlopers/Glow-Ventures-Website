const { businessDate, claimDateRange, BUSINESS_TIMEZONE } = require("../utils/businessDate");

const cron = require("node-cron");
const { startRun, getRecoveryTarget, getRecoveryObservedAt } = require("../services/verificationRun.service");
const TaskExecution = require("../models/TaskExecution");
const InstagramCTRCheck = require("../models/InstagramCTRCheck");
const { fetchInstagramProfile } = require("../services/instagramApify.service");
const { apifySetupProblem } = require("../services/apifySetup");
const { shouldVerify } = require("../services/verificationEligibility");

/* =========================
   DATE HELPERS
========================= */
function getTodayDate() {
  return businessDate();
}

const FIFTEEN_DAYS = 15 * 24 * 60 * 60 * 1000;
const ONE_DAY = 24 * 60 * 60 * 1000;

async function runInstagramCTRVerification({ manual = false, businessDay = null, recoveryOnly = false } = {}) {
  console.log(
    manual
      ? "🟦 Manual Instagram CTR Verification Started"
      : "⏳ Instagram CTR Verification Started"
  );

  const todayStr = businessDay || getTodayDate();
  let now = new Date();

  const { start, end } = claimDateRange(todayStr);

  const executions = await TaskExecution.find({
    platform: "instagram",
    taskId: "daily_ctr",
    taskDate: { $gte: start, $lt: end },
  }).populate({ path: "accountId", select: "username userName handle" });
  const recoveryTarget = getRecoveryTarget();
  if (recoveryTarget) executions.sort((a, b) => Number((b.accountId?.username || b.accountId?.userName || b.accountId?.handle || "").trim().toLowerCase() === recoveryTarget) - Number((a.accountId?.username || a.accountId?.userName || a.accountId?.handle || "").trim().toLowerCase() === recoveryTarget));

  if (executions.length === 0) {
    console.log("⚠️ No TaskExecution found — verification exit");
    return { processed: 0 };
  }

  let processed = 0;

  for (const exec of executions) {
    const account = exec.accountId;
    if (!account) continue;

    const username =
      account.username || account.userName || account.handle || "";
    if (!username.trim()) continue;
    if (recoveryOnly && username.trim().toLowerCase() !== recoveryTarget) continue;

    const existing = await InstagramCTRCheck.findOne({ instagramAccountId: account._id, date: todayStr });
    if (!shouldVerify(existing, now)) continue;

    const employeeSubmittedAt = exec.createdAt || null;

    console.log("➡️ Verifying:", username);

    let data;
    try {
      data = await fetchInstagramProfile(username);
      now = getRecoveryObservedAt(username.trim().toLowerCase()) || now;
      if (!data) throw new Error("No profile data returned");
      if (![data.followersCount, data.followsCount, data.postsCount].every(value => Number.isSafeInteger(value) && value >= 0) ||
          !Array.isArray(data.latestPosts) ||
          data.latestPosts.some(post => !post || !Number.isFinite(Date.parse(post.timestamp || post.taken_at)))) {
        throw new Error("Public profile data is missing required metrics or post dates");
      }
    } catch (error) {
      await InstagramCTRCheck.updateOne(
        { instagramAccountId: account._id, date: todayStr },
        { $set: { instagramAccountId: account._id, username, employeeId: exec.employeeId, employeeSubmittedAt, date: todayStr, status: "unavailable", failureReasons: ["Public profile data unavailable or incomplete"], verifiedAt: null, lastAttemptAt: new Date() }, $unset: { snapshot: "", deltas: "" } },
        { upsert: true }
      );
      console.error("Instagram profile unavailable:", username, error.message);
      continue;
    }

    /* ---------- EXTRACT POSTS (STEP B) ---------- */
    const currentPosts = (data.latestPosts || []).map(p => ({
      postId: p.id || p.shortcode,
      createdAt: new Date(p.timestamp || p.taken_at),
    }));

    /* ---------- BASELINE ---------- */
    let baseline = await InstagramCTRCheck.findOne({
      instagramAccountId: account._id,
      date: { $lt: todayStr },
      status: { $ne: "unavailable" },
      "snapshot.following": { $type: "number", $gte: 0 },
    }).sort({ date: -1 });

    if (!baseline) {
      await InstagramCTRCheck.updateOne(
        { instagramAccountId: account._id, date: todayStr },
        {
          $set: {
            instagramAccountId: account._id,
            username,
            employeeId: exec.employeeId?._id,
            employeeSubmittedAt,
            snapshot: {
              followers: data.followersCount,
              following: data.followsCount,
              posts: data.postsCount,
              postMeta: currentPosts,
            },
            deltas: { following: 0, posts: 0 },
            status: "pending",
            failureReasons: ["Baseline created; awaiting the next check"],
            verifiedAt: now,
          },
        },
        { upsert: true }
      );
      continue;
    }

    /* ---------- FOLLOWING DELTA ---------- */
    let followingChange = 0;
    if (data.followsCount > baseline.snapshot.following) {
      followingChange =
        data.followsCount - baseline.snapshot.following;
    }

/* ---------- POST DELTA ---------- */
// Only count posts created within last 15 days
const validPosts = currentPosts.filter(
  p => now - new Date(p.createdAt) <= FIFTEEN_DAYS
);

const postChange = validPosts.length;

// Store only latest posts from scraper (no historical growth)
const mergedPosts = currentPosts;



// Check if ANY post is within 15 days
const postValid = mergedPosts.some(
  p => now - new Date(p.createdAt) <= FIFTEEN_DAYS
);

    /* ---------- FOLLOWING VALIDITY ---------- */
    const followingValid =
      followingChange > 0 &&
      now - employeeSubmittedAt <= ONE_DAY;

    /* ---------- STATUS ---------- */
    let status = "not_done";
    const failureReasons = [];

    if (followingValid && postValid) {
      status = "done";
    } else if (followingValid || postValid) {
      status = "suspicious";

      if (!followingValid) {
        failureReasons.push("No recent following activity (24h)");
      }
      if (!postValid) {
        failureReasons.push("No valid post within 15 days");
      }
    }

    /* ---------- MERGE POSTS (STEP E) ---------- */
    // const mergedPosts = [...previousPosts, ...newPosts];

    /* ---------- SAVE ---------- */
    await InstagramCTRCheck.updateOne(
      { instagramAccountId: account._id, date: todayStr },
      {
        $set: {
          instagramAccountId: account._id,
          username,
          employeeId: exec.employeeId?._id,
          employeeSubmittedAt,
          snapshot: {
            followers: data.followersCount,
            following: data.followsCount,
            posts: data.postsCount,
            postMeta: mergedPosts,
          },
          deltas: {
            following: followingChange,
            posts: postChange,
          },
          status,
          failureReasons,
          verifiedAt: now,
        },
      },
      { upsert: true }
    );

    console.log(`✅ CTR ${status.toUpperCase()} → ${username}`);
    processed++;
  }

  console.log("✅ Instagram CTR Verification Completed");
  return { processed };
}

/* =========================
   DAILY CRON
========================= */
function startInstagramCTRCron() {
  return cron.schedule("0 23 * * *", async () => {
    try {
      const setup = apifySetupProblem("instagram");
      if (setup) return console.warn(`Scheduled Instagram verification skipped: ${setup}`);
      if (!(await startRun("instagram", () => runInstagramCTRVerification()))) {
        console.log("Instagram verification already running; scheduled run skipped");
      }
    } catch (error) { console.error("Could not start scheduled Instagram verification:", error.message); }
  }, { timezone: BUSINESS_TIMEZONE });
}

module.exports = { runInstagramCTRVerification, startInstagramCTRCron };



// /* =========================
//    VERIFICATION CRON
// ========================= */
// // cron.schedule("*/1 * * * *", async () => {
//   // Runs once per day at 01:00 AM
// cron.schedule("0 1 * * *", async () => {
//   console.log("⏳ Instagram CTR Verification Started");

//   try {
//     const todayStr = getTodayDate();

//     const start = new Date();
//     start.setHours(0, 0, 0, 0);

//     const end = new Date();
//     end.setHours(23, 59, 59, 999);

//     const executions = await TaskExecution.find({
//       platform: "instagram",
//       taskDate: { $gte: start, $lte: end },
//     }).populate({ path: "accountId", select: "username userName handle" });

//     if (executions.length === 0) {
//       console.log("⚠️ No TaskExecution found — cron exit");
//       return;
//     }

//     for (const exec of executions) {
//       // const account = exec.accountId;
//       // if (!account) continue;

//       // const username = account.username.trim();

//       const account = exec.accountId;

//       if (!account) {
//         console.log("⚠️ Execution has no account — skipping");
//         continue;
//       }

//       const username =
//         account.username || account.userName || account.handle || "";

//       const cleanUsername = username.trim();
//       if (!cleanUsername) {
//         console.log(`⚠️ Skipping account ${account._id} — username missing`);
//         continue;
//       }

//       if (!username) {
//         console.log(`⚠️ Skipping account ${account._id} — username missing`);
//         continue;
//       }

//       const employeeSubmittedAt = exec.createdAt || null;

//       console.log("➡️ Verifying:", username);

//       const data = await fetchInstagramProfile(username);
//       if (!data) continue;

//       /* ---------- BASELINE (latest before today) ---------- */
//       let baseline = await InstagramCTRCheck.findOne({
//         instagramAccountId: account._id,
//         date: { $lt: todayStr },
//       }).sort({ date: -1 });

//       // Create baseline only once
//       if (!baseline) {
//         console.log("🆕 Baseline stored for", username);

//         await InstagramCTRCheck.updateOne(
//           { instagramAccountId: account._id, date: todayStr },
//           {
//             $setOnInsert: {
//               instagramAccountId: account._id,
//               username,
//               employeeId: exec.employeeId?._id,
//               employeeSubmittedAt,
//               snapshot: {
//                 followers: data.followersCount,
//                 following: data.followsCount,
//                 posts: data.postsCount,
//                 verified: data.verified,
//                 isBusiness: data.isBusinessAccount,
//               },
//               deltas: { following: 0, posts: 0 },
//               status: "not_done",
//               failureReasons: ["Baseline created"],
//               verifiedAt: new Date(),
//             },
//           },
//           { upsert: true },
//         );

//         continue;
//       }

//       /* ---------- DELTAS ---------- */
//       let followingChange = 0;
//       let postChange = 0;

//       if (baseline.snapshot?.following !== undefined) {
//         if (data.followsCount > baseline.snapshot.following) {
//           followingChange = data.followsCount - baseline.snapshot.following;
//         }
//       }

//       if (baseline.snapshot?.posts !== undefined) {
//         if (data.postsCount > baseline.snapshot.posts) {
//           postChange = data.postsCount - baseline.snapshot.posts;
//         }
//       }

//       console.log("DELTA", {
//         user: username,
//         following: followingChange,
//         posts: postChange,
//       });

//       /* ---------- VALIDITY WINDOWS ---------- */
// const now = new Date();

// let followingValidTill = null;
// let postValidTill = null;

// // Following valid for 24 hours
// if (followingChange > 0) {
//   followingValidTill = new Date(now.getTime() + 24 * 60 * 60 * 1000);
// }

// // Post valid for 15 days
// if (postChange > 0) {
//   postValidTill = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
// }


//       /* ---------- STATUS ---------- */
//       let status = "not_done";
// const failureReasons = [];

// const followingValid =
//   followingChange > 0 &&
//   followingValidTill &&
//   followingValidTill > now;

// const postValid =
//   postChange > 0 &&
//   postValidTill &&
//   postValidTill > now;

// if (followingValid && postValid) {
//   status = "done";
// } else if (followingValid || postValid) {
//   status = "suspicious";

//   if (!followingValid) {
//     failureReasons.push("No recent following activity (24h)");
//   }

//   if (!postValid) {
//     failureReasons.push("No recent post activity (15d)");
//   }
// }

//       /* ---------- SAVE ---------- */
//       await InstagramCTRCheck.updateOne(
//         { instagramAccountId: account._id, date: todayStr },
//         {
//           $set: {
//             instagramAccountId: account._id,
//             username,
//             employeeId: exec.employeeId?._id,
//             employeeSubmittedAt,
//             snapshot: {
//               followers: data.followersCount,
//               following: data.followsCount,
//               posts: data.postsCount,
//               verified: data.verified,
//               isBusiness: data.isBusinessAccount,
//             },
//             deltas: { following: followingChange, posts: postChange },
//             activityMeta: {
//   followingValidTill,
//   postValidTill,
// },
//             status,
//             failureReasons,
//             verifiedAt: new Date(),
//           },
//         },
//         { upsert: true },
//       );

//       console.log(`✅ CTR ${status.toUpperCase()} → ${username}`);
//     }

//     console.log("✅ Instagram CTR Verification Completed");
//   } catch (err) {
//     console.error("❌ Instagram CTR Verification Failed:", err);
//   }
// });



module.exports = { runInstagramCTRVerification, startInstagramCTRCron };
