// CTR Monitor has its own mongoose instance so its models and connection never
// mix with the hub's core database (see Docs/hub-phase-4.md).
const { Mongoose } = require("mongoose");

module.exports = new Mongoose();
