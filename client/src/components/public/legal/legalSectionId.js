// The cookies section keeps a fixed #cookies anchor so links to it survive renumbering.
export const legalSectionId = (number, title) => /^cookies and similar technologies$/i.test(title) ? "cookies" : `policy-${number}`;
