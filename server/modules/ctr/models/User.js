const mongoose = require("../db/mongoose");

// A read-only mirror of the hub accounts that have CTR access. CTR's records
// point at people through this collection ("ref: User"), so names still appear
// in lists. The hub keeps it in step (see ../people.js); _id is the hub
// account's id. People with no hub account (skipped in the import) keep their
// old record, inactive, so their history still shows their name.
// Passwords and sign-in live only in the hub.
const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    username: { type: String, default: "" },
    email: { type: String, default: "" },
    role: { type: String, enum: ["admin", "employee"], default: "employee" },
    // The person's hub level for CTR, or null when they have none.
    level: { type: String, enum: ["view", "edit", "manage", null], default: null },
    isActive: { type: Boolean, default: true },
    // false for people kept from the old CTR app without a hub account.
    hubAccount: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
