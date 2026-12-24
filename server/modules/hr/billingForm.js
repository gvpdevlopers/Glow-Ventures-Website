// Billing & Service Agreement: the form clients fill in at /billing-agreement on the
// website. HR and admins change its fields, terms and declaration in Glow Hub
// (HR > Billing form); this file holds the rules for that form and for the
// answers clients send. The first version is the one HR used before (December 2026).
//
// Text is plain. In terms and the declaration, **double asterisks** mark words
// the website shows in bold, and a blank line starts a new paragraph.

const { HrError, cleanText } = require("./hiringProcess");

const FIELD_TYPES = Object.freeze({
  text: "Short answer",
  textarea: "Paragraph",
  email: "Email address",
  phone: "Phone number",
  gstin_pan: "GSTIN or PAN",
  address: "Address",
  number: "Number",
  date: "Date",
  select: "Dropdown",
});

const LIMITS = Object.freeze({
  title: 120,
  intro: 600,
  fields: 30,
  fieldLabel: 140,
  fieldHelp: 300,
  options: 30,
  option: 80,
  terms: 40,
  termTitle: 120,
  termBody: 3000,
  declaration: 3000,
  consent: 400,
  thankYou: 600,
});

// Longest answer accepted, as typed. A GSTIN or PAN may come with spaces or dashes;
// its own length is checked once they are removed.
const ANSWER_LIMITS = Object.freeze({ text: 300, textarea: 2000, address: 1000, email: 254, phone: 20, gstin_pan: 30, number: 20, date: 10, select: 80 });

const deepFreeze = (value) => {
  if (value && typeof value === "object") Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};

const DEFAULT_BILLING_FORM = deepFreeze({
  title: "Billing & service agreement",
  intro: "Share your billing and project details, then read and accept our terms of service.",
  fields: [
    { id: "company", label: "Company / firm name", help: "As per GST, if applicable.", type: "text", required: true, options: [] },
    { id: "representative", label: "Authorised representative's full name", help: "", type: "text", required: true, options: [] },
    { id: "phone", label: "Contact number", help: "", type: "phone", required: true, options: [] },
    { id: "email", label: "Billing email address", help: "", type: "email", required: true, options: [] },
    { id: "address", label: "Complete billing address with PIN code", help: "", type: "address", required: true, options: [] },
    { id: "tax_id", label: "GST number (GSTIN) or PAN number", help: "", type: "gstin_pan", required: true, options: [] },
    { id: "project", label: "Real estate project name", help: "", type: "text", required: true, options: [] },
  ],
  terms: [
    { title: "Package & scope of work", body: "The scope of work, deliverables, pricing and service duration shall be governed by the package mutually agreed upon in writing or selected through content.glowventures.org. Any additional services beyond the agreed package shall be **charged separately**." },
    { title: "Upfront payment policy", body: "Glow Ventures operates on a **100% upfront payment policy**. No planning, scripting, shooting, editing, advertising or other services shall commence until the entire agreed payment, including applicable taxes, is received." },
    { title: "Renewals & service suspension", body: "For recurring packages, renewal payments must be completed **within the first 5 days** of the renewed service cycle. Failure to complete the payment within this period shall result in the **suspension of all ongoing services**. Resumption shall be subject to payment clearance and resource availability. Glow Ventures shall not be responsible for delays arising from such suspension." },
    { title: "Advertising budget & carry forward", body: "Any unutilised advertising budget **shall not be refunded or adjusted against other services** and must be utilised in the subsequent advertising cycle.\n\nIf the budget remains unutilised due to the client's request to slow down, pause or restrict advertising activities, **additional ads management charges shall apply** for the extended duration.\n\nHowever, if the budget remains unutilised due to a strategic decision made by Glow Ventures, the ads management duration shall be extended accordingly **without additional management charges** for utilising the remaining budget.\n\nCarrying forward an advertising budget **does not extend the validity** of other services or deliverables." },
    { title: "Content revisions & approvals", body: "A maximum of **two reasonable revision rounds per deliverable** shall be included unless otherwise specified in the package. Major changes to previously approved scripts, concepts or creatives, as well as additional revisions, shall be chargeable.\n\nApprovals received through WhatsApp, email or other agreed communication channels shall be considered **valid project instructions**." },
    { title: "Shoot scheduling & reshoots", body: "The client shall ensure that the property, site, personnel and required facilities are ready at the scheduled shoot time. Additional visits, excessive waiting time, last-minute cancellations or reshoots arising from client-side changes **shall be chargeable**. Reshoots required due to production errors by Glow Ventures shall not attract additional charges." },
    { title: "Delivery timelines & client cooperation", body: "Delivery timelines are **subject to timely approvals, payments, site readiness, resource availability** and external factors such as weather conditions. Delays attributable to the client may result in revised production and delivery schedules." },
    { title: "Content accuracy & legal compliance", body: "The client is **responsible for providing and verifying accurate information** regarding property specifications, amenities, pricing, possession dates, RERA registration, government approvals and other project-related claims.\n\nGlow Ventures reserves the right to refuse misleading or legally non-compliant content. The client must verify all factual information before approving content for publication. This does not exclude Glow Ventures' own applicable legal obligations." },
    { title: "Package validity & unused deliverables", body: "All deliverables must be utilised **within the agreed package duration**. Unused deliverables resulting from client-side delays, unavailability or pending approvals shall not automatically carry forward to the next service cycle unless mutually agreed upon in writing." },
    { title: "Content ownership & raw files", body: "The agreed usage rights for final deliverables shall be granted **upon receipt of full payment**, subject to applicable third-party licensing restrictions. Raw footage, editable files and source files are not included unless explicitly mentioned in the agreed package.\n\nProduction files and raw footage **may be deleted after 30 days** of final delivery." },
    { title: "Additional expenses", body: "Expenses related to models, anchors, influencers, travel, accommodation, props, studio rentals, licensed music and other third-party resources shall be **charged separately** if not included in the selected package." },
    { title: "Marketing performance", body: "Glow Ventures **does not guarantee** a specific number of views, reach, leads, enquiries, site visits, bookings, sales or conversions unless explicitly committed in writing." },
    { title: "Cancellation & refunds", body: "In case of cancellation by the client after commencement of work, payments towards completed work, allocated resources, production expenses and non-recoverable commitments **shall be non-refundable**. Any remaining amount shall be settled in accordance with the agreed package terms and applicable law." },
    { title: "Billing & taxation", body: "The client is responsible for providing **accurate billing and GST details before invoice generation**. Any subsequent changes or corrections shall be subject to applicable taxation regulations." },
    { title: "Portfolio & promotional rights", body: "Glow Ventures **may showcase publicly released content** produced for the client, along with the associated brand name and logo, for its portfolio, case studies, website and promotional activities, subject to applicable rights and any confidentiality restrictions mutually agreed upon in writing." },
    { title: "Additional commitments", body: "Any additional commitments, complimentary services, discounts or modifications to the agreed package shall be **valid only upon written confirmation** from an authorised representative of Glow Ventures." },
  ],
  declaration: "I hereby confirm that the information provided is accurate and that I am authorised to accept these terms on behalf of the mentioned company or organisation.\n\nI have read, understood and agreed to the selected package, payment policies, service terms, content usage and promotional permissions mentioned above. I acknowledge that submitting this form constitutes my electronic acceptance of the same and authorise Glow Ventures to proceed upon completion of the required payment.",
  consent: "I have read, understood and agree to all the Terms & Conditions and the above declaration.",
  thankYou: "Thank you. We have received your details and your acceptance of our terms.",
});

const FIELD_ID = /^[a-z][a-z0-9_]{1,39}$/;

const list = (value, where, max) => {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new HrError(400, `${where} must be a list.`);
  if (value.length > max) throw new HrError(400, `${where}: at most ${max}.`);
  return value;
};

const object = (value, where) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HrError(400, `${where} is not in the right format.`);
  return value;
};

/** Checks a form sent by the editor and returns a clean copy. Throws HrError(400) naming the problem. */
function normalizeBillingForm(input) {
  const form = object(input, "The form");
  const ids = new Set();
  const fields = list(form.fields, "Fields", LIMITS.fields).map((raw, index) => {
    const where = `Field ${index + 1}`;
    const field = object(raw, where);
    const id = typeof field.id === "string" ? field.id : "";
    if (!FIELD_ID.test(id)) throw new HrError(400, `${where} has no valid id. Reload the page and try again.`);
    if (ids.has(id)) throw new HrError(400, `${where} has the same id as another field. Reload the page and try again.`);
    ids.add(id);
    const type = typeof field.type === "string" && Object.hasOwn(FIELD_TYPES, field.type) ? field.type : null;
    if (!type) throw new HrError(400, `${where}: choose what kind of answer it takes.`);
    const options = type === "select"
      ? list(field.options, `${where} choices`, LIMITS.options).map((option, optionIndex) => cleanText(option, `${where}, choice ${optionIndex + 1}`, { max: LIMITS.option, required: true }))
      : [];
    if (type === "select" && options.length < 2) throw new HrError(400, `${where}: a dropdown needs at least 2 choices.`);
    if (new Set(options.map((option) => option.toLowerCase())).size !== options.length) throw new HrError(400, `${where}: each choice must be different.`);
    return {
      id,
      label: cleanText(field.label, `${where} question`, { max: LIMITS.fieldLabel, required: true }),
      help: cleanText(field.help, `${where} hint`, { max: LIMITS.fieldHelp }),
      type,
      required: field.required === true,
      options,
    };
  });
  if (!fields.length) throw new HrError(400, "Add at least one field.");
  const terms = list(form.terms, "Terms", LIMITS.terms).map((raw, index) => {
    const where = `Term ${index + 1}`;
    const term = object(raw, where);
    return {
      title: cleanText(term.title, `${where} title`, { max: LIMITS.termTitle, required: true }),
      body: cleanText(term.body, `${where} text`, { max: LIMITS.termBody, multiline: true, required: true }),
    };
  });
  if (!terms.length) throw new HrError(400, "Add at least one term.");
  return {
    title: cleanText(form.title, "The form title", { max: LIMITS.title, required: true }),
    intro: cleanText(form.intro, "The introduction", { max: LIMITS.intro, multiline: true }),
    fields,
    terms,
    declaration: cleanText(form.declaration, "The declaration", { max: LIMITS.declaration, multiline: true, required: true }),
    consent: cleanText(form.consent, "The agreement checkbox text", { max: LIMITS.consent, required: true }),
    thankYou: cleanText(form.thankYou, "The thank-you message", { max: LIMITS.thankYou, multiline: true }),
  };
}

/** The content of a stored form, falling back to the first version. */
const formOf = (doc) => {
  const source = doc || DEFAULT_BILLING_FORM;
  return {
    title: source.title,
    intro: source.intro || "",
    fields: (source.fields || []).map((field) => ({ id: field.id, label: field.label, help: field.help || "", type: field.type, required: field.required === true, options: [...(field.options || [])] })),
    terms: (source.terms || []).map((term) => ({ title: term.title, body: term.body })),
    declaration: source.declaration,
    consent: source.consent,
    thankYou: source.thankYou || "",
  };
};

// GSTIN: state code, PAN, entity number, Z, check character. PAN: 5 letters, 4 digits, 1 letter.
const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const answerError = (field, message) => new HrError(400, message, { field: field.id });

/** Cleans one answer for its field, or throws HrError(400) with `field` set. Empty answers return "". */
function cleanAnswer(field, value) {
  if (value == null) value = "";
  if (typeof value !== "string") throw answerError(field, `“${field.label}” must be text.`);
  const multiline = field.type === "textarea" || field.type === "address";
  let text;
  try {
    text = cleanText(value, `“${field.label}”`, { max: ANSWER_LIMITS[field.type], multiline });
  } catch (error) {
    throw answerError(field, error.message);
  }
  if (!text) {
    if (field.required) throw answerError(field, `Please fill in “${field.label}”.`);
    return "";
  }
  switch (field.type) {
    case "email":
      if (!EMAIL.test(text)) throw answerError(field, "Enter a valid email address, like name@company.com.");
      return text;
    case "phone": {
      const digits = text.replace(/\D/g, "");
      if (!/^\+?[\d\s()-]+$/.test(text) || digits.length < 8 || digits.length > 15) throw answerError(field, "Enter a valid phone number, like +91 98765 43210.");
      return text;
    }
    case "gstin_pan": {
      const code = text.replace(/[\s-]/g, "").toUpperCase();
      if (!GSTIN.test(code) && !PAN.test(code)) throw answerError(field, "Enter a 15-character GSTIN (like 24ABCDE1234F1Z5) or a 10-character PAN (like ABCDE1234F).");
      return code;
    }
    case "number":
      if (!/^-?\d+(\.\d+)?$/.test(text)) throw answerError(field, `“${field.label}” must be a number.`);
      return text;
    case "date": {
      const valid = /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) && new Date(`${text}T00:00:00Z`).toISOString().startsWith(text);
      if (!valid) throw answerError(field, `“${field.label}” must be a date.`);
      return text;
    }
    case "select":
      if (!field.options.includes(text)) throw answerError(field, `Choose one of the options for “${field.label}”.`);
      return text;
    default:
      return text;
  }
}

/**
 * Checks every answer against the form. Returns { answers } keyed by field id, or
 * throws HrError(400) for the first problem, with `field` set to the field's id.
 * With `partial`, only the fields present in the input are checked (staff edits).
 */
function cleanAnswers(form, input, { partial = false } = {}) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const answers = {};
  for (const field of form.fields) {
    if (partial && !Object.hasOwn(source, field.id)) continue;
    answers[field.id] = cleanAnswer(partial ? { ...field, required: false } : field, source[field.id]);
  }
  return answers;
}

/** What a client accepted, kept with each response as the record of acceptance. */
const agreementOf = (form, revision) => ({
  revision,
  title: form.title,
  terms: form.terms.map((term) => ({ title: term.title, body: term.body })),
  declaration: form.declaration,
  consent: form.consent,
});

module.exports = {
  FIELD_TYPES, LIMITS, ANSWER_LIMITS, DEFAULT_BILLING_FORM, GSTIN, PAN,
  normalizeBillingForm, formOf, cleanAnswer, cleanAnswers, agreementOf,
};
