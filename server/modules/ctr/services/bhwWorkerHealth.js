const axios = require("axios");

// The separate Selenium worker from the old app (not part of Glow Hub).
const WORKER_BASE = process.env.CTR_BHW_WORKER_URL || "http://localhost:5051";

async function checkBHWWorkerHealth() {
  try {
    const res = await axios.get(`${WORKER_BASE}/health`, {
      timeout: 5000,
    });

    return res.data;
  } catch (err) {
    return {
      status: "down",
      reason: "worker_unreachable",
      error: err.message,
    };
  }
}

module.exports = { checkBHWWorkerHealth };
