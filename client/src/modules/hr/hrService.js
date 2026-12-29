import api from "../../services/api";

// HR module API (server/modules/hr). The website reads the hiring process page and the
// billing form through services/hiringProcessService.js and services/billingAgreementService.js,
// without a login.

const getHiringProcess = async () => (await api.get("/m/hr/hiring-process")).data;

/** Saves the page. `revision` is the one it was loaded at; a newer save on the server answers 409. */
const saveHiringProcess = async (page, revision) => (await api.put("/m/hr/hiring-process", { page, revision })).data;

// Billing & Service Agreement.
const getBillingForm = async () => (await api.get("/m/hr/billing-form")).data;
const saveBillingForm = async (form, revision) => (await api.put("/m/hr/billing-form", { form, revision })).data;

const getBillingResponses = async () => (await api.get("/m/hr/billing/responses")).data;
const getBillingResponse = async (id) => (await api.get(`/m/hr/billing/responses/${encodeURIComponent(id)}`)).data.response;
/** `changes` holds any of { answers, status, notes }; `version` is the one it was loaded at. */
const updateBillingResponse = async (id, version, changes) => (await api.patch(`/m/hr/billing/responses/${encodeURIComponent(id)}`, { version, ...changes })).data.response;
const deleteBillingResponse = async (id) => { await api.delete(`/m/hr/billing/responses/${encodeURIComponent(id)}`); };

/** Downloads every response as an Excel file. */
const downloadBillingResponses = async () => {
  const response = await api.get("/m/hr/billing/responses/export", { responseType: "blob" });
  const name = /filename="([^"]+)"/.exec(response.headers["content-disposition"] || "")?.[1] || "billing-responses.xlsx";
  const url = URL.createObjectURL(response.data);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// Hiring pipeline (candidates). `version` is the one a candidate was loaded at.
const getCandidates = async () => (await api.get("/m/hr/candidates")).data;
const addCandidate = async (candidate) => (await api.post("/m/hr/candidates", candidate)).data.candidate;
const updateCandidate = async (id, version, changes) => (await api.patch(`/m/hr/candidates/${encodeURIComponent(id)}`, { version, ...changes })).data.candidate;
const removeCandidate = async (id) => { await api.delete(`/m/hr/candidates/${encodeURIComponent(id)}`); };

const getSheetBackup = async () => (await api.get("/m/hr/billing/backup")).data;
/** Connects the Google Sheet at `sheet` (a link); an empty link disconnects it. */
const connectSheetBackup = async (sheet) => (await api.put("/m/hr/billing/backup", { sheet })).data;
const syncSheetBackup = async () => (await api.post("/m/hr/billing/backup/sync", {})).data;

export default {
  getHiringProcess, saveHiringProcess,
  getBillingForm, saveBillingForm,
  getBillingResponses, getBillingResponse, updateBillingResponse, deleteBillingResponse, downloadBillingResponses,
  getSheetBackup, connectSheetBackup, syncSheetBackup,
  getCandidates, addCandidate, updateCandidate, removeCandidate,
};
