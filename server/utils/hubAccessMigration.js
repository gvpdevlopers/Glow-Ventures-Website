// Converts existing accounts to Glow Hub access, as Phase 0 of the plan states:
// - employee (shown as Staff) with no modules -> Content at "edit"
// - admin with no modules -> Content at "manage" (admins also have it implicitly)
// - clients are unchanged: they keep their service access
// - the account named with --owner becomes an owner (it must be an active admin)
// Only accounts with no module list at all are filled in. A list an admin has
// set, even an empty one, is left alone, so it is safe to run again.

const planHubAccess = (users, ownerIdentifier) => {
  const owner = typeof ownerIdentifier === "string" ? ownerIdentifier.trim().toLowerCase() : "";
  const changes = [];
  let ownerFound = false;

  for (const user of users) {
    const set = {};
    const neverSet = user.modules == null;
    if (neverSet && user.role === "employee") set.modules = [{ key: "content", level: "edit" }];
    if (neverSet && user.role === "admin") set.modules = [{ key: "content", level: "manage" }];

    const matchesOwner = owner && [user.email, user.username].some((value) => String(value || "").toLowerCase() === owner);
    if (matchesOwner) {
      ownerFound = true;
      if (user.role !== "admin" || user.isActive === false) {
        throw new Error(`--owner ${ownerIdentifier} must be an active admin (found role "${user.role}"${user.isActive === false ? ", inactive" : ""}).`);
      }
      if (user.isOwner !== true) set.isOwner = true;
    }

    if (Object.keys(set).length) {
      changes.push({ _id: user._id, label: user.email || user.username || String(user._id), role: user.role, set });
    }
  }

  if (owner && !ownerFound) throw new Error(`No account matches --owner ${ownerIdentifier}.`);
  return changes;
};

module.exports = { planHubAccess };
