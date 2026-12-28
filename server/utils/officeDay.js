// The start of today in the office's time zone (India), as a Date. "Today" on the hub home
// means the office day, whatever the server's own clock zone is.
const officeDate = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
const officeDayStart = (now = new Date()) => new Date(`${officeDate(now)}T00:00:00+05:30`);

module.exports = { officeDate, officeDayStart };
