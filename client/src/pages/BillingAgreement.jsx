import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, m as motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowLeft, Check, ChevronDown, Info, Pencil, Printer, RotateCw } from "lucide-react";
import BrandIntroHero from "../components/public/BrandIntroHero";
import RichParagraphs from "../components/RichParagraphs";
import { ButtonWithIcon } from "../components/ui/button-witn-icon";
import billingAgreementService from "../services/billingAgreementService";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { describeTaxId, GSTIN, PAN, normalizeTaxId } from "../utils/taxId";
import "../styles/billing-agreement.css";

// The Billing & Service Agreement clients fill in before work starts. HR shares the
// link, and edits the questions, terms and declaration in Glow Hub (HR > Billing form).
// The page loads them when it opens, so the prerendered page shows the loading state.
// Three steps: details, terms, acceptance. What a client types stays in this browser
// tab (sessionStorage) until it is sent, so a reload loses nothing.
// Unlisted: kept out of the menus and the sitemap, and marked noindex (config/public-site.js).

const FALLBACK_TITLE = "Billing & service agreement";
const STEPS = ["Your details", "Our terms", "Accept & send"];
const DRAFT_KEY = "glow.billing-agreement.draft";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PIN = /(?:^|\D)[1-9]\d{2}\s?\d{3}(?:\D|$)/;
const EMAIL_TYPOS = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmail.co": "gmail.com",
  "gmail.con": "gmail.com", "hotmial.com": "hotmail.com", "outlok.com": "outlook.com", "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com",
  "rediffmail.con": "rediffmail.com",
};
const AUTOCOMPLETE = { company: "organization", representative: "name" };
const AUTOCOMPLETE_BY_TYPE = { email: "email", phone: "tel", address: "street-address" };

const two = (number) => String(number).padStart(2, "0");
const countWords = (text) => String(text || "").split(/\s+/).filter(Boolean).length;
// Reading at about 200 words a minute, plus a minute for the details.
const minutesFor = (form) => 1 + Math.max(1, Math.round((form.terms.reduce((sum, term) => sum + countWords(term.title) + countWords(term.body), 0) + countWords(form.declaration)) / 200));
const formatWhen = (value) => `${new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value))} IST`;
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const readDraft = () => {
  try { return JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) || "null"); } catch { return null; }
};
const saveDraft = (answers) => {
  try { window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ answers })); } catch { /* storage blocked: the form still works */ }
};
const dropDraft = () => {
  try { window.sessionStorage.removeItem(DRAFT_KEY); } catch { /* nothing was kept */ }
};

/** The same checks the server makes (server/modules/hr/billingForm.js), as friendly messages. */
function checkAnswer(field, raw) {
  const value = String(raw ?? "").trim();
  if (!value) return field.required ? "Please fill this in." : "";
  switch (field.type) {
    case "email": return EMAIL.test(value) ? "" : "Enter a valid email address, like name@company.com.";
    case "phone": {
      const digits = value.replace(/\D/g, "").length;
      return /^\+?[\d\s()-]+$/.test(value) && digits >= 8 && digits <= 15 ? "" : "Enter a valid phone number, like +91 98765 43210.";
    }
    case "gstin_pan": {
      const code = normalizeTaxId(value);
      return GSTIN.test(code) || PAN.test(code) ? "" : "Enter a 15-character GSTIN (like 24ABCDE1234F1Z5) or a 10-character PAN (like ABCDE1234F).";
    }
    case "number": return /^-?\d+(\.\d+)?$/.test(value) ? "" : "Enter a number.";
    case "date": return /^\d{4}-\d{2}-\d{2}$/.test(value) ? "" : "Choose a date.";
    case "select": return field.options.includes(value) ? "" : "Choose one of the options.";
    default: return "";
  }
}

/** A second look at an answer that is valid but may hold a typo. Never blocks sending. */
function adviceFor(field, value) {
  const text = String(value || "").trim();
  if (!text) return null;
  if (field.type === "gstin_pan") {
    const info = describeTaxId(text);
    if (!info) return null;
    const parts = [info.kind, info.kind === "GSTIN" ? info.state : null, info.holder].filter(Boolean);
    return {
      chip: parts.join(" · "),
      warning: info.checks ? "" : "The last character doesn’t match this GSTIN’s check digit. Please compare it with your GST certificate.",
    };
  }
  if (field.type === "address" && text.length > 12 && !PIN.test(text)) return { warning: "Remember to add the 6-digit PIN code." };
  if (field.type === "email") {
    const [name, domain = ""] = text.split("@");
    const fix = EMAIL_TYPOS[domain.toLowerCase()];
    if (fix) return { suggestion: `${name}@${fix}` };
  }
  return null;
}

function StepHeading({ step, title, lead, focus }) {
  const ref = useRef(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return <header className="ba-step__head">
    <p className="ba-step__count">Step {step} of 3</p>
    <h2 ref={ref} tabIndex={-1}>{title}</h2>
    {lead && <p className="ba-step__lead">{lead}</p>}
  </header>;
}

function Stepper({ step, onGo }) {
  return <nav className="ba-stepper" aria-label="Form progress">
    <ol>
      {STEPS.map((label, index) => {
        const state = index < step ? "done" : index === step ? "current" : "next";
        const content = <>
          <span className="ba-stepper__dot" aria-hidden="true">
            {state === "done" ? <Check size={14} strokeWidth={2.4} /> : index + 1}
          </span>
          <span className="ba-stepper__label">{label}</span>
          {state === "done" && <span className="gv-sr-only"> (done, go back to it)</span>}
        </>;
        return <li key={label} data-state={state} aria-current={state === "current" ? "step" : undefined}>
          {state === "done" ? <button type="button" onClick={() => onGo(index)}>{content}</button> : <span>{content}</span>}
        </li>;
      })}
    </ol>
  </nav>;
}

function Notice({ children, tone = "info" }) {
  const Icon = tone === "error" ? AlertCircle : Info;
  return <div className="ba-notice" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
    <Icon size={18} aria-hidden="true" />
    <p>{children}</p>
  </div>;
}

function AnswerField({ field, value, error, touched, limit, onChange, onBlur }) {
  const id = `ba-${field.id}`;
  const showError = Boolean(touched && error);
  const valid = Boolean(touched && !error && String(value || "").trim());
  const advice = !error ? adviceFor(field, value) : null;
  const describedBy = [field.help && `${id}-help`, advice && `${id}-advice`, showError && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name: field.id,
    value,
    onChange: (event) => onChange(field.id, event.target.value),
    onBlur: () => onBlur(field.id),
    required: field.required,
    "aria-invalid": showError || undefined,
    "aria-describedby": describedBy,
  };

  let control;
  if (field.type === "textarea" || field.type === "address") {
    control = <textarea {...common} rows={field.type === "address" ? 3 : 4} maxLength={limit}
      autoComplete={AUTOCOMPLETE_BY_TYPE[field.type] || "off"} className="ba-input ba-input--area" />;
  } else if (field.type === "select") {
    control = <div className="ba-select">
      <select {...common} className="ba-input">
        <option value="">Choose one</option>
        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <ChevronDown size={18} aria-hidden="true" />
    </div>;
  } else if (field.type === "date") {
    control = <input {...common} type="date" className="ba-input" />;
  } else {
    const kind = { email: ["email", "email"], phone: ["tel", "tel"], number: ["text", "decimal"] }[field.type] || ["text", undefined];
    control = <input {...common} type={kind[0]} inputMode={kind[1]} maxLength={limit}
      autoComplete={AUTOCOMPLETE[field.id] || AUTOCOMPLETE_BY_TYPE[field.type] || "off"}
      autoCapitalize={field.type === "gstin_pan" ? "characters" : field.type === "email" ? "none" : undefined}
      spellCheck={["email", "gstin_pan", "phone"].includes(field.type) ? false : undefined}
      className={`ba-input${field.type === "gstin_pan" ? " ba-input--code" : ""}`} />;
  }

  return <div className={`ba-field${field.type === "address" || field.type === "textarea" ? " ba-field--wide" : ""}`} data-state={showError ? "error" : valid ? "valid" : undefined}>
    <label htmlFor={id} className="ba-label">
      {field.label}
      {field.required ? <span className="ba-required" aria-hidden="true"> *</span> : <span className="ba-optional">Optional</span>}
    </label>
    <div className="ba-control">
      {control}
      {valid && field.type !== "select" && <Check className="ba-control__ok" size={18} strokeWidth={2.2} aria-hidden="true" />}
    </div>
    {showError && <p id={`${id}-error`} className="ba-error"><AlertCircle size={14} aria-hidden="true" />{error}</p>}
    {advice && <div id={`${id}-advice`} className="ba-advice" aria-live="polite">
      {advice.chip && <p className="ba-chip"><Check size={14} strokeWidth={2.4} aria-hidden="true" />{advice.chip}</p>}
      {advice.warning && <p className="ba-advice__warning">{advice.warning}</p>}
      {advice.suggestion && <p className="ba-advice__warning">Did you mean{" "}
        <button type="button" className="ba-link" onClick={() => onChange(field.id, advice.suggestion)}>{advice.suggestion}</button>?</p>}
    </div>}
    {field.help && <p id={`${id}-help`} className="ba-help">{field.help}</p>}
  </div>;
}

function DetailsStep({ form, answers, errors, touched, limits, notice, focus, onChange, onBlur, onNext }) {
  const filled = form.fields.filter((field) => String(answers[field.id] || "").trim() && !errors[field.id]).length;
  return <div className="ba-step">
    <StepHeading step={1} title="Your details" focus={focus}
      lead="For your invoices and our records. Required details are marked with *." />
    {notice && <Notice>{notice}</Notice>}
    <form noValidate onSubmit={(event) => { event.preventDefault(); onNext(); }} aria-label="Your details">
      <div className="ba-fields">
        {form.fields.map((field) => <AnswerField key={field.id} field={field} value={answers[field.id] ?? ""} error={errors[field.id]}
          touched={touched[field.id]} limit={limits[field.type]} onChange={onChange} onBlur={onBlur} />)}
      </div>
      <div className="ba-actions">
        <p className="ba-actions__meta" aria-live="polite">{filled} of {form.fields.length} filled</p>
        <ButtonWithIcon type="submit" className="ba-next">Continue to the terms</ButtonWithIcon>
      </div>
    </form>
  </div>;
}

/** Marks each term as read once the reader has scrolled past its end. */
function useReadTracking(count, setRead) {
  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      const line = window.innerHeight * 0.9;
      const passed = [];
      document.querySelectorAll(".ba-term").forEach((term, index) => {
        if (term.getBoundingClientRect().bottom <= line) passed.push(index);
      });
      if (passed.length) setRead((current) => (passed.every((index) => current.has(index)) ? current : new Set([...current, ...passed])));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check); };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [count, setRead]);
}

function TermsStep({ form, read, setRead, minutes, focus, onBack, onNext }) {
  useReadTracking(form.terms.length, setRead);
  const total = form.terms.length;
  const reading = Math.max(1, minutes - 1);
  const progress = total ? read.size / total : 0;
  const jump = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "instant" : "smooth" });
  };
  // The index scrolls on its own when it is taller than the screen: keep the latest read term in view.
  const indexList = useRef(null);
  const lastRead = read.size ? Math.max(...read) : -1;
  useEffect(() => {
    const list = indexList.current;
    if (!list || lastRead < 0 || list.scrollHeight <= list.clientHeight) return;
    const link = list.children[Math.min(lastRead + 1, list.children.length - 1)];
    const below = link.offsetTop + link.offsetHeight - (list.scrollTop + list.clientHeight - 32);
    const above = list.scrollTop - link.offsetTop;
    if (below > 0 || above > 0) list.scrollTo({ top: list.scrollTop + (below > 0 ? below : -above), behavior: prefersReducedMotion() ? "instant" : "smooth" });
  }, [lastRead]);
  const meter = <div className="ba-meter">
    <p><strong>{read.size}</strong> of {total} read</p>
    <div className="ba-meter__track" role="progressbar" aria-label="Terms read" aria-valuemin={0} aria-valuemax={total} aria-valuenow={read.size}>
      <span style={{ transform: `scaleX(${progress})` }} />
    </div>
  </div>;

  return <div className="ba-step">
    <StepHeading step={2} title="Our terms" focus={focus}
      lead={`${total} short terms, about ${reading} ${reading === 1 ? "minute" : "minutes"} to read. Key points are in bold.`} />
    <div className="ba-meter-bar" aria-hidden="true">{meter}</div>
    <div className="ba-terms">
      <nav className="ba-terms__index" aria-label="Terms">
        {meter}
        <ol ref={indexList}>
          {form.terms.map((term, index) => <li key={index}>
            <a href={`#term-${index + 1}`} onClick={jump} data-read={read.has(index) || undefined}>
              <span className="ba-terms__mark" aria-hidden="true">{read.has(index) ? <Check size={12} strokeWidth={2.6} /> : two(index + 1)}</span>
              <span>{term.title}</span>
            </a>
          </li>)}
        </ol>
      </nav>
      <ol className="ba-terms__list">
        {form.terms.map((term, index) => <li key={index} id={`term-${index + 1}`} className="ba-term">
          <p className="ba-term__number" aria-hidden="true">{two(index + 1)}</p>
          <div>
            <h3><span className="gv-sr-only">{index + 1}. </span>{term.title}</h3>
            <RichParagraphs text={term.body} className="ba-term__text" />
          </div>
        </li>)}
      </ol>
    </div>
    <div className="ba-actions">
      <button type="button" className="ba-back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />Back</button>
      <ButtonWithIcon type="button" className="ba-next" onClick={onNext}>Continue to acceptance</ButtonWithIcon>
    </div>
  </div>;
}

function AcceptStep({ form, answers, accepted, acceptError, sendError, sending, focus, onAccept, onEdit, onBack, onSend }) {
  const consentRef = useRef(null);
  const send = (event) => {
    event.preventDefault();
    const trap = event.currentTarget.elements.namedItem("website");
    onSend(trap?.value || "", () => consentRef.current?.focus());
  };
  const shown = form.fields.filter((field) => String(answers[field.id] || "").trim());
  return <div className="ba-step">
    <StepHeading step={3} title="Accept & send" focus={focus} lead="Check your details, read the declaration, then accept." />
    <form noValidate onSubmit={send} className="ba-accept" aria-label="Accept and send">
      {/* Left empty by people; spam bots fill every field they find. */}
      <div aria-hidden="true" className="ba-trap">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      <section className="ba-panel" aria-labelledby="ba-review-title">
        <div className="ba-panel__head">
          <h3 id="ba-review-title">Your details</h3>
          <button type="button" className="ba-link ba-link--icon" onClick={onEdit}><Pencil size={14} aria-hidden="true" />Edit<span className="gv-sr-only"> your details</span></button>
        </div>
        <dl className="ba-review">
          {shown.map((field) => <div key={field.id}>
            <dt>{field.label}</dt>
            <dd>{field.type === "gstin_pan" ? normalizeTaxId(answers[field.id]) : answers[field.id]}</dd>
          </div>)}
        </dl>
      </section>

      <section className="ba-panel ba-panel--declaration" aria-labelledby="ba-declaration-title">
        <h3 id="ba-declaration-title">Declaration</h3>
        <RichParagraphs text={form.declaration} className="ba-declaration__text" />
      </section>

      <label className="ba-consent" data-checked={accepted || undefined} data-error={acceptError ? true : undefined}>
        <input ref={consentRef} type="checkbox" checked={accepted} onChange={(event) => onAccept(event.target.checked)} required
          aria-invalid={acceptError ? true : undefined} aria-describedby={acceptError ? "ba-consent-error" : undefined} />
        <span className="ba-consent__box" aria-hidden="true"><Check size={16} strokeWidth={2.6} /></span>
        <span className="ba-consent__text">{form.consent}</span>
      </label>
      {acceptError && <p id="ba-consent-error" className="ba-error ba-error--consent"><AlertCircle size={14} aria-hidden="true" />{acceptError}</p>}
      {sendError && <Notice tone="error">{sendError}</Notice>}

      <div className="ba-actions">
        <button type="button" className="ba-back" onClick={onBack} disabled={sending}><ArrowLeft size={16} aria-hidden="true" />Back</button>
        <ButtonWithIcon type="submit" className="ba-next" disabled={sending} aria-busy={sending || undefined}>{sending ? "Sending…" : "Accept & send"}</ButtonWithIcon>
      </div>
      <p className="ba-privacy">
        We keep these details for billing, with a record of your acceptance: the date, the time and the IP address it came from.
        Read our <Link to="/privacy-policy">Privacy Policy</Link>.
      </p>
    </form>
  </div>;
}

function Done({ receipt, focus }) {
  const ref = useRef(null);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return <div className="ba-done">
    <svg className="ba-done__mark" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" pathLength="1" />
      <path d="M20 33.5 28.5 42 45 24" pathLength="1" />
    </svg>
    <h2 ref={ref} tabIndex={-1}>You’re all set.</h2>
    {receipt.thankYou && <p className="ba-done__text">{receipt.thankYou}</p>}
    <dl className="ba-receipt">
      <div><dt>Reference</dt><dd className="ba-receipt__reference">{receipt.reference}</dd></div>
      <div><dt>Accepted on</dt><dd>{formatWhen(receipt.acceptedAt)}</dd></div>
    </dl>
    <p className="ba-done__note">Keep the reference for your records. Our team will be in touch about the next steps.</p>
    <div className="ba-done__actions">
      <button type="button" className="ba-print-button" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />Save or print a copy</button>
      <Link to="/" className="ba-link">Back to Glow Ventures</Link>
    </div>
  </div>;
}

/** The copy a client prints or saves as PDF: hidden on screen. */
function PrintRecord({ form, answers, receipt }) {
  return <div className="ba-print" aria-hidden="true">
    <p className="ba-print__brand">Glow Ventures</p>
    <p className="ba-print__title">{form.title}</p>
    <p className="ba-print__meta">Reference {receipt.reference} · Accepted on {formatWhen(receipt.acceptedAt)}</p>
    <p className="ba-print__heading">Details</p>
    <dl className="ba-print__details">
      {form.fields.map((field) => <div key={field.id}><dt>{field.label}</dt><dd>{(field.type === "gstin_pan" ? normalizeTaxId(answers[field.id]) : answers[field.id]) || "–"}</dd></div>)}
    </dl>
    <p className="ba-print__heading">Terms & conditions</p>
    <ol className="ba-print__terms">
      {form.terms.map((term, index) => <li key={index}><p className="ba-print__term">{index + 1}. {term.title}</p><RichParagraphs text={term.body} /></li>)}
    </ol>
    <p className="ba-print__heading">Declaration & acceptance</p>
    <RichParagraphs text={form.declaration} />
    <p className="ba-print__consent">☑ {form.consent}</p>
  </div>;
}

function Agreement({ form, revision, limits, receipt, onFormChanged, onDone }) {
  const reduce = useReducedMotion();
  const online = useOnlineStatus();
  const [step, setStep] = useState(receipt ? 3 : 0);
  // This part only renders in the browser (after the form loads), so it can read
  // what was typed before a reload straight away.
  const [answers, setAnswers] = useState(() => {
    const kept = readDraft()?.answers;
    return Object.fromEntries(form.fields.map((field) => [field.id, typeof kept?.[field.id] === "string" ? kept[field.id] : ""]));
  });
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [read, setRead] = useState(() => new Set());
  const [accepted, setAccepted] = useState(false);
  const [acceptError, setAcceptError] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [moved, setMoved] = useState(false);
  // A field the client must fix, focused once the details step is open again.
  const [fixField, setFixField] = useState(null);
  const topRef = useRef(null);

  useEffect(() => {
    if (step < 3) saveDraft(answers);
  }, [answers, step]);

  const errors = Object.fromEntries(form.fields.map((field) => [field.id, serverErrors[field.id] || checkAnswer(field, answers[field.id])]));
  const firstInvalid = form.fields.find((field) => errors[field.id]);

  const go = useCallback((next) => {
    setStep(next);
    setMoved(true);
    const top = topRef.current;
    if (top) {
      const y = top.getBoundingClientRect().top + window.scrollY - 96;
      if (window.scrollY > y) window.scrollTo({ top: y, behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }
  }, []);

  // After the details step opens on a field to fix, put the cursor in it.
  useEffect(() => {
    if (step !== 0 || !fixField) return undefined;
    const timer = window.setTimeout(() => {
      const element = document.getElementById(`ba-${fixField}`);
      setFixField(null);
      if (!element) return;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "instant" : "smooth" });
    }, reduce ? 0 : 360);
    return () => window.clearTimeout(timer);
  }, [step, reduce, fixField]);

  const change = (id, value) => {
    setAnswers((current) => ({ ...current, [id]: value }));
    if (serverErrors[id]) {
      setServerErrors((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
  };
  const blur = (id) => setTouched((current) => (current[id] ? current : { ...current, [id]: true }));

  const toTerms = () => {
    setTouched(Object.fromEntries(form.fields.map((field) => [field.id, true])));
    if (firstInvalid) {
      const element = document.getElementById(`ba-${firstInvalid.id}`);
      element?.focus({ preventScroll: true });
      element?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "instant" : "smooth" });
      return;
    }
    setNotice("");
    go(1);
  };

  const send = async (website, focusConsent) => {
    if (sending) return;
    if (firstInvalid) {
      setFixField(firstInvalid.id);
      setTouched(Object.fromEntries(form.fields.map((field) => [field.id, true])));
      go(0);
      return;
    }
    if (!accepted) {
      setAcceptError("Tick the box to accept the terms and the declaration.");
      focusConsent();
      return;
    }
    if (!online) {
      setSendError("You’re offline. Reconnect to the internet, then send the form.");
      return;
    }
    setSending(true);
    setSendError("");
    try {
      const result = await billingAgreementService.submit({ answers, accepted: true, formRevision: revision, website });
      dropDraft();
      onDone(result);
      go(3);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data || {};
      if (status === 409 && data.form) {
        setAnswers((current) => Object.fromEntries(data.form.fields.map((field) => [field.id, current[field.id] ?? ""])));
        setRead(new Set());
        setAccepted(false);
        setNotice(data.message);
        onFormChanged(data.form, data.revision);
        go(0);
      } else if (status === 400 && data.field === "accepted") {
        setAcceptError(data.message);
        focusConsent();
      } else if (status === 400 && data.field) {
        setServerErrors({ [data.field]: data.message });
        setTouched((current) => ({ ...current, [data.field]: true }));
        setFixField(data.field);
        go(0);
      } else {
        setSendError(data.message || "We couldn’t send the form. Check your connection and try again.");
      }
    } finally {
      setSending(false);
    }
  };

  const transition = { duration: reduce ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] };
  return <div className="ba-shell" ref={topRef}>
    {step < 3 && <Stepper step={step} onGo={go} />}
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: reduce ? 0 : 0.16 } }} transition={transition}>
        {step === 0 && <DetailsStep form={form} answers={answers} errors={errors} touched={touched} limits={limits} notice={notice}
          focus={moved && !fixField} onChange={change} onBlur={blur} onNext={toTerms} />}
        {step === 1 && <TermsStep form={form} read={read} setRead={setRead} minutes={minutesFor(form)} focus={moved} onBack={() => go(0)} onNext={() => go(2)} />}
        {step === 2 && <AcceptStep form={form} answers={answers} accepted={accepted} acceptError={acceptError} sendError={sendError} sending={sending} focus={moved}
          onAccept={(value) => { setAccepted(value); if (value) setAcceptError(""); }} onEdit={() => go(0)} onBack={() => go(1)} onSend={send} />}
        {step === 3 && receipt && <Done receipt={receipt} focus={moved} />}
      </motion.div>
    </AnimatePresence>
    {step === 3 && receipt && <PrintRecord form={form} answers={answers} receipt={receipt} />}
  </div>;
}

function Loading() {
  return <div className="ba-shell" role="status" aria-label="Loading the form">
    <div className="ba-stepper ba-stepper--loading" aria-hidden="true">{[0, 1, 2].map((index) => <span key={index} className="ba-skeleton" />)}</div>
    <div className="ba-fields" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((index) => <div key={index} className="ba-field">
        <span className="ba-skeleton" style={{ width: `${40 + ((index * 13) % 30)}%` }} />
        <span className="ba-skeleton ba-skeleton--input" />
      </div>)}
    </div>
  </div>;
}

export default function BillingAgreement() {
  const [state, setState] = useState({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let current = true;
    billingAgreementService.getForm()
      .then((data) => { if (current) setState({ status: "ready", form: data.form, revision: data.revision, limits: data.limits || {} }); })
      .catch((error) => { if (current) setState({ status: "error", unavailable: error.response?.status === 503 }); });
    return () => { current = false; };
  }, [attempt]);

  const retry = () => { setState({ status: "loading" }); setAttempt((value) => value + 1); };
  const { form } = state;
  const detail = form && !receipt
    ? `${form.fields.length} details · ${form.terms.length} terms · about ${minutesFor(form)} minutes`
    : undefined;

  return <>
    <BrandIntroHero id="billing-page-title" className="billing-hero" eyebrow="Glow Ventures / Clients"
      title={form?.title || FALLBACK_TITLE} highlight={receipt ? "All done." : "In three short steps."}
      description={receipt ? undefined : form?.intro || undefined} detail={detail}>
      {state.status === "loading" && <div className="ba-hero-skeleton" aria-hidden="true"><span className="ba-skeleton" /><span className="ba-skeleton" style={{ width: "62%" }} /></div>}
    </BrandIntroHero>

    <section className="ba-body" aria-label="Billing and service agreement form" aria-busy={state.status === "loading" || undefined}>
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <div className="ba-load-error" role="alert">
        <p className="ba-load-error__title">{state.unavailable ? "This form isn’t available right now." : "We couldn’t load the form."}</p>
        <p>{state.unavailable ? "Please try again later, or contact us." : "Check your connection and try again."}</p>
        <button type="button" className="ba-print-button" onClick={retry}><RotateCw size={16} aria-hidden="true" />Try again</button>
      </div>}
      {state.status === "ready" && <Agreement form={form} revision={state.revision} limits={state.limits} receipt={receipt}
        onFormChanged={(nextForm, nextRevision) => setState((current) => ({ ...current, form: nextForm, revision: nextRevision }))}
        onDone={setReceipt} />}
    </section>
  </>;
}
