// SMM Support runs in a frame inside Glow Hub (/m/support). The hub page sets
// window.__GLOW_RELAY__ = { api, onUnauthorized }; requests use the hub login
// cookie. Paths keep the old app's "/api/..." form and are mapped here.
type HubSettings = { api: string; onUnauthorized?: () => void };
export function hubSettings(): HubSettings | null {
  try { return window.parent !== window ? ((window.parent as unknown as { __GLOW_RELAY__?: HubSettings }).__GLOW_RELAY__ ?? null) : null; }
  catch { return null; }
}
const toHub = (path: string, base: string) => base + (path === '/api/auth/me' ? '/me' : path.replace(/^\/api/, ''));
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const hub = hubSettings();
  const base = hub?.api ?? '/api/m/support';
  const response = await fetch(toHub(path, base), { credentials: 'include', ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status === 401) { try { hub?.onUnauthorized?.(); } catch { /* the hub handles sign-in */ } }
  // The error keeps the answer's details (duplicateId, status) for screens that need them.
  if (!response.ok) throw Object.assign(new Error(data?.error || data?.message || 'Request failed.'), { status: response.status, data });
  return data as T;
}
