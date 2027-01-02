import etfService from "./etfService";

// Saved replies, loaded once per visit and shared by every picker on the page.
let cache = null;
export const loadTemplates = () => (cache ||= etfService.templates().then((result) => result.templates).catch((error) => { cache = null; throw error; }));
export const forgetTemplates = () => { cache = null; };
