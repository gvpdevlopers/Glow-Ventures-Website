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
};

export default etfService;
