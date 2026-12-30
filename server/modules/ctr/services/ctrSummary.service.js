// Read-only summary of verified CTR checks over a period, for the hub's CTR
// overview and analytics screens: per platform, a row per day and per person,
// for the chosen period and the one before it. It only reads the check
// collections the verification runs write; nothing here changes them.
const InstagramCTRCheck = require("../models/InstagramCTRCheck");
const RedditCTRCheck = require("../models/RedditCTRCheck");
const QuoraCTRCheck = require("../models/QuoraCTRCheck");
const User = require("../models/User");
const { businessDate } = require("../utils/businessDate");

const PERIODS = [7, 30, 90];
const BUCKETS = ["done", "review", "not_done", "unavailable", "pending"];

/** "2026-12-30" moved by a number of days. */
function shiftDay(day, by) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + by);
  return date.toISOString().slice(0, 10);
}

/** The bucket a check status counts in: Quora's partial and every "suspicious" are reviews. */
function bucketOf(status) {
  if (status === "suspicious" || status === "partial") return "review";
  return BUCKETS.includes(status) ? status : null;
}

const empty = () => ({ done: 0, review: 0, not_done: 0, unavailable: 0, pending: 0, total: 0 });
const add = (counts, bucket) => { counts[bucket] += 1; counts.total += 1; };

/**
 * Pure part: results ({ date, status, person }) into the period's day rows,
 * per-person rows and totals for this period and the one before.
 */
function summarize(results, { days, today }) {
  const from = shiftDay(today, -(days - 1));
  const previousFrom = shiftDay(from, -days);
  const daily = new Map();
  const previousDaily = new Map();
  for (let index = 0; index < days; index += 1) { daily.set(shiftDay(from, index), empty()); previousDaily.set(shiftDay(previousFrom, index), empty()); }
  const people = new Map();
  const current = empty();
  const previous = empty();
  for (const { date, status, person } of results) {
    const bucket = bucketOf(status);
    if (!bucket || typeof date !== "string" || date > today || date < previousFrom) continue;
    if (date < from) { add(previous, bucket); add(previousDaily.get(date) || empty(), bucket); continue; }
    add(current, bucket);
    add(daily.get(date) || empty(), bucket);
    if (person) {
      if (!people.has(person)) people.set(person, empty());
      add(people.get(person), bucket);
    }
  }
  return {
    from, to: today, previousFrom,
    totals: current, previous,
    daily: [...daily].map(([date, counts]) => ({ date, ...counts })),
    // The period before, day by day, lined up with `daily` for a comparison line.
    previousDaily: [...previousDaily].map(([date, counts]) => ({ date, ...counts })),
    people: [...people].map(([id, counts]) => ({ id, ...counts })).sort((a, b) => b.total - a.total),
  };
}

/** Quora keeps one result per profile on the day's check; older checks have one status for the account. */
function quoraResults(check) {
  const person = check.employeeId ? String(check.employeeId) : null;
  const profiles = check.claimMode === "profile" ? ["profile1", "profile2"].map((key) => check.profileResults?.[key]).filter(Boolean) : [];
  if (!profiles.length) return [{ date: check.date, status: check.status, person }];
  return profiles.map((profile) => ({ date: check.date, status: profile.status, person }));
}

async function ctrSummary({ days: asked } = {}) {
  const days = PERIODS.includes(Number(asked)) ? Number(asked) : 30;
  const today = businessDate();
  const since = shiftDay(today, -(days * 2 - 1));
  const query = { date: { $gte: since, $lte: today } };
  const fields = "date status employeeId";
  const [instagram, reddit, quora] = await Promise.all([
    InstagramCTRCheck.find(query).select(fields).lean(),
    RedditCTRCheck.find(query).select(fields).lean(),
    QuoraCTRCheck.find(query).select(`${fields} claimMode profileResults.profile1.status profileResults.profile2.status`).lean(),
  ]);
  const simple = (check) => ({ date: check.date, status: check.status, person: check.employeeId ? String(check.employeeId) : null });
  const platforms = {
    instagram: summarize(instagram.map(simple), { days, today }),
    reddit: summarize(reddit.map(simple), { days, today }),
    quora: summarize(quora.flatMap(quoraResults), { days, today }),
  };
  // Names for the people rows, from the CTR app's own people list.
  const ids = [...new Set(Object.values(platforms).flatMap((platform) => platform.people.map((person) => person.id)))];
  const users = ids.length ? await User.find({ _id: { $in: ids } }).select("fullName username").lean() : [];
  const names = new Map(users.map((user) => [String(user._id), user.fullName || user.username]));
  for (const platform of Object.values(platforms)) for (const person of platform.people) person.name = names.get(person.id) || "Former team member";
  return { days, today, platforms };
}

module.exports = { ctrSummary, summarize, shiftDay, bucketOf, PERIODS };
