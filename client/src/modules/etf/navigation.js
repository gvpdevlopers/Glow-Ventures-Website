// ETF screens in the hub top bar. `level` is the least ETF access that shows the page;
// `also` keeps Replies highlighted on a conversation.
export const etfPages = [
  { path: "/m/etf", title: "Replies", level: "view", also: [{ path: "/m/etf/t", title: "Conversation" }] },
  { path: "/m/etf/accounts", title: "Email accounts", level: "manage" },
];
