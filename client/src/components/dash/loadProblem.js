// Sorts a failed request for ModuleState: "setup", "unavailable" or "error".
/** Sorts a failed request into the states below. Works with axios and fetch errors. */
export default function loadProblem(error) {
  const status = error?.status ?? error?.response?.status;
  const data = error?.response?.data || error?.data || {};
  const message = data.message || data.error || error?.message || "";
  if (status === 503 && /not set up/i.test(message)) return { kind: "setup", message };
  if ([502, 503, 504].includes(status) || (!status && /network|failed to fetch/i.test(message))) return { kind: "unavailable", message };
  return { kind: "error", message };
}
