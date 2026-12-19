// Adding one module to a hub account during a move from an old app.

const LEVEL_RANK = { view: 0, edit: 1, manage: 2 };

/**
 * The module list to store for a person: their current access plus `key` at
 * `level`, never lowering a level they already have. Staff made before Glow Hub
 * (no list yet) keep the Content access they had (see LEGACY_STAFF_MODULES).
 */
function modulesWith(user, key, level) {
  const current = Array.isArray(user.modules)
    ? user.modules.map((entry) => ({ key: entry.key, level: entry.level }))
    : user.role === "employee" ? [{ key: "content", level: "edit" }] : [];
  const existing = current.find((entry) => entry.key === key);
  if (existing) {
    if (LEVEL_RANK[level] > LEVEL_RANK[existing.level]) existing.level = level;
    return current;
  }
  return [...current, { key, level }];
}

module.exports = { LEVEL_RANK, modulesWith };
