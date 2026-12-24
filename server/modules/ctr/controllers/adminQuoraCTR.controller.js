const { runQuoraVerification } = require("../services/quoraVerificationRun.service");
const { startRun, getRun } = require("../services/verificationRun.service");
const { apifySetupProblem, answerStart } = require("../services/apifySetup");

exports.verifyQuoraNow = (req, res) => answerStart(res, "quora", "Quora", () => startRun("quora", runQuoraVerification));

// setup: why a run cannot start on this server, or null.
exports.getQuoraVerificationStatus = async (req, res) => res.json({ ...(await getRun("quora")), setup: apifySetupProblem("quora") });
