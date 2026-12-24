import { Link, useSearchParams } from "react-router-dom";
import CustomSelect from "../../CustomSelect";
import { useRef, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import Reveal from "../Reveal";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import { whatsappUrl } from "../contactLinks";
import contactSubmissionService from "../../../services/contactSubmissionService";
import { useOnlineStatus } from "../../../hooks/useOnlineStatus";
import useHydrated from "../useHydrated";

const initialForm = {
  name: "",
  email: "",
  phone: "",
  company: "",
  service: "",
  message: "",
};

const serviceOptions = [
  "Digital Marketing & PR",
  "SEO & Search Visibility",
  "Content & Creative",
  "Web Development & Technology",
  "Other / Not sure yet",
];

// A ?service= link (from a service page or the catalogue) preselects the closest option.
function initialFromQuery(requested) {
  if (!requested) return initialForm;
  if (serviceOptions.includes(requested)) return { ...initialForm, service: requested };
  return { ...initialForm, service: "Other / Not sure yet", message: `I am interested in: ${requested.slice(0, 120)}

` };
}

export default function ContactForm() {
  const [searchParams] = useSearchParams();
  const requestedService = searchParams.get("service");
  // The prerendered page has no query string. While hydrating, start from the same empty form the
  // server rendered, then apply ?service= once hydration is done; a normal client render applies it at once.
  const hydrated = useHydrated();
  const [formData, setFormData] = useState(() => hydrated ? initialFromQuery(requestedService) : initialForm);
  const [queryApplied, setQueryApplied] = useState(hydrated);
  if (hydrated && !queryApplied) {
    setQueryApplied(true);
    if (requestedService) setFormData(initialFromQuery(requestedService));
  }
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [status, setStatus] = useState("idle");
  const [submissionError, setSubmissionError] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const isOnline = useOnlineStatus();
  const submitLockRef = useRef(false);

  /* ==========================================================
      VALIDATION
  ========================================================== */

  const validateField = (name, value) => {
    const trimmedValue = value.trim();

    switch (name) {
      case "name":
        if (!trimmedValue) {
          return "Please enter your name.";
        }

        if (trimmedValue.length < 2) {
          return "Please enter at least 2 characters.";
        }

        return "";

      case "email":
        if (!trimmedValue) {
          return "Please enter your email address.";
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedValue)) {
          return "Please enter a valid email address.";
        }

        return "";

      case "phone":
        if (!trimmedValue) {
          return "Please enter your phone number.";
        }

        if (!/^[+()\d\s-]{7,20}$/.test(trimmedValue)) {
          return "Please enter a valid phone number.";
        }

        return "";

      case "service":
        if (!trimmedValue) {
          return "Please select a service.";
        }

        return "";

      // Company and project details are optional.
      default:
        return "";
    }
  };

  const validateForm = () => {
    const nextErrors = {};

    Object.entries(formData).forEach(([name, value]) => {
      const error = validateField(name, value);

      if (error) {
        nextErrors[name] = error;
      }
    });

    setErrors(nextErrors);

    setTouched({
      name: true,
      email: true,
      phone: true,
      company: true,
      service: true,
      message: true,
    });

    return Object.keys(nextErrors).length === 0;
  };

  /* ==========================================================
      FIELD HANDLERS
  ========================================================== */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));

    if (touched[name]) {
      setErrors((current) => ({
        ...current,
        [name]: validateField(name, value),
      }));
    }

    if (status !== "idle") {
      setStatus("idle");
    }
    setSubmissionError("");
  };

  const handleBlur = (event) => {
    const { name, value } = event.target;

    setTouched((current) => ({
      ...current,
      [name]: true,
    }));

    setErrors((current) => ({
      ...current,
      [name]: validateField(name, value),
    }));
  };

  /* ==========================================================
      CUSTOM SERVICE DROPDOWN
  ========================================================== */

  const handleServiceSelect = (option) => {
    setFormData((current) => ({
      ...current,
      service: option,
    }));

    setTouched((current) => ({
      ...current,
      service: true,
    }));

    setErrors((current) => ({
      ...current,
      service: "",
    }));

    if (status !== "idle") {
      setStatus("idle");
    }
    setSubmissionError("");
  };

  /* ==========================================================
      SUBMIT
  ========================================================== */

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitLockRef.current) {
      return;
    }

    if (!isOnline) {
      setSubmissionError(
        "You’re offline. Please reconnect to the internet before sending your enquiry.",
      );
      setStatus("idle");
      return;
    }

    setSubmitAttempted(true);
    if (!validateForm()) {
      setStatus("idle");
      const firstInvalid = Object.entries(formData).find(([name, value]) => validateField(name, value));
      if (firstInvalid) event.currentTarget.querySelector(`[id="${firstInvalid[0]}"]`)?.focus();
      return;
    }

    submitLockRef.current = true;
    setStatus("submitting");
    setSubmissionError("");

    try {
      const trap = event.currentTarget.elements.namedItem("website");
      await contactSubmissionService.createContactSubmission({ ...formData, website: trap?.value || "" });
      setStatus("success");
    } catch (error) {
      console.error("Submit contact enquiry error:", error);
      setSubmissionError(
        error.response?.data?.message ||
          "We couldn’t submit your enquiry. Please try again.",
      );
      setStatus("idle");
    } finally {
      submitLockRef.current = false;
    }
  };

  /* ==========================================================
      RESET FORM
  ========================================================== */

  const resetForm = () => {
    setStatus("idle");
    setSubmissionError("");
    setFormData(initialForm);
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
  };

  /* ==========================================================
      FIELD STYLES
  ========================================================== */

  const getFieldClasses = (name) => {
    const hasError = Boolean(
      touched[name] && errors[name],
    );

    const hasValue = Boolean(formData[name]);

    return `
      mt-2
      h-12
      w-full
      rounded-2xl
      border
      bg-white
      px-4
      text-sm
      text-zinc-900
      outline-none
      transition-all
      duration-300
      placeholder:text-zinc-400
      ${
        hasError
          ? `
            border-red-300
            bg-red-50/30
            hover:border-red-400
            focus:border-red-400
            focus:ring-4
            focus:ring-red-500/10
          `
          : `
            border-zinc-200
            hover:border-zinc-300
            focus:border-zinc-900
            focus:ring-4
            focus:ring-zinc-900/[0.07]
          `
      }
      ${
        hasValue && !hasError
          ? "border-zinc-300"
          : ""
      }
    `;
  };

  const getTextareaClasses = (name) => {
    const hasError = Boolean(
      touched[name] && errors[name],
    );

    const hasValue = Boolean(formData[name]);

    return `
      mt-2
      min-h-[140px]
      w-full
      resize-y
      rounded-2xl
      border
      bg-white
      px-4
      py-3.5
      text-sm
      leading-6
      text-zinc-900
      outline-none
      transition-all
      duration-300
      placeholder:text-zinc-400
      ${
        hasError
          ? `
            border-red-300
            bg-red-50/30
            hover:border-red-400
            focus:border-red-400
            focus:ring-4
            focus:ring-red-500/10
          `
          : `
            border-zinc-200
            hover:border-zinc-300
            focus:border-zinc-900
            focus:ring-4
            focus:ring-zinc-900/[0.07]
          `
      }
      ${
        hasValue && !hasError
          ? "border-zinc-300"
          : ""
      }
    `;
  };

  /* ==========================================================
      ERROR MESSAGE
  ========================================================== */

  const renderError = (name) => {
    if (!touched[name] || !errors[name]) {
      return null;
    }

    return (
      <div
        className="
          mt-2
          flex
          items-start
          gap-1.5
          text-xs
          font-medium
          leading-5
          text-red-600
        "
      >
        <AlertCircle
          size={13}
          strokeWidth={2}
          className="mt-0.5 shrink-0"
          aria-hidden="true"
        />

        <span>{errors[name]}</span>
      </div>
    );
  };

  const hasValidationErrors =
    Object.entries(errors).some(([field, error]) => touched[field] && Boolean(error));

  /* ==========================================================
      RENDER
  ========================================================== */

  return (
    <Reveal delay={0.1}>
      <div
        className="
          relative
          overflow-hidden
          rounded-none
          border-0
          bg-transparent
          p-0
          shadow-none
        "
      >
        <div className="relative">
          {/* ==================================================
              HEADER
          =================================================== */}
          <div className="gvc-form__head">
            <p className="gv-eyebrow">Send an enquiry</p>
            <h2 className="gvc-heading">Tell us about your project.</h2>
            <p className="gvc-form__lead">Two or three lines are enough. The more you share, the more useful our first reply.</p>
          </div>

          {/* ==================================================
              SUCCESS STATE
          =================================================== */}
          {status === "success" ? (
            <div
              className="
                mt-8
                rounded-[22px]
                border
                border-emerald-200
                bg-emerald-50
                p-6
                sm:p-7
              "
              role="status"
            >
              <div
                className="
                  flex
                  h-11
                  w-11
                  items-center
                  justify-center
                  rounded-2xl
                  border
                  border-emerald-200
                  bg-white
                  text-emerald-600
                "
              >
                <CheckCircle2
                  size={20}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </div>

              <h3
                className="
                  mt-5
                  text-lg
                  font-bold
                  tracking-[-0.025em]
                  text-zinc-900
                "
              >
                Your enquiry has been sent.
              </h3>

              <p
                className="
                  mt-2
                  text-sm
                  leading-6
                  text-zinc-600
                "
              >
                Thank you for reaching out. We’ll reply within one working day.
              </p>

              <p className="gvc-success__alt">
                Need us sooner? Call <a href="tel:+919499555444">+91 94995 55444</a> or{" "}
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">message us on WhatsApp<span className="gv-sr-only"> (opens in a new tab)</span></a>.
              </p>

              <button
                type="button"
                onClick={resetForm}
                className="
                  button-action button-action--ghost
                  mt-5
                  text-sm
                  font-semibold
                  text-zinc-900
                  underline
                  underline-offset-4
                  transition-colors
                  hover:text-zinc-500
                "
              >
                Send another enquiry
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="gvc-enquiry-form mt-7"
            >
              {/* Left empty by people; spam bots fill every field they find. */}
              <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
              </div>
              {/* =================================================
                  BASIC DETAILS
              ================================================== */}
              <div className="grid gap-5 sm:grid-cols-2">
                {/* Name */}
                <div>
                  <label
                    htmlFor="name"
                    className="
                      text-xs
                      font-bold
                      tracking-[-0.01em]
                      text-zinc-700
                    "
                  >
                    Name{" "}
                    <span className="text-red-500" aria-hidden="true">*</span>
                  </label>

                  <input
                    id="name"
                    name="name"
                    aria-required="true"
                    type="text"
                    value={formData.name}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="name"
                    placeholder="Your name"
                    aria-invalid={
                      touched.name &&
                      Boolean(errors.name)
                    }
                    aria-describedby={
                      touched.name && errors.name
                        ? "name-error"
                        : undefined
                    }
                    className={getFieldClasses("name")}
                  />

                  {errors.name && touched.name && (
                    <div id="name-error">
                      {renderError("name")}
                    </div>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="
                      text-xs
                      font-bold
                      tracking-[-0.01em]
                      text-zinc-700
                    "
                  >
                    Email{" "}
                    <span className="text-red-500" aria-hidden="true">*</span>
                  </label>

                  <input
                    id="email"
                    name="email"
                    aria-required="true"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-invalid={
                      touched.email &&
                      Boolean(errors.email)
                    }
                    aria-describedby={
                      touched.email && errors.email
                        ? "email-error"
                        : undefined
                    }
                    className={getFieldClasses("email")}
                  />

                  {errors.email && touched.email && (
                    <div id="email-error">
                      {renderError("email")}
                    </div>
                  )}
                </div>

                {/* Phone */}
                <div>
                  <label
                    htmlFor="phone"
                    className="
                      text-xs
                      font-bold
                      tracking-[-0.01em]
                      text-zinc-700
                    "
                  >
                    Phone{" "}
                    <span className="text-red-500" aria-hidden="true">*</span>
                  </label>

                  <input
                    id="phone"
                    name="phone"
                    aria-required="true"
                    type="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="tel"
                    placeholder="+91 00000 00000"
                    aria-invalid={
                      touched.phone &&
                      Boolean(errors.phone)
                    }
                    aria-describedby={
                      touched.phone && errors.phone
                        ? "phone-error"
                        : undefined
                    }
                    className={getFieldClasses("phone")}
                  />

                  {errors.phone && touched.phone && (
                    <div id="phone-error">
                      {renderError("phone")}
                    </div>
                  )}
                </div>

                {/* Company */}
                <div>
                  <label
                    htmlFor="company"
                    className="
                      text-xs
                      font-bold
                      tracking-[-0.01em]
                      text-zinc-700
                    "
                  >
                    Company{" "}
                    <span className="font-normal text-zinc-500">Optional</span>
                  </label>

                  <input
                    id="company"
                    name="company"
                    type="text"
                    value={formData.company}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="organization"
                    placeholder="Company name"
                    className={getFieldClasses("company")}
                  />
                </div>
              </div>

              {/* =================================================
                  CUSTOM SERVICE DROPDOWN
              ================================================== */}
              <div className="mt-5">
                <label
                  htmlFor="service"
                  className="
                    text-xs
                    font-bold
                    tracking-[-0.01em]
                    text-zinc-700
                  "
                >
                  Service{" "}
                  <span className="text-red-500" aria-hidden="true">*</span>
                </label>

                <CustomSelect
                  id="service"
                  required
                  aria-label="Service"
                  value={formData.service}
                  onChange={handleServiceSelect}
                  onBlur={() => handleBlur({ target: { name: "service", value: formData.service } })}
                  options={serviceOptions.map((service) => ({ value: service, label: service }))}
                  placeholder="Select a service"
                  aria-invalid={touched.service && Boolean(errors.service)}
                  aria-describedby={touched.service && errors.service ? "service-error" : undefined}
                  className={`mt-2 [&_.custom-select-trigger]:rounded-2xl [&_.custom-select-trigger]:bg-white ${
                    touched.service && errors.service ? "[&_.custom-select-trigger]:border-red-300" : ""
                  }`}
                />

                {errors.service && touched.service && (
                  <div id="service-error">
                    {renderError("service")}
                  </div>
                )}
              </div>

              {/* =================================================
                  MESSAGE
              ================================================== */}
              <div className="mt-5">
                <label
                  htmlFor="message"
                  className="
                    text-xs
                    font-bold
                    tracking-[-0.01em]
                    text-zinc-700
                  "
                >
                  Project details{" "}
                  <span className="font-normal text-zinc-500">Optional</span>
                </label>

                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Your goals, timeline and anything else we should know…"
                  className={getTextareaClasses("message")}
                />
              </div>

              {/* =================================================
                  VALIDATION SUMMARY
              ================================================== */}
              {submitAttempted && hasValidationErrors && (
                <div
                  className="
                    mt-6
                    flex
                    items-start
                    gap-3
                    rounded-[18px]
                    border
                    border-red-200
                    bg-red-50/70
                    px-4
                    py-3.5
                    text-sm
                    text-red-700
                  "
                  role="alert"
                >
                  <AlertCircle
                    size={17}
                    strokeWidth={1.8}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />

                  <div>
                    <p className="font-semibold">
                      Please review the highlighted fields.
                    </p>

                    <p className="mt-0.5 text-xs leading-5 text-red-600/80">
                      Complete the required information before
                      sending your enquiry.
                    </p>
                  </div>
                </div>
              )}

              {submissionError && (
                <div
                  className="mt-6 flex items-start gap-3 rounded-[18px] border border-red-200 bg-red-50/70 px-4 py-3.5 text-sm text-red-700"
                  role="alert"
                >
                  <AlertCircle
                    size={17}
                    strokeWidth={1.8}
                    className="mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{submissionError}</p>
                </div>
              )}

              {/* =================================================
                  SUBMIT
              ================================================== */}
              <div className="mt-7">
                <ButtonWithIcon type="submit" className="gvc-submit" disabled={status === "submitting"} aria-busy={status === "submitting" || undefined}>
                  {status === "submitting" ? "Sending…" : "Send enquiry"}
                </ButtonWithIcon>
              </div>

              <p className="gvc-form__note mt-4">
                By sending this form, you agree that we use these details only to reply to your enquiry. Read our <Link to="/privacy-policy">Privacy Policy</Link>.
              </p>
            </form>
          )}
        </div>
      </div>
    </Reveal>
  );
}
