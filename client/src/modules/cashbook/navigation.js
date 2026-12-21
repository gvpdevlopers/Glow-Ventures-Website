// Cash Book screens in the hub sidebar. `tab` is the screen inside the frame (#hash).
// The Boss (Cash Book at manage level) also sees Team; everyone else sees only their own entries.
export function cashbookPages(level) {
  const boss = level === "manage";
  return [
    { path: "/m/cashbook", tab: "overview", title: "Overview" },
    { path: "/m/cashbook/entries", tab: "entries", title: boss ? "Entries" : "My entries" },
    ...(boss ? [{ path: "/m/cashbook/team", tab: "team", title: "Team" }] : []),
    { path: "/m/cashbook/chat", tab: "chat", title: "Chat" },
  ];
}
