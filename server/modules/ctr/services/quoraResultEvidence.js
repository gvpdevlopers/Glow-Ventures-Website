const FIELDS = [["following", "followingValidTill"], ["answers", "answersValidTill"], ["questions", "questionsValidTill"]];
function quoraResultEvidence(result) {
  const status = result?.status || "pending";
  const observedAt = result?.metadata?.verifiedAt;
  const activity = result?.activityMeta;
  if (!["done", "not_done", "suspicious", "partial"].includes(status) || !observedAt || !Number.isFinite(new Date(observedAt).getTime()) || !activity || !FIELDS.every(([, key]) => Object.hasOwn(activity, key) && (!activity[key] || Number.isFinite(new Date(activity[key]).getTime())))) return { status, evidence: null, met: null };
  const evidence = Object.fromEntries(FIELDS.map(([key, field]) => [key, Boolean(activity[field] && new Date(activity[field]) > new Date(observedAt))]));
  const met = Object.values(evidence).filter(Boolean).length;
  return { status: met === 3 ? "done" : met > 0 ? "partial" : "not_done", evidence, met };
}
module.exports = { quoraResultEvidence };
