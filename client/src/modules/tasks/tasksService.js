import api from "../../services/api";

// Team Tasks API (server/modules/tasks). Every call needs a signed-in person with the module.

const base = "/m/tasks";
const data = async (request) => (await request).data;
const enc = encodeURIComponent;
// task id -> the version our last save got back.
const savedVersions = new Map();

const tasksService = {
  bootstrap: () => data(api.get(`${base}/bootstrap`)),

  listTasks: (params) => data(api.get(`${base}/tasks`, { params })),
  getTask: (id) => data(api.get(`${base}/tasks/${enc(id)}`)),
  createTask: (task) => data(api.post(`${base}/tasks`, task)),
  /** `version` is the one the task was loaded at; a newer save answers 409. */
  // A screen can still hold the version it loaded after our own save moved it on (two quick changes in a
  // row); send the newer one. Someone else's change still comes back as a conflict.
  updateTask: async (id, version, changes) => {
    const result = await data(api.patch(`${base}/tasks/${enc(id)}`, { version: Math.max(version ?? 0, savedVersions.get(id) ?? 0) || version, ...changes }));
    if (result?.task?.version != null) savedVersions.set(id, result.task.version);
    return result;
  },
  commentTask: (id, text) => data(api.post(`${base}/tasks/${enc(id)}/comments`, { text })),
  deleteTask: (id) => api.delete(`${base}/tasks/${enc(id)}`),

  getDay: (params) => data(api.get(`${base}/day`, { params })),
  sendReport: (date, slot, report) => data(api.put(`${base}/reports/${enc(date)}/${enc(slot)}`, report)),
  listReports: (params) => data(api.get(`${base}/reports`, { params })),
  commentReport: (id, text, reviewed = false) => data(api.post(`${base}/reports/${enc(id)}/comments`, { text, reviewed })),

  getTeam: (date) => data(api.get(`${base}/team`, { params: { date } })),
  nudge: (userId, slot, date, text = "") => data(api.post(`${base}/nudges`, { userId, slot, date, text })),

  getSchedules: () => data(api.get(`${base}/schedules`)),
  saveSchedule: (userId, schedule) => data(api.put(`${base}/schedules/${enc(userId)}`, schedule)),
  saveSettings: (settings) => data(api.put(`${base}/settings`, settings)),

  listDays: (month) => data(api.get(`${base}/days`, { params: { month } })),
  addDay: (day) => data(api.post(`${base}/days`, day)),
  removeDay: (id) => api.delete(`${base}/days/${enc(id)}`),

  getMonth: (month) => data(api.get(`${base}/month`, { params: { month } })),
  saveReview: (month, userId, review) => data(api.put(`${base}/month/${enc(month)}/reviews/${enc(userId)}`, review)),
  saveSelfNote: (month, note) => data(api.put(`${base}/month/${enc(month)}/self`, { note })),
  async downloadMonth(month) {
    const response = await api.get(`${base}/month/${enc(month)}/export`, { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = Object.assign(document.createElement("a"), { href: url, download: `team-month-${month}.csv` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

export default tasksService;
