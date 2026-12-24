import api from "./api";

// Glow Hub core: the signed-in person's modules, the admin module overview and
// the activity log. Server routes: server/routes/hubRoutes.js.

const getMyModules = async () => (await api.get("/hub/modules")).data;

const getModuleOverview = async () => (await api.get("/hub/admin/modules")).data;

const getActivity = async (params = {}) => (await api.get("/hub/admin/activity", { params })).data;

// Counts for the home "Needs attention" row, one small call per module.
const getContentSummary = async () => (await api.get("/hub/summary/content")).data;
const getRelaySummary = async () => (await api.get("/m/relay/summary")).data;
const getCashbookSummary = async () => (await api.get("/m/cashbook/summary")).data;
const getHrSummary = async () => (await api.get("/m/hr/summary")).data;

// Order trends for Content › Overview, and the top-bar bell.
const getContentInsights = async (days = 30) => (await api.get("/hub/insights/content", { params: { days } })).data;
const getContentBreakdown = async (days = 30) => (await api.get("/hub/insights/content/breakdown", { params: { days } })).data;
const getContentNotifications = async () => (await api.get("/hub/notifications/content")).data;
const getRelayNotifications = async () => (await api.get("/m/relay/notifications")).data;
const getHrNotifications = async () => (await api.get("/m/hr/notifications")).data;

const hubService = { getMyModules, getModuleOverview, getActivity, getContentSummary, getRelaySummary, getCashbookSummary, getHrSummary,
  getContentInsights, getContentBreakdown, getContentNotifications, getRelayNotifications, getHrNotifications };

export default hubService;
