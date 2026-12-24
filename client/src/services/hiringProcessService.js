import publicApi from "./publicApi";

// The hiring process page HR edits in Glow Hub (server/modules/hr). Read without a login.
const getHiringProcess = async () => (await publicApi.get("/m/hr/public/hiring-process")).data.page;

export default { getHiringProcess };
