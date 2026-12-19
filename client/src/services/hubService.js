import api from "./api";

// Glow Hub core: the signed-in person's modules, the admin module overview and
// the activity log. Server routes: server/routes/hubRoutes.js.

const getMyModules = async () => (await api.get("/hub/modules")).data;

const getModuleOverview = async () => (await api.get("/hub/admin/modules")).data;

const getActivity = async (params = {}) => (await api.get("/hub/admin/activity", { params })).data;

const hubService = { getMyModules, getModuleOverview, getActivity };

export default hubService;
