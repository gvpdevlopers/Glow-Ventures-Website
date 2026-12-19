// Glow Hub signs people in. The module router (../index.js) has already set
// req.user to the person's CTR record before any of these run.
const protect = (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Sign in to Glow Hub first." });
  next();
};

const isAdmin = (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Sign in to Glow Hub first." });
  if (req.user.role !== "admin") return res.status(403).json({ message: "This needs manage access to CTR Monitor. Ask an owner." });
  next();
};

module.exports = { protect, isAdmin };
