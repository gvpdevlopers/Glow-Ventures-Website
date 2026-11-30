const baseURL = (import.meta.env.VITE_PUBLIC_API_URL || "/api").replace(/\/$/, "");

// Anonymous marketing requests must not read, send or alter dashboard sessions.
async function request(path, submission) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(`${baseURL}${path}`, {
      method: submission === undefined ? "GET" : "POST",
      credentials: "omit",
      headers: submission === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: submission === undefined ? undefined : JSON.stringify(submission),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) {
      const error = new Error(data.message || "The request could not be completed.");
      error.response = { status: response.status, data };
      throw error;
    }
    return { data };
  } finally {
    window.clearTimeout(timeout);
  }
}

export default {
  get: path => request(path),
  post: (path, submission) => request(path, submission),
};
