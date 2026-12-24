// The hiring process page that HR shares with candidates (/hiring-process on the
// website). HR edits it in Glow Hub; this file holds the rules for what a saved
// page may contain, and the first version, taken from HR's
// "Hiring & Interview Process" document (December 2026).
//
// Everything is plain text. The website prints it as text, never as HTML, and
// keeps line breaks inside the longer fields.

class HrError extends Error {
  /** `extra` adds details for the screen, such as { field } for the answer to fix. */
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const LIMITS = Object.freeze({
  title: 120,
  intro: 1000,
  steps: 12,
  stepTitle: 140,
  stepIntro: 600,
  points: 10,
  pointLabel: 100,
  pointText: 800,
  noteLabel: 60,
  noteText: 600,
  closing: 1000,
});

const deepFreeze = (value) => {
  if (value && typeof value === "object") Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
};

const DEFAULT_HIRING_PROCESS = deepFreeze({
  title: "Hiring & interview process",
  intro: "Thank you for your interest in joining Glow Ventures. To ensure transparency and a smooth experience, here is our step-by-step hiring and onboarding process.",
  steps: [
    {
      title: "Application & resume screening",
      intro: "",
      points: [
        { label: "Channel review", text: "All resumes and CVs received through our official website (glowventures.org), LinkedIn and job portals are carefully reviewed by our HR team." },
        { label: "Shortlisting", text: "Only candidates whose skills and experience align with our role requirements are shortlisted for the next stage." },
      ],
      note: null,
    },
    {
      title: "Interview scheduling & attendance policy",
      intro: "",
      points: [
        { label: "Candidate contact", text: "Shortlisted candidates are contacted by email, WhatsApp or the job platform they applied through (and by phone, if required) with details of the first interview round." },
      ],
      note: { label: "Attendance policy", text: "Punctuality is strictly valued. If a candidate misses 2 scheduled meetings or interviews, their application will be automatically rejected." },
    },
    {
      title: "Three-stage interview process",
      intro: "Every shortlisted candidate goes through three structured rounds.",
      points: [
        { label: "Round 1: First introduction round", text: "An initial conversation with HR to understand your background, communication skills and basic role alignment." },
        { label: "Round 2: Practical round", text: "A role-specific task or skill assessment to evaluate your practical capabilities, along with a discussion on variable compensation where applicable." },
        { label: "Round 3: Admin 1-on-1 round", text: "A final one-on-one discussion with leadership or management to evaluate overall fit and expectations." },
      ],
      note: null,
    },
    {
      title: "Final selection & feedback",
      intro: "",
      points: [
        { label: "Status updates", text: "Once the entire hiring process for the position is completed, all interviewed candidates are officially informed of their selection or rejection by email and WhatsApp." },
      ],
      note: null,
    },
    {
      title: "Background verification (BGV)",
      intro: "",
      points: [
        { label: "Document submission", text: "Selected candidates will be asked to submit their personal details and past work records through an official form." },
        { label: "Verification check", text: "Our HR team conducts a thorough verification and background check." },
      ],
      note: { label: "Please note", text: "Any discrepancy, or inappropriate or false information, found during verification will lead to immediate rejection." },
    },
    {
      title: "Offer letter & onboarding formalities",
      intro: "",
      points: [
        { label: "Official offer", text: "Upon clearing background verification, you will receive your official offer letter and joining letter." },
        { label: "Contract review", text: "HR will share the non-disclosure agreement (NDA) and the employment contract or bond terms." },
        { label: "First-week requirements", text: "Within the first week of joining, the NDA must be duly signed and any applicable security formalities (such as a security cheque, if part of the agreed terms) must be completed." },
      ],
      note: null,
    },
  ],
  closing: "",
});

// Control characters and direction overrides never belong in page text.
const UNWANTED = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

/** Cleans one text field. Short fields become one line; long fields keep single blank lines. */
function cleanText(value, where, { max, multiline = false, required = false }) {
  if (value == null) value = "";
  if (typeof value !== "string") throw new HrError(400, `${where} must be text.`);
  let text = value.replace(/\r\n?/g, "\n").replace(UNWANTED, "");
  text = multiline
    ? text.split("\n").map((line) => line.replace(/[ \t\u00A0]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim()
    : text.replace(/\s+/g, " ").trim();
  if (required && !text) throw new HrError(400, `${where} can't be empty.`);
  if (text.length > max) throw new HrError(400, `${where} is too long: at most ${max} characters.`);
  return text;
}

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

/**
 * Checks a page sent by the editor and returns a clean copy with only the
 * known fields. Throws HrError(400) with a message that names the field.
 */
function normalizeHiringProcess(input) {
  const page = object(input, "The page");
  const steps = list(page.steps, "Steps", LIMITS.steps).map((rawStep, index) => {
    const name = `Step ${index + 1}`;
    const step = object(rawStep, name);
    const points = list(step.points, `${name} points`, LIMITS.points).map((rawPoint, pointIndex) => {
      const where = `${name}, point ${pointIndex + 1}`;
      const point = object(rawPoint, where);
      return {
        label: cleanText(point.label, `${where} heading`, { max: LIMITS.pointLabel }),
        text: cleanText(point.text, `${where} text`, { max: LIMITS.pointText, multiline: true, required: true }),
      };
    });
    const rawNote = step.note == null ? {} : object(step.note, `${name} note`);
    const noteText = cleanText(rawNote.text, `${name} note`, { max: LIMITS.noteText, multiline: true });
    const noteLabel = cleanText(rawNote.label, `${name} note heading`, { max: LIMITS.noteLabel });
    const clean = {
      title: cleanText(step.title, `${name} title`, { max: LIMITS.stepTitle, required: true }),
      intro: cleanText(step.intro, `${name} introduction`, { max: LIMITS.stepIntro, multiline: true }),
      points,
      note: noteText ? { label: noteLabel, text: noteText } : null,
    };
    if (!clean.intro && !points.length && !clean.note) {
      throw new HrError(400, `${name} needs some text: an introduction, a point or a note.`);
    }
    return clean;
  });
  if (!steps.length) throw new HrError(400, "Add at least one step.");
  return {
    title: cleanText(page.title, "The page title", { max: LIMITS.title, required: true }),
    intro: cleanText(page.intro, "The introduction", { max: LIMITS.intro, multiline: true }),
    steps,
    closing: cleanText(page.closing, "The closing note", { max: LIMITS.closing, multiline: true }),
  };
}

/** The content fields of a stored page, falling back to the first version. */
const contentOf = (doc) => {
  const source = doc || DEFAULT_HIRING_PROCESS;
  return {
    title: source.title,
    intro: source.intro || "",
    steps: (source.steps || []).map((step) => ({
      title: step.title,
      intro: step.intro || "",
      points: (step.points || []).map((point) => ({ label: point.label || "", text: point.text })),
      note: step.note?.text ? { label: step.note.label || "", text: step.note.text } : null,
    })),
    closing: source.closing || "",
  };
};

module.exports = { HrError, LIMITS, DEFAULT_HIRING_PROCESS, normalizeHiringProcess, contentOf, cleanText };
