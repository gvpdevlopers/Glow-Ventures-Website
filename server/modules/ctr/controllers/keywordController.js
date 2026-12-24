const Keyword = require("../models/Keyword");
const { sendCsv, dateOnly } = require("../utils/csv");
const { InputError, PLATFORM_NAMES, isId, text, platform: readPlatform, answerError } = require("../utils/validate");

// Keywords the team searches for. Managers add and remove them; everyone reads.
const MAX_BULK = 200;
const sameText = { locale: "en", strength: 2 }; // "Reels Tips" and "reels tips" are the same keyword

const readKeyword = (value) => text(value, "Keyword", { max: 200 });

/** POST /keywords: one keyword ({ keyword, platform }) or many ({ keywords: [...], platform }). */
exports.createKeyword = async (req, res) => {
  try {
    const platform = readPlatform(req.body?.platform);
    if (Array.isArray(req.body?.keywords)) return addMany(req, res, platform);
    const keyword = readKeyword(req.body?.keyword);
    if (await Keyword.exists({ platform, keyword }).collation(sameText)) {
      throw new InputError(`"${keyword}" is already a ${PLATFORM_NAMES[platform]} keyword.`, 409);
    }
    res.status(201).json(await Keyword.create({ keyword, platform }));
  } catch (error) {
    answerError(res, error, "Could not add the keyword");
  }
};

async function addMany(req, res, platform) {
  const lines = req.body.keywords.map((value) => (typeof value === "string" ? value.trim() : value)).filter((value) => value !== "");
  if (!lines.length) throw new InputError("Paste at least one keyword.");
  if (lines.length > MAX_BULK) throw new InputError(`Add at most ${MAX_BULK} keywords at a time.`);
  const keywords = lines.map(readKeyword);
  const existing = await Keyword.find({ platform }).select("keyword").lean();
  const seen = new Set(existing.map((item) => item.keyword.toLowerCase()));
  const fresh = [];
  for (const keyword of keywords) {
    if (seen.has(keyword.toLowerCase())) continue;
    seen.add(keyword.toLowerCase());
    fresh.push({ keyword, platform });
  }
  if (fresh.length) await Keyword.insertMany(fresh);
  res.status(201).json({ added: fresh.length, skipped: keywords.length - fresh.length });
}

exports.getAllKeywords = async (req, res) => {
  try {
    res.json(await Keyword.find().sort({ createdAt: -1 }));
  } catch (error) {
    answerError(res, error, "Could not load keywords");
  }
};

exports.deleteKeyword = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Keyword not found" });
    const deleted = await Keyword.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Keyword not found" });
    res.json({ message: "Keyword deleted." });
  } catch (error) {
    answerError(res, error, "Could not delete the keyword");
  }
};

exports.exportKeywords = async (req, res) => {
  try {
    const keywords = await Keyword.find().sort({ platform: 1, keyword: 1 }).lean();
    sendCsv(res, "ctr_keywords.csv", [
      ["Keyword", (k) => k.keyword], ["Platform", (k) => PLATFORM_NAMES[k.platform] || k.platform], ["Added on", (k) => dateOnly(k.createdAt)],
    ], keywords);
  } catch (error) {
    answerError(res, error, "Could not export keywords");
  }
};
