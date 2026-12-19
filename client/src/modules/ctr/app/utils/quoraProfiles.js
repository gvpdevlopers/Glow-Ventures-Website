// Keep profile counts and statuses consistent with the rows in the account table.
export function getQuoraProfiles(account) {
  const numbers = [1];
  if (account.name2 || account.email2 || account.profileUrl2) numbers.push(2);
  return numbers.map(number => ({
    number,
    status: account[`profileStatus${number}`] || account.status,
  }));
}

export function countQuoraProfiles(accounts) {
  return accounts.flatMap(getQuoraProfiles).reduce((counts, profile) => {
    counts.total += 1;
    if (Object.hasOwn(counts, profile.status)) counts[profile.status] += 1;
    return counts;
  }, { total: 0, working: 0, suspicious: 0, not_working: 0 });
}

export function hasUnmarkedWorkingQuoraProfile(account, claims) {
  if (claims[`${account._id}:legacy`]) return false;
  return getQuoraProfiles(account).some(profile =>
    profile.status !== "not_working" && !claims[`${account._id}:${profile.number}`]
  );
}
