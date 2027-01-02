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
  reply: (id, text, replyAll) => data(api.post(`${base}/threads/${enc(id)}/reply`, { text, replyAll })),
  send: (email) => data(api.post(`${base}/send`, email)),
};

export default etfService;
