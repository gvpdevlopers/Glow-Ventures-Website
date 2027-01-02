// Mirrors server/utils/moduleAccess.js for the screens. The server still
// checks every request; these helpers only decide what to show.

const RANK = { view: 1, edit: 2, manage: 3 };

export const LEVEL_OPTIONS = [
  { value: "view", label: "Can view" },
  { value: "edit", label: "Can edit" },
  { value: "manage", label: "Can manage" },
];

// What a level allows where a module's meaning differs from the general one. Tasks follows
// server/modules/tasks/rules.js: view is a team member, edit a lead, manage HR or the boss.
export const LEVEL_HINTS = {
  tasks: {
    view: "Their own tasks and reports: update progress, add their own tasks.",
    edit: "Lead: sees the whole team's tasks and reports, assigns work and reviews reports.",
    manage: "Also sets report schedules, holidays and settings, and writes month-end reviews.",
  },
};

export const levelLabel = (level) => LEVEL_OPTIONS.find((option) => option.value === level)?.label || level;

export const hubModules = (user) => (Array.isArray(user?.hub?.modules) ? user.hub.modules : null);

export const isHubOwner = (user) => user?.role === "admin" && user?.hub?.isOwner === true;

export function moduleLevel(user, key) {
  if (!user || user.role === "client") return null;
  if (user.role === "admin" && key === "content") return "manage";
  const modules = hubModules(user);
  // A server without Glow Hub sends no hub summary: keep the old staff behaviour.
  if (!modules) return user.role === "employee" && key === "content" ? "edit" : null;
  return modules.find((entry) => entry.key === key)?.level || null;
}

/** True when a level ("view" | "edit" | "manage") is at least the one asked for. */
export const atLeast = (granted, level) => (RANK[granted] || 0) >= RANK[level];

export const hasModule = (user, key, level = "view") => atLeast(moduleLevel(user, key), level);

export const canOpenContent = (user) => hasModule(user, "content");

/** Company-wide order money (order value, collected, top clients): owners and Content managers. */
export const canSeeOrderMoney = (user) => hasModule(user, "content", "manage");

// Where someone lands after login: clients on their dashboard, admins on the
// admin home, staff on the hub, which briefs them on their own work.
export function homePathFor(user) {
  if (user?.role === "admin") return "/admin";
  if (user?.role === "employee") return "/hub";
  return "/dashboard";
}
