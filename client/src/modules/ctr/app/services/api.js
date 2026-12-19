import axios from "axios";

// CTR Monitor runs in a frame inside Glow Hub (/m/ctr). The hub page sets
// window.__GLOW_CTR__ = { api, onUnauthorized }; requests use the hub login
// cookie. Paths keep the old app's form ("/reddit-accounts", ...).
export function hubSettings() {
  try { return window.parent !== window ? window.parent.__GLOW_CTR__ ?? null : null; }
  catch { return null; }
}

const API = axios.create({
  baseURL: hubSettings()?.api ?? "/api/m/ctr",
  timeout: 15000,
  withCredentials: true,
});

API.interceptors.response.use(undefined, (error) => {
  if (error?.response?.status === 401) {
    try { hubSettings()?.onUnauthorized?.(); } catch { /* the hub handles sign-in */ }
  }
  return Promise.reject(error);
});

export default API;
