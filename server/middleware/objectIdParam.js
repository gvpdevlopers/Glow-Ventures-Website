// router.param("id", objectIdParam("order")): a malformed ID gets a 400 before
// any handler runs, instead of a database cast error (500).
const OBJECT_ID = /^[a-f\d]{24}$/i;

module.exports = (label = "record") => (req, res, next, id) => (
  OBJECT_ID.test(id) ? next() : res.status(400).json({ success: false, message: `Invalid ${label} ID.` })
);
