import { Link, useSearchParams } from "react-router-dom";
import CustomSelect from "../../CustomSelect";
import { useRef, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
} from "lucide-react";

import Reveal from "../Reveal";
import PublicButton from "../PublicButton";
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

      case "message":
        if (!trimmedValue) {
          return "Please tell us a little about your requirement.";
        }

        if (trimmedValue.length < 10) {
          return "Please provide a little more detail.";
        }

        return "";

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
        role="alert"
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
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500 sm:text-xs">
              <Send
                size={13}
                strokeWidth={1.7}
                aria-hidden="true"
              />

              <span>Or write to us</span>
            </div>

            <h2
              className="
                mt-5
                text-3xl
                font-semibold
                tracking-[-0.055em]
                text-zinc-950
                sm:text-3xl
              "
            >
              A few details is all we need.
            </h2>

            <p
              className="
                mt-2
                max-w-xl
                text-sm
                leading-6
                text-zinc-500
                sm:text-base
                sm:leading-7
              "
            >
              Share a few details about your project and our team
              will get back to you.
            </p>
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
                Thank you for reaching out. Our team will review your
                message and get back to you soon.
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
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="name"
                    name="name"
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
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="email"
                    name="email"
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
                    <span className="text-red-500">*</span>
                  </label>

                  <input
                    id="phone"
                    name="phone"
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
                    Company

                    <span
                      className="
                        ml-1
                        font-normal
                        text-zinc-500
                      "
                    >
                      Optional
                    </span>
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
                  <span className="text-red-500">*</span>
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
                  <span className="text-red-500">*</span>
                </label>

                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Tell us about your project, goals, timeline, or requirements..."
                  aria-invalid={
                    touched.message &&
                    Boolean(errors.message)
                  }
                  aria-describedby={
                    touched.message && errors.message
                      ? "message-error"
                      : undefined
                  }
                  className={getTextareaClasses("message")}
                />

                {errors.message && touched.message && (
                  <div id="message-error">
                    {renderError("message")}
                  </div>
                )}

                <div className="mt-2 flex justify-end">
                  <span className="text-[10px] font-medium text-zinc-500">
                    {formData.message.length} characters
                  </span>
                </div>
              </div>

              {/* =================================================
                  VALIDATION SUMMARY
              ================================================== */}
              {hasValidationErrors && (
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
                <PublicButton
                  type="submit"
                  variant="primary"
                  className="
                    w-full
                    sm:w-auto
                    sm:min-w-[180px]
                  "
                  showArrow={status !== "submitting"}
                  disabled={status === "submitting"}
                >
                  {status === "submitting" ? (
                    <>
                      <Loader2
                        size={16}
                        className="animate-spin"
                        aria-hidden="true"
                      />

                      <span>Sending...</span>
                    </>
                  ) : (
                    "Send Enquiry"
                  )}
                </PublicButton>
              </div>

              <p
                className="
                  mt-4
                  text-[11px]
                  leading-5
                  text-zinc-500
                "
              >
                By submitting this form, you agree to be
                contacted regarding your enquiry. Read our <Link to="/privacy-policy">Privacy Policy</Link>.
              </p>
            </form>
          )}
        </div>
      </div>
    </Reveal>
  );
}
