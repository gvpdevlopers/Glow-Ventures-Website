import axios from "axios";
import { isCheckoutRequest, orderForId } from "./orderFor";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(
      "content_dashboard_token"
    );

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (orderForId() && isCheckoutRequest(config.method, config.url)) {
      config.headers["X-Order-For"] = orderForId();
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !String(error.config?.url || "").includes("/auth/login") &&
      !String(error.config?.url || "").includes("/auth/logout")
    ) {
      localStorage.removeItem("content_dashboard_token");
      window.dispatchEvent(new Event("content-dashboard:unauthorized"));
    }

    return Promise.reject(error);
  },
);

/*
 * Warm answers: when someone shows intent to open a page (utils/preload.js), its first list request starts
 * at once. The page's own identical request within 10 seconds takes that answer (or the request still in
 * flight) instead of asking again. Each answer serves its first use (plus one second), only plain GETs (no params, no abort signal)
 * share, and any save clears them all, so a page never shows data older than the change just made.
 */
const WARM_MS = 10000;
const warm = new Map();
const plainGet = api.get.bind(api);
const shareable = (config) => !config?.signal && !(config?.params && Object.keys(config.params).length);

api.get = (url, config) => {
  // While an admin orders for a client, answers warmed as the admin must not stand in for the client's.
  const hit = shareable(config) && !(orderForId() && isCheckoutRequest("get", url)) ? warm.get(url) : null;
  const now = Date.now();
  // A used answer lasts one more second (React runs a page's first load twice in development), then goes.
  if (hit && now - hit.at < WARM_MS && (!hit.usedAt || now - hit.usedAt < 1000)) {
    hit.usedAt ||= now;
    return hit.promise;
  }
  if (hit) warm.delete(url);
  return plainGet(url, config);
};

api.interceptors.request.use((config) => {
  if (config.method && config.method.toLowerCase() !== "get") warm.clear();
  return config;
});

/** Starts a GET whose answer the page's first identical request will use. */
export function prefetchGet(url) {
  const current = warm.get(url);
  if (current && Date.now() - current.at < WARM_MS) return;
  const promise = plainGet(url);
  promise.catch(() => { if (warm.get(url)?.promise === promise) warm.delete(url); });
  warm.set(url, { at: Date.now(), promise });
}

export default api;