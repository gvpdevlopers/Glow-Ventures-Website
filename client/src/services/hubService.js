import api from "./api";

// Glow Hub core: the signed-in person's modules, the admin module overview and
// the activity log. Server routes: server/routes/hubRoutes.js.

const getMyModules = async () => (await api.get("/hub/modules")).data;

// Whether a module is set up on this server (its own database, CTR's key).
const getModuleStatus = async (key) => (await api.get(`/hub/modules/${key}/status`)).data;

const getModuleOverview = async () => (await api.get("/hub/admin/modules")).data;

const getActivity = async (params = {}) => (await api.get("/hub/admin/activity", { params })).data;

// Counts for the home "Needs attention" row, one small call per module.
const getContentSummary = async () => (await api.get("/hub/summary/content")).data;
const getRelaySummary = async () => (await api.get("/m/support/summary")).data;
const getCashbookSummary = async () => (await api.get("/m/cashbook/summary")).data;
const getHrSummary = async () => (await api.get("/m/hr/summary")).data;
// Ranking: keywords tracked and how many sit in the top 10 (the module's own overview).
const getRankingSummary = async () => (await api.get("/m/ranking/overview")).data?.summary || null;
// CTR Monitor (managers only): today's Instagram and Quora checks, added together.
const getCtrToday = async () => {
  const results = await Promise.allSettled([api.get("/m/ctr/admin/instagram/dashboard"), api.get("/m/ctr/admin/quora/dashboard")]);
  const summaries = results.filter((result) => result.status === "fulfilled" && result.value.data?.summary).map((result) => result.value.data.summary);
  if (!summaries.length) throw new Error("No CTR summary");
  const add = (key) => summaries.reduce((total, summary) => total + (Number(summary[key]) || 0), 0);
  return { total: add("total"), done: add("done"), pending: add("pending"), problems: add("not_done") + add("suspicious") };
};

// Order trends for Content › Overview, and the top-bar bell.
const getContentInsights = async (days = 30) => (await api.get("/hub/insights/content", { params: { days } })).data;
const getContentBreakdown = async (days = 30) => (await api.get("/hub/insights/content/breakdown", { params: { days } })).data;
const getContentNotifications = async () => (await api.get("/hub/notifications/content")).data;
const getRelayNotifications = async () => (await api.get("/m/support/notifications")).data;
const getHrNotifications = async () => (await api.get("/m/hr/notifications")).data;
const getTasksNotifications = async () => (await api.get("/m/tasks/notifications")).data;
const getTasksSummary = async () => (await api.get("/m/tasks/summary")).data?.summary || null;
const getEtfNotifications = async () => (await api.get("/m/etf/notifications")).data;
const getEtfSummary = async () => (await api.get("/m/etf/summary")).data?.summary || null;

const hubService = { getMyModules, getModuleStatus, getModuleOverview, getActivity, getContentSummary, getRelaySummary, getCashbookSummary, getHrSummary, getRankingSummary, getCtrToday,
  getContentInsights, getContentBreakdown, getContentNotifications, getRelayNotifications, getHrNotifications, getTasksNotifications, getTasksSummary,
  getEtfNotifications, getEtfSummary };

export default hubService;
