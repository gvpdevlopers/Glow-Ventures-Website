import publicApi from "./publicApi";

// The Billing & Service Agreement form HR edits in Glow Hub (server/modules/hr). No login.
const getForm = async () => (await publicApi.get("/m/hr/public/billing-agreement")).data;

/** Sends { answers, accepted, formRevision, website }; returns { reference, acceptedAt, thankYou }. */
const submit = async (submission) => (await publicApi.post("/m/hr/public/billing-agreement", submission)).data;

export default { getForm, submit };
