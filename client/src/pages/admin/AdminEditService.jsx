import { BackLink, PageHeader, SaveBar } from "../../components/dash";
import ServiceClientPreview from "../../components/ServiceClientPreview";
import ServiceTemplatePicker from "../../components/ServiceTemplatePicker";
import useLeaveWarning from "../../hooks/useLeaveWarning";
import { buildServiceEditPayload } from "../../utils/serviceEditPayload";
import FormFeedback from "../../components/FormFeedback";
import CustomSelect from "../../components/CustomSelect";
import { useEffect, useMemo, useState } from "react";

const SECTIONS = [
  { id: "svc-basics", label: "Basics" },
  { id: "svc-pricing", label: "Pricing" },
  { id: "svc-fields", label: "Client questions" },
  { id: "svc-options", label: "Pricing options" },
];
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  Layers3,
  Loader2,
  Plus,
  Settings2,
  Trash2,
  X,
} from "lucide-react";

import serviceService from "../../services/serviceService";
import { toast } from "sonner";
import useEdgeFade from "../../hooks/useEdgeFade";

/* =========================================================
   Constants
========================================================= */

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "textarea", label: "Textarea" },
  { value: "number", label: "Number" },
  { value: "select", label: "Select" },
  { value: "radio", label: "Radio" },
  { value: "checkbox", label: "Checkbox" },
  { value: "date", label: "Date" },
  { value: "url", label: "URL" },
];

const PRICING_TYPES = [
  { value: "fixed", label: "Fixed" },
  { value: "per_unit", label: "Per unit" },
  { value: "starting_from", label: "Starting from" },
  { value: "custom", label: "Custom" },
];

/* =========================================================
   Helpers
========================================================= */

const createUiId = (prefix = "item") => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
};

const createEmptyFieldOption = () => ({
  label: "",
  value: "",
  price: 0,
  _uiId: createUiId("field-option"),
});

const createEmptyField = (order = 0) => ({
  name: "",
  label: "",
  type: "text",
  placeholder: "",
  helpText: "",
  required: false,
  includeValueInPrice: false,
  options: [],
  min: "",
  max: "",
  step: "",
  order,
  _uiId: createUiId("field"),
});

const createEmptyPricingOption = (order = 0) => ({
  name: "",
  description: "",
  price: "",
  unit: "",
  group: "",
  minQuantity: 1,
  maxQuantity: "",
  isActive: true,
  fields: [],
  order,
  _uiId: createUiId("pricing-option"),
});

const emptyService = {
  serviceGroup: "content",
  isPublic: true,
  name: "",
  slug: "",
  category: "",
  description: "",
  pricingType: "fixed",
  basePrice: "",
  unit: "",
  minQuantity: 1,
  maxQuantity: "",
  pricingOptions: [],
  fields: [],
  isActive: true,
  displayOrder: 0,
};

const isOptionFieldType = (type) =>
  ["select", "radio", "checkbox"].includes(type);

const isNumberFieldType = (type) => type === "number";

const toInputValue = (value, fallback = "") => {
  if (value === null || value === undefined) {
    return fallback;
  }

  return value;
};

/* =========================================================
   Hydration
========================================================= */

/* Clients see fields and options sorted by `order`, so the editor lists them the same way. */
const byOrder = (items) =>
  items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (Number(a.item?.order) || 0) - (Number(b.item?.order) || 0) || a.index - b.index)
    .map(({ item }) => item);

const hydrateField = (field = {}, index = 0) => ({
  name: toInputValue(field.name),
  label: toInputValue(field.label),
  type: toInputValue(field.type, "text"),
  placeholder: toInputValue(field.placeholder),
  helpText: toInputValue(field.helpText),
  required: Boolean(field.required),
  includeValueInPrice: Boolean(field.includeValueInPrice),

  options: Array.isArray(field.options)
    ? field.options.map((option) => ({
        label: toInputValue(option.label),
        value: toInputValue(option.value),
        price:
          option.price === null || option.price === undefined
            ? 0
            : option.price,
        _uiId: createUiId("field-option"),
      }))
    : [],

  min: field.min === null || field.min === undefined ? "" : field.min,

  max: field.max === null || field.max === undefined ? "" : field.max,

  step: field.step === null || field.step === undefined ? "" : field.step,

  order:
    field.order === null || field.order === undefined ? index : field.order,

  _uiId: createUiId("field"),
});

const hydratePricingOption = (option = {}, index = 0) => ({
  /*
   * IMPORTANT:
   * Preserve the existing MongoDB _id.
   */
  _id: option._id,

  name: toInputValue(option.name),
  description: toInputValue(option.description),

  price:
    option.price === null || option.price === undefined ? "" : option.price,

  unit: toInputValue(option.unit),
  group: toInputValue(option.group),

  minQuantity:
    option.minQuantity === null || option.minQuantity === undefined
      ? 1
      : option.minQuantity,

  maxQuantity:
    option.maxQuantity === null || option.maxQuantity === undefined
      ? ""
      : option.maxQuantity,

  isActive: option.isActive === undefined ? true : Boolean(option.isActive),

  /*
   * IMPORTANT:
   * Preserve nested pricing-option fields.
   */
  fields: Array.isArray(option.fields)
    ? byOrder(option.fields).map((field, fieldIndex) => hydrateField(field, fieldIndex))
    : [],

  order:
    option.order === null || option.order === undefined ? index : option.order,

  _uiId: createUiId("pricing-option"),
});

const hydrateService = (service) => ({
  name: toInputValue(service.name),
  slug: toInputValue(service.slug),
  category: toInputValue(service.category),
  description: toInputValue(service.description),

  pricingType: toInputValue(service.pricingType, "fixed"),

  basePrice:
    service.basePrice === null || service.basePrice === undefined
      ? ""
      : service.basePrice,

  unit: toInputValue(service.unit),

  minQuantity:
    service.minQuantity === null || service.minQuantity === undefined
      ? 1
      : service.minQuantity,

  maxQuantity:
    service.maxQuantity === null || service.maxQuantity === undefined
      ? ""
      : service.maxQuantity,

  pricingOptions: Array.isArray(service.pricingOptions)
    ? byOrder(service.pricingOptions).map((option, index) =>
        hydratePricingOption(option, index),
      )
    : [],

  fields: Array.isArray(service.fields)
    ? byOrder(service.fields).map((field, index) => hydrateField(field, index))
    : [],

  serviceGroup: service.serviceGroup ?? "content",
  isPublic: service.isPublic ?? (service.isActive !== false),
  isActive: service.isActive === undefined ? true : Boolean(service.isActive),

  displayOrder:
    service.displayOrder === null || service.displayOrder === undefined
      ? 0
      : service.displayOrder,
});

/* =========================================================
   Custom Select
========================================================= */


/* =========================================================
   Validation
========================================================= */

const validateField = (field, location = "Field") => {
  if (!String(field.name || "").trim()) {
    return `${location} name is required.`;
  }

  if (!String(field.label || "").trim()) {
    return `${location} label is required.`;
  }

  if (isNumberFieldType(field.type)) {
    if (
      field.min !== "" &&
      field.min !== null &&
      field.min !== undefined &&
      !Number.isFinite(Number(field.min))
    ) {
      return `${location} minimum must be a valid number.`;
    }

    if (
      field.max !== "" &&
      field.max !== null &&
      field.max !== undefined &&
      !Number.isFinite(Number(field.max))
    ) {
      return `${location} maximum must be a valid number.`;
    }

    if (
      field.min !== "" &&
      field.max !== "" &&
      Number(field.min) > Number(field.max)
    ) {
      return `${location} minimum cannot be greater than maximum.`;
    }

    if (
      field.step !== "" &&
      field.step !== null &&
      field.step !== undefined &&
      (!Number.isFinite(Number(field.step)) || Number(field.step) <= 0)
    ) {
      return `${location} step must be greater than 0.`;
    }
  }

  if (isOptionFieldType(field.type)) {
    if (!Array.isArray(field.options) || field.options.length === 0) {
      return `${location} requires at least one option.`;
    }

    const values = new Set();

    for (let index = 0; index < field.options.length; index += 1) {
      const option = field.options[index];

      if (!String(option.label || "").trim()) {
        return `${location} option ${index + 1} label is required.`;
      }

      if (!String(option.value || "").trim()) {
        return `${location} option ${index + 1} value is required.`;
      }

      const normalizedValue = String(option.value || "")
        .trim()
        .toLowerCase();

      if (values.has(normalizedValue)) {
        return `${location} option values must be unique.`;
      }

      values.add(normalizedValue);

      if (
        option.price !== "" &&
        option.price !== null &&
        option.price !== undefined &&
        (!Number.isFinite(Number(option.price)) || Number(option.price) < 0)
      ) {
        return `${location} option ${
          index + 1
        } price must be a valid non-negative number.`;
      }
    }
  }

  return null;
};

const validateForm = (form) => {
  if (!String(form.name || "").trim()) {
    return "Service name is required.";
  }

  if (!String(form.slug || "").trim()) {
    return "Service slug is required.";
  }

  if (!String(form.category || "").trim()) {
    return "Service category is required.";
  }

  if (
    form.basePrice === "" ||
    form.basePrice === null ||
    form.basePrice === undefined ||
    !Number.isFinite(Number(form.basePrice)) ||
    Number(form.basePrice) < 0
  ) {
    return "Base price must be a valid non-negative number.";
  }

  if (
    form.minQuantity === "" ||
    form.minQuantity === null ||
    form.minQuantity === undefined ||
    !Number.isFinite(Number(form.minQuantity)) ||
    !Number.isInteger(Number(form.minQuantity)) ||
    Number(form.minQuantity) < 1
  ) {
    return "Minimum quantity must be a positive integer.";
  }

  if (
    form.maxQuantity !== "" &&
    form.maxQuantity !== null &&
    form.maxQuantity !== undefined
  ) {
    if (
      !Number.isFinite(Number(form.maxQuantity)) ||
      !Number.isInteger(Number(form.maxQuantity)) ||
      Number(form.maxQuantity) < 1
    ) {
      return "Maximum quantity must be a positive integer.";
    }

    if (Number(form.maxQuantity) < Number(form.minQuantity)) {
      return "Maximum quantity cannot be less than minimum quantity.";
    }
  }

  if (
    form.displayOrder !== "" &&
    form.displayOrder !== null &&
    form.displayOrder !== undefined &&
    (!Number.isFinite(Number(form.displayOrder)) ||
      !Number.isInteger(Number(form.displayOrder)) ||
      Number(form.displayOrder) < 0)
  ) {
    return "Display order must be a non-negative integer.";
  }

  /* -------------------------------------------------------
     Service fields
  ------------------------------------------------------- */

  for (let index = 0; index < form.fields.length; index += 1) {
    const error = validateField(
      form.fields[index],
      `Service field ${index + 1}`,
    );

    if (error) {
      return error;
    }
  }

  /* -------------------------------------------------------
     Pricing options
  ------------------------------------------------------- */

  for (let index = 0; index < form.pricingOptions.length; index += 1) {
    const option = form.pricingOptions[index];

    if (!String(option.name || "").trim()) {
      return `Pricing option ${index + 1} name is required.`;
    }

    if (
      option.price === "" ||
      option.price === null ||
      option.price === undefined ||
      !Number.isFinite(Number(option.price)) ||
      Number(option.price) < 0
    ) {
      return `Pricing option ${
        index + 1
      } price must be a valid non-negative number.`;
    }

    if (
      option.minQuantity === "" ||
      option.minQuantity === null ||
      option.minQuantity === undefined ||
      !Number.isFinite(Number(option.minQuantity)) ||
      !Number.isInteger(Number(option.minQuantity)) ||
      Number(option.minQuantity) < 1
    ) {
      return `Pricing option ${
        index + 1
      } minimum quantity must be a positive integer.`;
    }

    if (
      option.maxQuantity !== "" &&
      option.maxQuantity !== null &&
      option.maxQuantity !== undefined
    ) {
      if (
        !Number.isFinite(Number(option.maxQuantity)) ||
        !Number.isInteger(Number(option.maxQuantity)) ||
        Number(option.maxQuantity) < 1
      ) {
        return `Pricing option ${
          index + 1
        } maximum quantity must be a positive integer.`;
      }

      if (Number(option.maxQuantity) < Number(option.minQuantity)) {
        return `Pricing option ${
          index + 1
        } maximum quantity cannot be less than minimum quantity.`;
      }
    }

    /*
     * IMPORTANT:
     * Validate nested pricing-option fields.
     */
    for (
      let fieldIndex = 0;
      fieldIndex < option.fields.length;
      fieldIndex += 1
    ) {
      const error = validateField(
        option.fields[fieldIndex],
        `Pricing option ${index + 1}, field ${fieldIndex + 1}`,
      );

      if (error) {
        return error;
      }
    }
  }

  return null;
};

/* =========================================================
   Reusable UI
========================================================= */

// eslint-disable-next-line no-unused-vars
const SectionHeader = ({ icon, eyebrow, title, description }) => (
  <div className="min-w-0">
    <h2 className="text-base font-semibold text-text-primary">{title}</h2>
    {description && <p className="mt-1 text-sm leading-6 text-text-muted">{description}</p>}
  </div>
);

const Input = ({
  label,
  required = false,
  hint,
  error,
  className = "",
  ...props
}) => (
  <label className="block">
    {label && (
      <span className="mb-2 block text-sm font-medium text-text-secondary">
        {label}

        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </span>
    )}

    <input
      {...props}
      className={[
        "w-full rounded-2xl border bg-white px-4 py-3 text-sm text-text-primary outline-none transition",
        "placeholder:text-text-subtle",
        "focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100",
        error
          ? "border-red-300 focus:border-red-400 focus:ring-red-50"
          : "border-border",
        className,
      ].join(" ")}
    />

    {hint && !error && (
      <span className="mt-1.5 block text-xs leading-5 text-text-subtle">
        {hint}
      </span>
    )}

    {error && (
      <span className="mt-1.5 block text-xs leading-5 text-red-500">
        {error}
      </span>
    )}
  </label>
);

const Textarea = ({
  label,
  required = false,
  hint,
  className = "",
  ...props
}) => (
  <label className="block">
    {label && (
      <span className="mb-2 block text-sm font-medium text-text-secondary">
        {label}

        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </span>
    )}

    <textarea
      {...props}
      className={[
        "min-h-[120px] w-full resize-y rounded-2xl border border-border bg-white px-4 py-3 text-sm text-text-primary outline-none transition",
        "placeholder:text-text-subtle",
        "focus:border-zinc-400 focus:ring-4 focus:ring-zinc-100",
        className,
      ].join(" ")}
    />

    {hint && (
      <span className="mt-1.5 block text-xs leading-5 text-text-subtle">
        {hint}
      </span>
    )}
  </label>
);

const Select = ({
  label,
  required = false,
  value,
  onChange,
  options,
  placeholder = "Select an option",
  disabled = false,
}) => (
  <div>
    {label && (
      <span className="mb-2 block text-sm font-medium text-text-secondary">
        {label}

        {required && <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </span>
    )}

    <CustomSelect aria-label={label}
      value={value}
      onChange={onChange}
      options={options}
      placeholder={placeholder}
      disabled={disabled}
    />
  </div>
);

const Toggle = ({ checked, onChange, label, description }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-white p-4 text-left transition hover:border-border-strong"
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-zinc-800">{label}</p>

      {description && (
        <p className="mt-1 text-xs leading-5 text-text-muted">{description}</p>
      )}
    </div>

    <span
      className={[
        "relative h-6 w-11 shrink-0 rounded-full transition",
        checked ? "bg-zinc-900" : "bg-zinc-200",
      ].join(" ")}
    >
      <span
        className={[
          "absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition",
          checked ? "left-6" : "left-1",
        ].join(" ")}
      />
    </span>
  </button>
);

/* =========================================================
   Field option editor
========================================================= */

const FieldOptionEditor = ({
  option,
  index,
  onChange,
  onRemove,
  onMove,
  isFirst,
  isLast,
}) => (
  <div className="rounded-xl border border-border bg-surface-soft/70 p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <p className="text-xs font-semibold text-text-subtle">
        Option {index + 1}
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          disabled={isFirst}
          aria-label="Move up"
            className="dashboard-action--icon dashboard-action dashboard-action--secondary rounded-xl p-2 text-text-muted transition hover:bg-white hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ArrowUp size={15} />
        </button>

        <button
          type="button"
          onClick={() => onMove(index, 1)}
          disabled={isLast}
          aria-label="Move down"
            className="dashboard-action--icon dashboard-action dashboard-action--secondary rounded-xl p-2 text-text-muted transition hover:bg-white hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ArrowDown size={15} />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label="Delete"
            className="dashboard-action--icon dashboard-action dashboard-action--destructive rounded-xl p-2 text-red-500 transition hover:bg-danger-bg"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>

    <div className="mt-4 grid gap-4 md:grid-cols-3">
      <Input
        label="Label"
        required
        value={option.label}
        onChange={(event) =>
          onChange({
            ...option,
            label: event.target.value,
          })
        }
        placeholder="e.g. iPhone"
      />

      <Input
        label="Value"
        required
        value={option.value}
        onChange={(event) =>
          onChange({
            ...option,
            value: event.target.value,
          })
        }
        placeholder="e.g. iphone"
      />

      <Input
        label="Additional price"
        type="number"
        min="0"
        step="0.01"
        value={option.price}
        onChange={(event) =>
          onChange({
            ...option,
            price: event.target.value,
          })
        }
        placeholder="0"
      />
    </div>
  </div>
);

/* =========================================================
   Field editor
========================================================= */

const FieldEditor = ({
  field,
  index,
  total,
  onChange,
  onRemove,
  onDuplicate,
  onMove,
}) => {
  const hasOptions = isOptionFieldType(field.type);

  const hasNumberSettings = isNumberFieldType(field.type);

  const updateOption = (optionIndex, updatedOption) => {
    const options = [...field.options];

    options[optionIndex] = updatedOption;

    onChange({
      ...field,
      options,
    });
  };

  const addOption = () => {
    onChange({
      ...field,
      options: [...(field.options || []), createEmptyFieldOption()],
    });
  };

  const removeOption = (optionIndex) => {
    onChange({
      ...field,
      options: field.options.filter(
        (_, currentIndex) => currentIndex !== optionIndex,
      ),
    });
  };

  const moveOption = (optionIndex, direction) => {
    const newIndex = optionIndex + direction;

    if (newIndex < 0 || newIndex >= field.options.length) {
      return;
    }

    const options = [...field.options];

    [options[optionIndex], options[newIndex]] = [
      options[newIndex],
      options[optionIndex],
    ];

    onChange({
      ...field,
      options,
    });
  };

  return (
    <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-xs font-semibold text-text-body">
            {index + 1}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-text-primary">
              {field.label || field.name || "Untitled field"}
            </p>
          </div>
        </div>

        <div className="flex max-w-full shrink-0 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            aria-label="Move up"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ArrowUp size={15} />
          </button>

          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            aria-label="Move down"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
          >
            <ArrowDown size={15} />
          </button>

          <button
            type="button"
            onClick={onDuplicate}
            aria-label="Duplicate"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary"
          >
            <Copy size={15} />
          </button>

          <button
            type="button"
            onClick={onRemove}
            aria-label="Delete"
            className="dashboard-action--icon dashboard-action dashboard-action--destructive rounded-xl p-2 text-red-500 transition hover:bg-danger-bg"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Input
          label="Field name"
          required
          value={field.name}
          onChange={(event) =>
            onChange({
              ...field,
              name: event.target.value,
            })
          }
          placeholder="e.g. shootLocation"
          hint="Used internally when storing the submitted value."
        />

        <Input
          label="Label"
          required
          value={field.label}
          onChange={(event) =>
            onChange({
              ...field,
              label: event.target.value,
            })
          }
          placeholder="e.g. Shoot Location"
        />

        <Select
          label="Field type"
          value={field.type}
          onChange={(value) =>
            onChange({
              ...field,
              type: value,
              includeValueInPrice:
                value === "number" && field.includeValueInPrice,
              options: isOptionFieldType(value)
                ? field.options?.length
                  ? field.options
                  : [createEmptyFieldOption()]
                : [],
            })
          }
          options={FIELD_TYPES}
        />

        <Input
          label="Placeholder"
          value={field.placeholder}
          onChange={(event) =>
            onChange({
              ...field,
              placeholder: event.target.value,
            })
          }
          placeholder="Optional placeholder"
        />

        <div className="md:col-span-2">
          <Input
            label="Help text"
            value={field.helpText}
            onChange={(event) =>
              onChange({
                ...field,
                helpText: event.target.value,
              })
            }
            placeholder="Optional instruction shown below the field"
          />
        </div>
      </div>

      <div className="mt-5">
        <Toggle
          checked={field.required}
          onChange={(checked) =>
            onChange({
              ...field,
              required: checked,
            })
          }
          label="Required field"
          description="Customers must provide a value before submitting the order."
        />
      </div>

      {hasNumberSettings && (
        <div className="mt-5 rounded-xl border border-border bg-surface-soft/70 p-4">
          <p className="text-sm font-semibold text-zinc-800">Number settings</p>

          <div className="mt-4">
            <Toggle
              checked={field.includeValueInPrice}
              onChange={(checked) =>
                onChange({
                  ...field,
                  includeValueInPrice: checked,
                })
              }
              label="Include value in order price"
              description="Add the submitted number directly to the order total."
            />
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Input
              label="Minimum"
              type="number"
              value={field.min}
              onChange={(event) =>
                onChange({
                  ...field,
                  min: event.target.value,
                })
              }
              placeholder="Optional"
            />

            <Input
              label="Maximum"
              type="number"
              value={field.max}
              onChange={(event) =>
                onChange({
                  ...field,
                  max: event.target.value,
                })
              }
              placeholder="Optional"
            />

            <Input
              label="Step"
              type="number"
              min="0"
              step="any"
              value={field.step}
              onChange={(event) =>
                onChange({
                  ...field,
                  step: event.target.value,
                })
              }
              placeholder="Optional"
            />
          </div>
        </div>
      )}

      {hasOptions && (
        <div className="mt-5 rounded-xl border border-border bg-surface-soft/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-800">
                Field options
              </p>

              <p className="mt-1 text-xs leading-5 text-text-subtle">
                Configure the values available to the customer.
              </p>
            </div>

            <button
              type="button"
              onClick={addOption}
              className="dashboard-action dashboard-action--secondary inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
            >
              <Plus size={14} />
              Add option
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {field.options.map((option, optionIndex) => (
              <FieldOptionEditor
                key={option._uiId}
                option={option}
                index={optionIndex}
                isFirst={optionIndex === 0}
                isLast={optionIndex === field.options.length - 1}
                onChange={(updatedOption) =>
                  updateOption(optionIndex, updatedOption)
                }
                onRemove={() => removeOption(optionIndex)}
                onMove={moveOption}
              />
            ))}
          </div>

          {field.options.length === 0 && (
            <div className="mt-4 rounded-xl border border-dashed border-border-strong bg-white p-5 text-center">
              <p className="text-sm font-medium text-text-body">
                No options configured.
              </p>

              <p className="mt-1 text-xs text-text-subtle">
                Add at least one option for this field type.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* =========================================================
   Pricing option editor
========================================================= */

const PricingOptionEditor = ({
  option,
  index,
  total,
  onChange,
  onRemove,
  onDuplicate,
  onMove,
}) => {
  const updateField = (fieldIndex, updatedField) => {
    const fields = [...option.fields];

    fields[fieldIndex] = updatedField;

    onChange({
      ...option,
      fields,
    });
  };

  const addField = () => {
    onChange({
      ...option,
      fields: [
        ...(option.fields || []),
        createEmptyField(option.fields?.length || 0),
      ],
    });
  };

  const removeField = (fieldIndex) => {
    onChange({
      ...option,
      fields: option.fields.filter(
        (_, currentIndex) => currentIndex !== fieldIndex,
      ),
    });
  };

  const duplicateField = (fieldIndex) => {
    const source = option.fields[fieldIndex];

    const duplicate = {
      ...source,
      _uiId: createUiId("field"),

      name: source.name ? `${source.name}_copy` : "",

      label: source.label ? `${source.label} Copy` : "",

      options: Array.isArray(source.options)
        ? source.options.map((item) => ({
            ...item,
            _uiId: createUiId("field-option"),
          }))
        : [],
    };

    const fields = [...option.fields];

    fields.splice(fieldIndex + 1, 0, duplicate);

    onChange({
      ...option,
      fields,
    });
  };

  const moveField = (fieldIndex, direction) => {
    const newIndex = fieldIndex + direction;

    if (newIndex < 0 || newIndex >= option.fields.length) {
      return;
    }

    const fields = [...option.fields];

    [fields[fieldIndex], fields[newIndex]] = [
      fields[newIndex],
      fields[fieldIndex],
    ];

    onChange({
      ...option,
      fields,
    });
  };

  return (
    <div className="rounded-xl border border-border bg-white">
      <div className="border-b border-zinc-100 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-sm font-semibold text-white">
              {index + 1}
            </div>

            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-text-primary">
                {option.name || "Untitled pricing option"}
              </p>

              {option._id && (
                <p className="mt-1 truncate text-xs text-text-muted">
                  Existing option
                </p>
              )}
            </div>
          </div>

          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              aria-label="Move up"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowUp size={15} />
            </button>

            <button
              type="button"
              onClick={() => onMove(index, 1)}
              disabled={index === total - 1}
              aria-label="Move down"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ArrowDown size={15} />
            </button>

            <button
              type="button"
              onClick={onDuplicate}
              aria-label="Duplicate"
            className="dashboard-action--icon dashboard-action dashboard-action--tertiary rounded-xl p-2 text-text-muted transition hover:bg-surface-muted hover:text-text-primary"
            >
              <Copy size={15} />
            </button>

            <button
              type="button"
              onClick={onRemove}
              aria-label="Delete"
            className="dashboard-action--icon dashboard-action dashboard-action--destructive rounded-xl p-2 text-red-500 transition hover:bg-danger-bg"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Input
            label="Name"
            required
            value={option.name}
            onChange={(event) =>
              onChange({
                ...option,
                name: event.target.value,
              })
            }
            placeholder="e.g. iPhone"
          />

          <Input
            label="Group"
            value={option.group}
            onChange={(event) =>
              onChange({
                ...option,
                group: event.target.value,
              })
            }
            placeholder="e.g. shoot"
            hint="Useful when multiple pricing options belong to the same selection group."
          />

          <Input
            label="Price"
            required
            type="number"
            min="0"
            step="0.01"
            value={option.price}
            onChange={(event) =>
              onChange({
                ...option,
                price: event.target.value,
              })
            }
            placeholder="0"
          />

          <Input
            label="Unit"
            required
            value={option.unit}
            onChange={(event) =>
              onChange({
                ...option,
                unit: event.target.value,
              })
            }
            placeholder="e.g. project, hour, reel"
          />

          <div className="md:col-span-2">
            <Textarea
              label="Description"
              value={option.description}
              onChange={(event) =>
                onChange({
                  ...option,
                  description: event.target.value,
                })
              }
              placeholder="Describe what this pricing option includes."
            />
          </div>

          <Input
            label="Minimum quantity"
            required
            type="number"
            min="1"
            step="1"
            value={option.minQuantity}
            onChange={(event) =>
              onChange({
                ...option,
                minQuantity: event.target.value,
              })
            }
          />

          <Input
            label="Maximum quantity"
            type="number"
            min="1"
            step="1"
            value={option.maxQuantity}
            onChange={(event) =>
              onChange({
                ...option,
                maxQuantity: event.target.value,
              })
            }
            placeholder="No maximum"
          />
        </div>

        <div className="mt-5">
          <Toggle
            checked={option.isActive}
            onChange={(checked) =>
              onChange({
                ...option,
                isActive: checked,
              })
            }
            label="Pricing option active"
            description="Inactive options remain configured but should not be offered to customers."
          />
        </div>
      </div>

      {/* =====================================================
          NESTED OPTION FIELDS
      ====================================================== */}

      <div className="bg-surface-soft/60 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-zinc-800">
              Pricing option fields
            </p>

            <p className="mt-1 text-xs leading-5 text-text-subtle">
              These fields are shown when this pricing option is selected.
            </p>
          </div>

          <button
            type="button"
            onClick={addField}
            className="dashboard-action dashboard-action--secondary inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
          >
            <Plus size={14} />
            Add field
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {option.fields.map((field, fieldIndex) => (
            <FieldEditor
              key={field._uiId}
              field={field}
              index={fieldIndex}
              total={option.fields.length}
              onChange={(updatedField) => updateField(fieldIndex, updatedField)}
              onRemove={() => removeField(fieldIndex)}
              onDuplicate={() => duplicateField(fieldIndex)}
              onMove={moveField}
            />
          ))}
        </div>

        {option.fields.length === 0 && (
          <div className="mt-5 rounded-xl border border-dashed border-border-strong bg-white p-7 text-center">
            <Settings2 size={22} className="mx-auto text-zinc-300" />

            <p className="mt-3 text-sm font-medium text-text-body">
              No option-specific fields
            </p>

            <p className="mt-1 text-xs leading-5 text-text-subtle">
              Add fields if this pricing option needs additional customer input.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================================================
   Main Component
========================================================= */

const slugify = (value) => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/* One editor for new and existing services: /admin/services/new creates, /admin/services/:id/edit edits. */
const AdminEditService = () => {
  const { id } = useParams();
  const sectionsFade = useEdgeFade();
  const isNew = !id;

  const navigate = useNavigate();

  const [form, setForm] = useState(emptyService);

  const [loading, setLoading] = useState(Boolean(id));

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});


  const [serviceNotFound, setServiceNotFound] = useState(false);
  const [savedForm, setSavedForm] = useState(emptyService);
  const [currentSection, setCurrentSection] = useState(SECTIONS[0].id);

  /* -------------------------------------------------------
     Load service
  ------------------------------------------------------- */

  useEffect(() => {
    let mounted = true;

    const loadService = async () => {
      if (!id) return;

      try {
        setLoading(true);
        setError("");
        setServiceNotFound(false);

        const response = await serviceService.getAdminServiceById(id);

        if (!mounted) {
          return;
        }

        if (!response?.success || !response?.service) {
          setError(response?.message || "Unable to load the service.");
          setLoading(false);
          return;
        }

        /*
         * hydrateService recursively preserves:
         *
         * service.fields
         *
         * pricingOptions[]
         *   └── fields[]
         *       └── options[]
         */
        const hydrated = hydrateService(response.service);
        setForm(hydrated);
        setSavedForm(hydrated);
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        const status = requestError?.response?.status;

        if (status === 404) {
          setServiceNotFound(true);

          setError(
            requestError?.response?.data?.message || "Service not found.",
          );
        } else {
          setError(
            requestError?.response?.data?.message ||
              requestError?.message ||
              "Unable to load the service.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadService();

    return () => {
      mounted = false;
    };
  }, [id]);

  /* -------------------------------------------------------
     Derived values
  ------------------------------------------------------- */

  const serviceFieldCount = form.fields.length;

  const savedKey = useMemo(() => JSON.stringify(buildServiceEditPayload(savedForm)), [savedForm]);
  const dirty = !loading && JSON.stringify(buildServiceEditPayload(form)) !== savedKey;
  useLeaveWarning(dirty && !saving);

  /* Marks the section in view in the jump row: the last one whose top has passed under the row, or the last section at the very bottom of the page. */
  useEffect(() => {
    if (loading || serviceNotFound) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = SECTIONS[0].id;
      for (const { id: sectionId } of SECTIONS) {
        const node = document.getElementById(sectionId);
        if (node && node.getBoundingClientRect().top <= 160) current = sectionId;
      }
      setCurrentSection(atBottom ? SECTIONS[SECTIONS.length - 1].id : current);
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) window.cancelAnimationFrame(frame); };
  }, [loading, serviceNotFound]);

  const jumpTo = (sectionId) => {
    setCurrentSection(sectionId);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(sectionId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const discardChanges = () => {
    setForm(savedForm);
    setError("");
    setFieldErrors({});
  };

  const pricingOptionFieldCount = useMemo(
    () =>
      form.pricingOptions.reduce(
        (total, option) => total + (option.fields?.length || 0),
        0,
      ),
    [form.pricingOptions],
  );

  /* -------------------------------------------------------
     Basic form updates
  ------------------------------------------------------- */

  const updateForm = (updates) => {
    setForm((current) => ({
      ...current,
      ...updates,
    }));
    setFieldErrors((current) => {
      const next = { ...current };
      Object.keys(updates).forEach((key) => delete next[key]);
      return next;
    });
  };

  /* -------------------------------------------------------
     Service fields
  ------------------------------------------------------- */

  const addServiceField = () => {
    setForm((current) => ({
      ...current,
      fields: [...current.fields, createEmptyField(current.fields.length)],
    }));
  };

  const updateServiceField = (index, updatedField) => {
    setForm((current) => {
      const fields = [...current.fields];

      fields[index] = updatedField;

      return {
        ...current,
        fields,
      };
    });
  };

  const removeServiceField = (index) => {
    setForm((current) => ({
      ...current,
      fields: current.fields.filter(
        (_, currentIndex) => currentIndex !== index,
      ),
    }));
  };

  const duplicateServiceField = (index) => {
    setForm((current) => {
      const source = current.fields[index];

      const duplicate = {
        ...source,
        _uiId: createUiId("field"),

        name: source.name ? `${source.name}_copy` : "",

        label: source.label ? `${source.label} Copy` : "",

        options: Array.isArray(source.options)
          ? source.options.map((option) => ({
              ...option,
              _uiId: createUiId("field-option"),
            }))
          : [],
      };

      const fields = [...current.fields];

      fields.splice(index + 1, 0, duplicate);

      return {
        ...current,
        fields,
      };
    });
  };

  const moveServiceField = (index, direction) => {
    setForm((current) => {
      const newIndex = index + direction;

      if (newIndex < 0 || newIndex >= current.fields.length) {
        return current;
      }

      const fields = [...current.fields];

      [fields[index], fields[newIndex]] = [fields[newIndex], fields[index]];

      return {
        ...current,
        fields,
      };
    });
  };

  /* -------------------------------------------------------
     Pricing options
  ------------------------------------------------------- */

  const addPricingOption = () => {
    setForm((current) => ({
      ...current,
      pricingOptions: [
        ...current.pricingOptions,
        createEmptyPricingOption(current.pricingOptions.length),
      ],
    }));
  };

  const updatePricingOption = (index, updatedOption) => {
    setForm((current) => {
      const pricingOptions = [...current.pricingOptions];

      pricingOptions[index] = updatedOption;

      return {
        ...current,
        pricingOptions,
      };
    });
  };

  const removePricingOption = (index) => {
    setForm((current) => ({
      ...current,
      pricingOptions: current.pricingOptions.filter(
        (_, currentIndex) => currentIndex !== index,
      ),
    }));
  };

  const duplicatePricingOption = (index) => {
    setForm((current) => {
      const source = current.pricingOptions[index];

      /*
       * IMPORTANT:
       * Do NOT preserve _id when duplicating.
       * This creates a new pricing option.
       */
      const duplicate = {
        ...source,

        _id: undefined,

        _uiId: createUiId("pricing-option"),

        name: source.name ? `${source.name} Copy` : "",

        /*
         * Preserve every nested field
         * while generating fresh UI IDs.
         */
        fields: Array.isArray(source.fields)
          ? source.fields.map((field) => ({
              ...field,

              _uiId: createUiId("field"),

              options: Array.isArray(field.options)
                ? field.options.map((option) => ({
                    ...option,
                    _uiId: createUiId("field-option"),
                  }))
                : [],
            }))
          : [],
      };

      const pricingOptions = [...current.pricingOptions];

      pricingOptions.splice(index + 1, 0, duplicate);

      return {
        ...current,
        pricingOptions,
      };
    });
  };

  const movePricingOption = (index, direction) => {
    setForm((current) => {
      const newIndex = index + direction;

      if (newIndex < 0 || newIndex >= current.pricingOptions.length) {
        return current;
      }

      const pricingOptions = [...current.pricingOptions];

      [pricingOptions[index], pricingOptions[newIndex]] = [
        pricingOptions[newIndex],
        pricingOptions[index],
      ];

      return {
        ...current,
        pricingOptions,
      };
    });
  };

  /* -------------------------------------------------------
     Submit
  ------------------------------------------------------- */

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setFieldErrors({});

    const validationError = validateForm(form);

    if (validationError) {
      setError(validationError);
      const fieldPrefixes = {
        "Service name": "name",
        "Service slug": "slug",
        "Service category": "category",
        "Base price": "basePrice",
        "Minimum quantity": "minQuantity",
        "Maximum quantity": "maxQuantity",
        "Display order": "displayOrder",
      };
      const fieldKey = Object.keys(fieldPrefixes).find((prefix) =>
        validationError.startsWith(prefix),
      );
      if (fieldKey) {
        setFieldErrors({
          [fieldPrefixes[fieldKey]]: validationError,
        });
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    const payload = buildServiceEditPayload(form);

    try {
      setSaving(true);

      const response = isNew
        ? await serviceService.createService(payload)
        : await serviceService.updateService(id, payload);

      if (!response?.success) {
        throw new Error(response?.message || (isNew ? "Unable to create service." : "Unable to update service."));
      }

      toast.success(response.message || (isNew ? "Service created." : "Service updated successfully."));

      /*
       * Reload the exact server response.
       *
       * This is important because it guarantees that
       * nested option fields remain synchronized with
       * the backend-normalized document.
       */
      if (response.service) {
        const hydrated = hydrateService(response.service);
        setForm(hydrated);
        setSavedForm(hydrated);
      } else {
        setSavedForm(form);
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      window.setTimeout(() => {
        navigate("/admin/services");
      }, 900);
    } catch (requestError) {
      const message =
        requestError?.response?.data?.message ||
          requestError?.message ||
          (isNew ? "Unable to create service." : "Unable to update service.");
      setError(message);
      toast.error(message);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setSaving(false);
    }
  };

  /* -------------------------------------------------------
     Loading state
  ------------------------------------------------------- */

  if (loading) {
    return (
      <div className="max-w-(--page-data)">
        <div className="flex min-h-[60vh] items-center justify-center rounded-xl border border-border bg-white">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted">
              <Loader2 size={22} className="animate-spin text-text-secondary" />
            </div>

            <p className="mt-4 text-sm font-semibold text-zinc-800">
              Loading service
            </p>

            <p className="mt-1 text-xs text-text-subtle">
              Fetching the current service configuration...
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------
     Not found
  ------------------------------------------------------- */

  if (serviceNotFound) {
    return (
      <div className="max-w-(--page-data)">
        <div className="rounded-xl border border-border bg-white p-8 text-center sm:p-12">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-danger-bg text-red-500">
            <X size={24} />
          </div>

          <h1 className="mt-5 text-xl font-semibold text-text-primary">
            Service not found
          </h1>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-text-muted">
            The service you are trying to edit does not exist or is no longer
            available.
          </p>

          <Link
            to="/admin/services"
            className="dashboard-action dashboard-action--primary mt-6 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
          >
            <ArrowLeft size={16} />
            Back to services
          </Link>
        </div>
      </div>
    );
  }

  /* =========================================================
     Render
  ========================================================= */

  return (
    <div className="max-w-(--page-data)">
      <BackLink to="/admin/services">Services</BackLink>
      <PageHeader title={isNew ? "New service" : savedForm.name || "Edit service"}>
        <div className="dash-badges"><span className="dash-chip">{form.isActive ? "Active" : "Inactive"}</span></div>
      </PageHeader>

      {/* =====================================================
          ALERTS
      ====================================================== */}

      <FormFeedback message={error} />

      {/* =====================================================
          FORM
      ====================================================== */}

      <form
        id="edit-service-form"
        aria-busy={saving}
        onSubmit={handleSubmit}
        className="mt-5"
      >
        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-6">
        <div className="min-w-0 space-y-5">
        {isNew && <ServiceTemplatePicker disabled={saving} hasChanges={dirty}
          onApply={(template) => {
            setForm(hydrateService(template));
            setFieldErrors({});
            setError("");
            toast.success("Starter loaded. Review the sample pricing and scope before saving.");
          }} />}
        <nav ref={sectionsFade} aria-label="Form sections" className="dash-views svc-nav">
          {SECTIONS.map((section) => <button key={section.id} type="button" className="dash-view" aria-current={currentSection === section.id ? "true" : undefined} onClick={() => jumpTo(section.id)}>
            {section.label}
            {section.id === "svc-fields" && serviceFieldCount > 0 && <span className="dash-view__count">{serviceFieldCount}</span>}
            {section.id === "svc-options" && form.pricingOptions.length > 0 && <span className="dash-view__count">{form.pricingOptions.length}</span>}
          </button>)}
        </nav>

        <details className="svc-preview-toggle xl:hidden">
          <summary>Client preview<ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="px-4 pb-4"><ServiceClientPreview service={form} /></div>
        </details>

        {/* ===================================================
            BASIC INFORMATION
        ==================================================== */}

        <section id="svc-basics" className="svc-section rounded-xl border border-border bg-white p-5 sm:p-6">
          <SectionHeader
            icon={Layers3}
            eyebrow="Step 1"
            title="Basic information"
            
          />

          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <Input
              label="Service name"
              required
              value={form.name}
              error={fieldErrors.name}
              onChange={(event) => {
                const name = event.target.value;
                // A new service's slug follows its name until someone edits the slug by hand.
                const followSlug = isNew && (!form.slug || form.slug === slugify(form.name));
                updateForm(followSlug ? { name, slug: slugify(name) } : { name });
              }}
              placeholder="e.g. Social Media Management"
            />

            <Input
              label="Slug"
              required
              value={form.slug}
              error={fieldErrors.slug}
              onChange={(event) =>
                updateForm({
                  slug: event.target.value.toLowerCase().replace(/\s+/g, "-"),
                })
              }
              placeholder="e.g. social-media-management"
              hint="Used by the service URL/reference. Keep it lowercase and stable."
            />

            <Input
              label="Category"
              required
              value={form.category}
              error={fieldErrors.category}
              onChange={(event) =>
                updateForm({
                  category: event.target.value,
                })
              }
              placeholder="e.g. Social Media"
            />

            <Input
              label="Display order"
              type="number"
              min="0"
              step="1"
              value={form.displayOrder}
              error={fieldErrors.displayOrder}
              onChange={(event) =>
                updateForm({
                  displayOrder: event.target.value,
                })
              }
              hint="Lower values are displayed first."
            />

            <div className="md:col-span-2">
              <Textarea
                label="Description"
                value={form.description}
                onChange={(event) =>
                  updateForm({
                    description: event.target.value,
                  })
                }
                placeholder="Describe this service..."
              />
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <CustomSelect label="Service group" value={form.serviceGroup} onChange={(value) => updateForm({ serviceGroup: value })}
              options={[{ value: "content", label: "Content" }, { value: "seo", label: "SEO" }, { value: "development", label: "Development" }]} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="dash-check" checked={form.isPublic} onChange={(event) => updateForm({ isPublic: event.target.checked })} />Visible on public website</label>
            <p className="text-xs text-text-muted">Public visibility is for marketing. Ordering also requires an active service and client permission.</p>
          </div>

          <div className="mt-5">
            <Toggle
              checked={form.isActive}
              onChange={(checked) =>
                updateForm({
                  isActive: checked,
                })
              }
              label="Service active"
              description="Inactive services are not available for normal customer ordering."
            />
          </div>
        </section>

        {/* ===================================================
            PRICING
        ==================================================== */}

        <section id="svc-pricing" className="svc-section rounded-xl border border-border bg-white p-5 sm:p-6">
          <SectionHeader
            icon={Settings2}
            eyebrow="Step 2"
            title="Pricing"
            
          />

          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <Select
              label="Pricing type"
              value={form.pricingType}
              onChange={(value) =>
                updateForm({
                  pricingType: value,
                })
              }
              options={PRICING_TYPES}
            />

            <Input
              label="Base price"
              required
              type="number"
              min="0"
              step="0.01"
              value={form.basePrice}
              error={fieldErrors.basePrice}
              onChange={(event) =>
                updateForm({
                  basePrice: event.target.value,
                })
              }
              placeholder="0"
            />

            <Input
              label="Unit"
              value={form.unit}
              onChange={(event) =>
                updateForm({
                  unit: event.target.value,
                })
              }
              placeholder="e.g. project, reel, hour"
            />

            <Input
              label="Minimum quantity"
              required
              type="number"
              min="1"
              step="1"
              value={form.minQuantity}
              error={fieldErrors.minQuantity}
              onChange={(event) =>
                updateForm({
                  minQuantity: event.target.value,
                })
              }
            />

            <Input
              label="Maximum quantity"
              type="number"
              min="1"
              step="1"
              value={form.maxQuantity}
              error={fieldErrors.maxQuantity}
              onChange={(event) =>
                updateForm({
                  maxQuantity: event.target.value,
                })
              }
              placeholder="No maximum"
            />
          </div>
        </section>

        {/* ===================================================
            SERVICE FIELDS
        ==================================================== */}

        <section id="svc-fields" className="svc-section rounded-xl border border-border bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <SectionHeader
              icon={Settings2}
              eyebrow="Step 3"
              title="Client questions"
              description="What the client fills in when ordering this service."
            />

            <button
              type="button"
              onClick={addServiceField}
              className="dashboard-action dashboard-action--primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              <Plus size={16} />
              Add field
            </button>
          </div>

          {serviceFieldCount > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-text-body">
                {serviceFieldCount}{" "}
                {serviceFieldCount === 1 ? "field" : "fields"}
              </span>
            </div>
          )}

          <div className="mt-6 space-y-4">
            {form.fields.map((field, index) => (
              <FieldEditor
                key={field._uiId}
                field={field}
                index={index}
                total={form.fields.length}
                onChange={(updatedField) =>
                  updateServiceField(index, updatedField)
                }
                onRemove={() => removeServiceField(index)}
                onDuplicate={() => duplicateServiceField(index)}
                onMove={moveServiceField}
              />
            ))}
          </div>

          {form.fields.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-border-strong bg-surface-soft/60 p-10 text-center">
              <Settings2 size={25} className="mx-auto text-zinc-300" />

              <p className="mt-3 text-sm font-semibold text-text-secondary">
                No service fields
              </p>

              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-text-subtle">
                Add fields when customers need to provide additional information
                while placing an order.
              </p>

              <button
                type="button"
                onClick={addServiceField}
                className="dashboard-action dashboard-action--secondary mt-5 inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-semibold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
              >
                <Plus size={14} />
                Add first field
              </button>
            </div>
          )}
        </section>

        {/* ===================================================
            PRICING OPTIONS
        ==================================================== */}

        <section id="svc-options" className="svc-section rounded-xl border border-border bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <SectionHeader
              icon={Settings2}
              eyebrow="Step 4"
              title="Pricing options"
              description="Choices the client picks between, each with its own fields."
            />

            <button
              type="button"
              onClick={addPricingOption}
              className="dashboard-action dashboard-action--primary inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800"
            >
              <Plus size={16} />
              Add pricing option
            </button>
          </div>

          {form.pricingOptions.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-text-body">
                {form.pricingOptions.length}{" "}
                {form.pricingOptions.length === 1
                  ? "pricing option"
                  : "pricing options"}
              </span>

              {pricingOptionFieldCount > 0 && (
                <span className="rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-text-body">
                  {pricingOptionFieldCount} nested{" "}
                  {pricingOptionFieldCount === 1 ? "field" : "fields"}
                </span>
              )}
            </div>
          )}

          <div className="mt-6 space-y-5">
            {form.pricingOptions.map((option, index) => (
              <PricingOptionEditor
                key={option._uiId}
                option={option}
                index={index}
                total={form.pricingOptions.length}
                onChange={(updatedOption) =>
                  updatePricingOption(index, updatedOption)
                }
                onRemove={() => removePricingOption(index)}
                onDuplicate={() => duplicatePricingOption(index)}
                onMove={movePricingOption}
              />
            ))}
          </div>

          {form.pricingOptions.length === 0 && (
            <div className="mt-6 rounded-xl border border-dashed border-border-strong bg-surface-soft/60 p-10 text-center">
              <Layers3 size={25} className="icon-accent-blue mx-auto text-zinc-300" />

              <p className="mt-3 text-sm font-semibold text-text-secondary">
                No pricing options
              </p>

              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-text-subtle">
                Add pricing options when customers need to choose between
                different service configurations.
              </p>

              <button
                type="button"
                onClick={addPricingOption}
                className="dashboard-action dashboard-action--secondary mt-5 inline-flex items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-xs font-semibold text-text-secondary transition hover:border-border-strong hover:text-text-primary"
              >
                <Plus size={14} />
                Add first pricing option
              </button>
            </div>
          )}
        </section>

        </div>

        <aside className="svc-aside hidden xl:block" aria-labelledby="svc-preview-title">
          <h2 id="svc-preview-title" className="mb-3 text-sm font-semibold text-text-primary">Client preview</h2>
          <ServiceClientPreview service={form} />
        </aside>
        </div>

        <SaveBar dirty={dirty} saving={saving} onDiscard={discardChanges}
          label={isNew ? "New service, not saved yet" : undefined} saveLabel={isNew ? "Create service" : undefined} />
      </form>
    </div>
  );
};

export default AdminEditService;
