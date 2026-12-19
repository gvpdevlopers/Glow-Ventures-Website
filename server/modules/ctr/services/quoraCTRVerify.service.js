const { claimDateRange } = require("../utils/businessDate");
const QuoraAccount = require("../models/QuoraAccount");
const QuoraCTRCheck = require("../models/QuoraCTRCheck");
const TaskExecution = require("../models/TaskExecution");
const { fetchQuoraProfileData } = require("./quoraApify.service");
const { shouldVerify } = require("./verificationEligibility");
const { getRecoveryObservedAt, getRecoveryTarget } = require("./verificationRun.service");

const profiles = [
  { key: "profile1", url: "profileUrl", following: "baselineFollowing", answers: "baselineAnswers", questions: "baselineQuestions", captured: "baselineCapturedAt" },
  { key: "profile2", url: "profileUrl2", following: "baseline2Following", answers: "baseline2Answers", questions: "baseline2Questions", captured: "baseline2CapturedAt" },
];

// Each successful profile observation is saved before its baseline advances.
async function advanceBaseline(account, config, result) {
  const actual = result?.actual;
  const before = [actual?.followingBefore, actual?.answersBefore, actual?.questionsBefore];
  const after = [actual?.followingAfter, actual?.answersAfter, actual?.questionsAfter];
  if (!result?.metadata?.verifiedAt || !before.every(Number.isFinite) || !after.every(Number.isFinite)) return;
  const updated = await QuoraAccount.updateOne(
    { _id: account._id, archivedAt: null, deletedAt: null, [config.url]: result.url, [config.following]: before[0], [config.answers]: before[1], [config.questions]: before[2], [config.captured]: account[config.captured] },
    { $set: { [config.following]: after[0], [config.answers]: after[1], [config.questions]: after[2], [config.captured]: result.metadata.verifiedAt, lastCheckedAt: result.metadata.verifiedAt } }
  );
  if (updated?.modifiedCount) Object.assign(account, { [config.following]: after[0], [config.answers]: after[1], [config.questions]: after[2], [config.captured]: result.metadata.verifiedAt });
}

function overallStatus(results) {
  const states = results.map(result => result.status);
  if (states.includes("unavailable")) return "unavailable";
  if (states.includes("pending")) return "pending";
  if (states.every(state => state === "done")) return "done";
  if (states.length === 1) return states[0];
  return states.some(state => ["done", "partial", "suspicious"].includes(state)) ? "partial" : "not_done";
}

async function verifyQuoraCTR(quoraAccountId, date) {
  const account = await QuoraAccount.findById(quoraAccountId);
  if (!account) throw new Error("QuoraAccount not found");
  if (account.archivedAt || account.deletedAt || account.verificationEnabled === false) return null;
  const { start, end } = claimDateRange(date);
  const claims = {};
  for (const number of [1, 2]) claims[`profile${number}`] = await TaskExecution.findOne({ accountId: account._id, platform: "quora", taskId: `daily_ctr_quora_profile_${number}`, taskDate: { $gte: start, $lt: end } });
  const legacyClaim = await TaskExecution.findOne({ accountId: account._id, platform: "quora", taskId: "daily_ctr", taskDate: { $gte: start, $lt: end } });
  if (legacyClaim) { claims.profile1 ||= legacyClaim; if (account.name2 || account.email2 || account.profileUrl2) claims.profile2 ||= legacyClaim; }
  if (!claims.profile1 && !claims.profile2) return null;
  const claim = claims.profile1 || claims.profile2;
  let check = await QuoraCTRCheck.findOne({ quoraAccountId: account._id, date });
  const selected = profiles.filter(config => claims[config.key]);
  const recoveryTarget = getRecoveryTarget();
  if (recoveryTarget) selected.sort((a, b) => Number(account[b.url] === recoveryTarget) - Number(account[a.url] === recoveryTarget));
  // Keep the old row-level result as history, without assigning it to either new claim.
  const legacySnapshot = check && check.claimMode !== "profile" ? { status: check.status, employeeId: check.employeeId, actual: check.actual, activityMeta: check.activityMeta, metadata: check.metadata, profileResults: check.profileResults } : check?.legacySnapshot;
  const results = check?.claimMode === "profile" || legacyClaim ? { ...(check?.profileResults || {}) } : {};
  if (legacyClaim && !results.profile1 && check?.metadata?.verifiedAt && ["done", "partial", "suspicious", "not_done"].includes(check.status)) results.profile1 = { url: account.profileUrl, status: check.status, actual: check.actual, activityMeta: check.activityMeta, metadata: check.metadata };
  for (const config of selected) {
    // Bulk archive uses the same verification lease; recheck for lease expiry
    // or changes made outside that path before starting the next actor.
    const current = await QuoraAccount.findById(account._id);
    if (!current || current.archivedAt || current.deletedAt || current[config.url] !== account[config.url]) return null;
    let result = results[config.key];
    if (result?.url !== account[config.url]) result = null;
    if (result && !shouldVerify(result)) { await advanceBaseline(account, config, result); results[config.key] = result; continue; }
    const baseline = [account[config.following], account[config.answers], account[config.questions]];
    const recoveredAt = getRecoveryObservedAt(account[config.url]);
    if (!account[config.url] || !baseline.every(Number.isFinite) || !account[config.captured]) {
      result = { url: account[config.url], status: "pending", metadata: { error: "Profile URL or baseline not captured" } };
    } else if (recoveredAt && new Date(account[config.captured]) > recoveredAt) {
      result = { url: account[config.url], status: "unavailable", metadata: { error: "A newer baseline exists; review the interrupted result manually", attemptedAt: new Date() } };
    } else {
      const observation = await fetchQuoraProfileData(account[config.url]);
      const latest = await QuoraAccount.findById(account._id);
      if (!latest || latest.archivedAt || latest.deletedAt || latest[config.url] !== account[config.url]) return null;
      const values = [observation.following, observation.answers, observation.questions];
      if (!observation.success || !values.every(Number.isFinite) || (values.every(value => value === 0) && baseline.some(value => value > 0))) {
        result = { url: account[config.url], status: "unavailable", metadata: { error: observation.error || "Scraper returned incomplete or zeroed metrics", apifyRunId: observation.runId, attemptedAt: new Date() } };
      } else {
        const now = recoveredAt || new Date();
        const deltas = values.map((value, index) => Math.max(0, value - baseline[index]));
        const path = config.key === "profile1" ? "activityMeta.questionsValidTill" : "profileResults.profile2.activityMeta.questionsValidTill";
        // A corrected profile URL starts a new evidence history; never carry a
        // prior profile's question window over to a different public account.
        const previous = await QuoraCTRCheck.findOne({ quoraAccountId: account._id, date: { $lt: date }, [path]: { $gt: now }, [`profileResults.${config.key}.url`]: account[config.url] }).sort({ date: -1 });
        const previousUntil = config.key === "profile1" ? previous?.activityMeta?.questionsValidTill : previous?.profileResults?.profile2?.activityMeta?.questionsValidTill;
        const activityMeta = { followingValidTill: deltas[0] > 0 ? new Date(now.getTime() + 86400000) : null, answersValidTill: deltas[1] > 0 ? new Date(now.getTime() + 86400000) : null, questionsValidTill: deltas[2] > 0 ? new Date(now.getTime() + 15 * 86400000) : previousUntil || null };
        const count = Object.values(activityMeta).filter(value => value && new Date(value) > now).length;
        result = { url: account[config.url], status: count === 3 ? "done" : count > 0 ? "partial" : "not_done", actual: { followingBefore: baseline[0], followingAfter: values[0], followingDelta: deltas[0], answersBefore: baseline[1], answersAfter: values[1], answersDelta: deltas[1], newAnswersCount: deltas[1], questionsBefore: baseline[2], questionsAfter: values[2], questionsDelta: deltas[2] }, activityMeta, metadata: { apifyRunId: observation.runId, verifiedAt: now } };
      }
    }
    result = { ...result, employeeId: claims[config.key].employeeId, markedAt: claims[config.key].markedDoneAt };
    results[config.key] = result;
    // Persist the checkpoint before advancing the corresponding baseline or starting the next actor.
    check = await QuoraCTRCheck.findOneAndUpdate({ quoraAccountId: account._id, date }, { $set: { quoraAccountId: account._id, employeeId: claim.employeeId, date, status: "pending", claimMode: "profile", ...(legacySnapshot ? { legacySnapshot } : {}), [`profileResults.${config.key}`]: result } }, { upsert: true, returnDocument: "after" });
    await advanceBaseline(account, config, result);
  }
  const required = profiles.filter(config => config.key === "profile1" || account.name2 || account.email2 || account[config.url]);
  const status = overallStatus(required.map(config => claims[config.key] && results[config.key] ? results[config.key] : { status: "pending" }));
  const first = results.profile1;
  const errors = selected.map(config => results[config.key]?.metadata?.error && `${config.key === "profile1" ? "Profile 1" : "Profile 2"}: ${results[config.key].metadata.error}`).filter(Boolean);
  const set = { quoraAccountId: account._id, employeeId: claim.employeeId, date, claimMode: "profile", ...(legacySnapshot ? { legacySnapshot } : {}), profileResults: results, status, metadata: errors.length ? { error: errors.join("; "), attemptedAt: new Date() } : { verifiedAt: new Date() } };
  if (first?.actual) set.actual = first.actual;
  if (first?.activityMeta) set.activityMeta = first.activityMeta;
  return QuoraCTRCheck.findOneAndUpdate({ quoraAccountId: account._id, date }, { $set: set }, { upsert: true, returnDocument: "after" });
}
module.exports = { verifyQuoraCTR, overallStatus };
