// Order list filters a team member saved as named views. They live in this browser only,
// one list per account (listed in the Cookie Policy as "glow.orders.views").
export const MAX_SAVED_VIEWS = 12;
export const MAX_VIEW_NAME = 40;

export const savedViewsKey = (userId) => `glow.orders.views.${userId || "me"}`;

const isView = (view) => view && typeof view.id === "string" && typeof view.name === "string" && typeof view.params === "string";

export function readSavedViews(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(savedViewsKey(userId)) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isView).slice(0, MAX_SAVED_VIEWS) : [];
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses storage (private mode, full disk). */
export function writeSavedViews(userId, views) {
  try {
    localStorage.setItem(savedViewsKey(userId), JSON.stringify(views.slice(0, MAX_SAVED_VIEWS)));
    return true;
  } catch {
    return false;
  }
}

export const newViewId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

/** Checks a proposed name; returns an error message or "". */
export function viewNameError(name, views, ignoreId = "") {
  const clean = name.trim();
  if (!clean) return "Give the view a name.";
  if (clean.length > MAX_VIEW_NAME) return `Keep the name under ${MAX_VIEW_NAME} characters.`;
  if (views.some((view) => view.id !== ignoreId && view.name.toLowerCase() === clean.toLowerCase())) return "You already have a view with this name.";
  return "";
}
