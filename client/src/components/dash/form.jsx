import { AlertCircle } from "lucide-react";

/* The message under a field. Its id is "<name>-error", which fieldProps(name) points the field at. */
export function FieldError({ name, errors }) {
  const message = errors?.[name];
  if (!message) return null;
  return (
    <p id={`${name}-error`} className="dash-field-error">
      <AlertCircle size={14} aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

/* One group of a form: a short title, an optional line on what it decides, then its fields. */
export function FormSection({ title, description, children, className = "", ...rest }) {
  return (
    <fieldset className={`dash-form-section ${className}`} {...rest}>
      <legend className="dash-form-section__title">{title}</legend>
      {description && <p className="dash-form-section__note">{description}</p>}
      <div className="dash-form-section__body">{children}</div>
    </fieldset>
  );
}
