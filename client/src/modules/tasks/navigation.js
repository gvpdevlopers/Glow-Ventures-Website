// Team Tasks screens in the hub sidebar. `level` is the least Team Tasks access that shows
// the page; `end: false` keeps a page highlighted on the pages under it.
export const tasksPages = [
  { path: "/m/tasks", title: "My day", level: "view" },
  { path: "/m/tasks/board", title: "Tasks", level: "view", end: false, also: [{ path: "/m/tasks/t", title: "Task" }] },
  { path: "/m/tasks/team", title: "Team today", level: "edit" },
  { path: "/m/tasks/reports", title: "Reports", level: "view" },
  { path: "/m/tasks/month", title: "Month end", level: "view" },
  { path: "/m/tasks/settings", title: "Schedules & leave", level: "edit" },
];
