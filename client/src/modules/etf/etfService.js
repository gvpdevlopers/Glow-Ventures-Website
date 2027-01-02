import api from "../../services/api";

// ETF API (server/modules/etf). Every call needs a signed-in person with the module.
const base = "/m/etf";
const data = async (request) => (await request).data;
const enc = encodeURIComponent;

const etfService = {
  status: () => data(api.get(`${base}/status`)),
  listMailboxes: () => data(api.get(`${base}/mailboxes`)),
  addMailboxes: (addresses) => data(api.post(`${base}/mailboxes`, { addresses })),
  testMailbox: (id) => data(api.post(`${base}/mailboxes/${enc(id)}/test`)),
  testAll: () => data(api.post(`${base}/mailboxes/test-all`, {}, { timeout: 180000 })),
  removeMailbox: (id) => data(api.delete(`${base}/mailboxes/${enc(id)}`)),
  syncNow: () => data(api.post(`${base}/sync`, {}, { timeout: 180000 })),

  listThreads: (params) => data(api.get(`${base}/threads`, { params })),
  getThread: (id) => data(api.get(`${base}/threads/${enc(id)}`)),
  setDone: (id, done) => data(api.post(`${base}/threads/${enc(id)}/done`, { done })),
  reply: (id, text, replyAll, attachments) => data(api.post(`${base}/threads/${enc(id)}/reply`, { text, replyAll, attachments }, { timeout: 120000 })),
  send: (email) => data(api.post(`${base}/send`, email, { timeout: 120000 })),
  assign: (id, userId) => data(api.post(`${base}/threads/${enc(id)}/assign`, { userId })),
  people: () => data(api.get(`${base}/people`)),
  downloadAttachment: async (threadId, messageId, file) => {
    const response = await api.get(`${base}/threads/${enc(threadId)}/attachments/${enc(messageId)}/${enc(file.id)}`, { params: { name: file.name }, responseType: "blob", timeout: 120000 });
    return response.data;
  },

  templates: () => data(api.get(`${base}/templates`)),
  saveTemplate: (template) => data(template.id ? api.put(`${base}/templates/${enc(template.id)}`, template) : api.post(`${base}/templates`, template)),
  removeTemplate: (id) => data(api.delete(`${base}/templates/${enc(id)}`)),

  settings: () => data(api.get(`${base}/settings`)),
  saveSettings: (settings) => data(api.put(`${base}/settings`, settings)),
  report: (days) => data(api.get(`${base}/report`, { params: { days } })),
};

export default etfService;
