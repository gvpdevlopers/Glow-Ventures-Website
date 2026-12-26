// New order: the form fields and the quantity control. Moved verbatim from NewOrder.jsx.
import DateField from "../../components/dash/DateField";
import { Check, Info, Minus, Plus } from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import { useId } from "react";
import { formatCurrency, normalizeFieldType } from "./pricing";

/*
|--------------------------------------------------------------------------
| Selection Field
|--------------------------------------------------------------------------
*/

export const SelectionField = ({ field, value, onChange, compact = false }) => {
  const type = normalizeFieldType(field);
  const options = Array.isArray(field.options) ? field.options : [];
  const isCheckbox = type === "checkbox";

  const selectedValues = isCheckbox
    ? Array.isArray(value)
      ? value
      : value
        ? [value]
        : []
    : value
      ? [value]
      : [];

  const toggleCheckbox = (optionValue) => {
    const currentValues = Array.isArray(value) ? value : value ? [value] : [];

    if (currentValues.includes(optionValue)) {
      onChange(
        field.name,
        currentValues.filter((item) => item !== optionValue),
      );
    } else {
      onChange(field.name, [...currentValues, optionValue]);
    }
  };

  return (
    <div
      role="group"
      aria-label={`${field.label}${field.required ? " (required)" : " (optional)"}`}
    >
      <div className="mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-zinc-900">
            {field.label}
            {field.required && (
              <span className="ml-1 text-red-600" aria-hidden="true">
                *
              </span>
            )}
          </p>

          {!field.required && <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-500">Optional</span>}
        </div>

        <p className="mt-1 text-xs text-zinc-400">
          {isCheckbox ? "Select one or more" : "Select one"}
        </p>
      </div>

      <div
        className={`grid gap-3 ${
          compact ? "sm:grid-cols-1" : "sm:grid-cols-2"
        }`}
      >
        {options.map((option) => {
          const selected = selectedValues.includes(option.value);

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (isCheckbox) {
                  toggleCheckbox(option.value);
                } else {
                  onChange(field.name, option.value);
                }
              }}
              className={`
                relative flex min-h-[62px] items-center gap-3 rounded-xl
                border px-4 py-3 text-left transition-all duration-200
                ${
                  selected
                    ? "border-zinc-900 bg-zinc-900 "
                    : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
                }
              `}
            >
              <span
                className={`
                  flex h-5 w-5 shrink-0 items-center justify-center border
                  ${isCheckbox ? "rounded-md" : "rounded-full"}
                  ${
                    selected
                      ? "border-white bg-white text-zinc-900"
                      : "border-zinc-300 bg-white"
                  }
                `}
              >
                {selected && <Check size={12} strokeWidth={2.5} />}
              </span>

              <span className="min-w-0 flex-1">
                <span
                  className={`block text-sm font-medium ${
                    selected ? "text-white" : "text-zinc-900"
                  }`}
                >
                  {option.label}
                </span>

                {Number(option.price || 0) > 0 && (
                  <span
                    className={`mt-0.5 block text-xs ${
                      selected ? "text-white/50" : "text-zinc-400"
                    }`}
                  >
                    +{formatCurrency(option.price)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {field.helpText && (
        <div className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-zinc-400">
          <Info size={13} className="mt-0.5 shrink-0" />
          <span>{field.helpText}</span>
        </div>
      )}
    </div>
  );
};

/*
|--------------------------------------------------------------------------
| Dynamic Field
|--------------------------------------------------------------------------
*/

export const DynamicField = ({ field, value, onChange, compact = false }) => {
  const fieldId = useId();
  const helpId = field.helpText ? `${fieldId}-help` : undefined;
  const inputAccessibility = {
    id: fieldId,
    "aria-required": Boolean(field.required),
    "aria-describedby": helpId,
  };
  const type = normalizeFieldType(field);

  if (type === "radio" || type === "checkbox") {
    return (
      <SelectionField
        field={field}
        value={value}
        onChange={onChange}
        compact={compact}
      />
    );
  }

  if (type === "select") {
    const options = Array.isArray(field.options) ? field.options : [];

    return (
      <div>
        <div className="mb-3">
          <label
            htmlFor={fieldId}
            className="text-sm font-medium text-zinc-900"
          >
            {field.label}
            {field.required && (
              <span className="ml-1 text-red-600" aria-hidden="true">
                *
              </span>
            )}
          </label>

          <p className="mt-1 text-xs text-zinc-400">
            {field.required ? "Required · Select one" : "Optional · Select one"}
          </p>
        </div>

        <CustomSelect
          {...inputAccessibility}
          aria-label={field.label}
          value={value || ""}
          onChange={(nextValue) => onChange(field.name, nextValue)}
          options={options}
          placeholder={field.placeholder || "Select an option"}
        />

        {field.helpText && (
          <div
            id={helpId}
            className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-zinc-500"
          >
            <Info size={13} className="mt-0.5 shrink-0" />
            <span>{field.helpText}</span>
          </div>
        )}
      </div>
    );
  }

  const commonClassName = `
    w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5
    text-sm text-zinc-900 outline-none transition-all duration-200
    placeholder:text-zinc-400 hover:border-zinc-300 focus:border-zinc-400
    focus:bg-white focus:ring-4 focus:ring-zinc-900/[0.04]
  `;

  const label = (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={fieldId} className="text-sm font-medium text-zinc-900">
          {field.label}
          {field.required && (
            <span className="ml-1 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>

        {!field.required && <span className="rounded-full border border-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-500">Optional</span>}
      </div>
    </div>
  );

  const helpText = field.helpText ? (
    <div
      id={helpId}
      className="mt-2.5 flex items-start gap-1.5 text-xs leading-5 text-zinc-500"
    >
      <Info size={13} className="mt-0.5 shrink-0" />
      <span>{field.helpText}</span>
    </div>
  ) : null;

  if (type === "textarea") {
    return (
      <div>
        {label}

        <textarea
          {...inputAccessibility}
          value={value ?? ""}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder || ""}
          rows={4}
          className={`${commonClassName} resize-y leading-6`}
        />

        {helpText}
      </div>
    );
  }

  if (type === "number") {
    return (
      <div>
        {label}

        <input
          {...inputAccessibility}
          type="number"
          value={value ?? ""}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder || ""}
          min={field.min}
          max={field.max}
          step={field.step}
          className={commonClassName}
        />

        {helpText}
      </div>
    );
  }

  if (type === "date") {
    return (
      <div>
        {label}

        <div className="flex flex-wrap items-center gap-3">
          <DateField
            {...inputAccessibility}
            value={value ?? ""}
            required={field.required}
            onChange={(event) => onChange(field.name, event.target.value)}
            className={`${commonClassName} min-w-0 flex-1`}
          />

          {!field.required && (
            <button
              type="button"
              onClick={() => onChange(field.name, "")}
              className="shrink-0 text-xs font-medium text-zinc-500 underline decoration-zinc-300 underline-offset-4 transition hover:text-zinc-900"
            >
              Choose any
            </button>
          )}
        </div>

        {helpText}
      </div>
    );
  }

  if (type === "url") {
    return (
      <div>
        {label}

        <input
          {...inputAccessibility}
          type="url"
          value={value ?? ""}
          onChange={(event) => onChange(field.name, event.target.value)}
          placeholder={field.placeholder || ""}
          className={commonClassName}
        />

        {helpText}
      </div>
    );
  }

  return (
    <div>
      {label}

      <input
        {...inputAccessibility}
        type="text"
        value={value ?? ""}
        onChange={(event) => onChange(field.name, event.target.value)}
        placeholder={field.placeholder || ""}
        className={commonClassName}
      />

      {helpText}
    </div>
  );
};

/*
|--------------------------------------------------------------------------
| Quantity Control
|--------------------------------------------------------------------------
*/

export const QuantityControl = ({
  quantity,
  minQuantity,
  maxQuantity,
  unit,
  onChange,
  dark = false,
  className = "",
}) => {
  const canDecrease = quantity > minQuantity;
  const canIncrease = maxQuantity === undefined || quantity < maxQuantity;

  return (
    <div
      className={`${className}
        flex items-center rounded-xl border p-1
        ${dark ? "border-white/10 bg-white/5" : "border-zinc-200 bg-zinc-50"}
      `}
    >
      <button
        type="button"
        onClick={() => canDecrease && onChange(quantity - 1)}
        disabled={!canDecrease}
        className={`
          flex h-8 w-8 items-center justify-center rounded-lg
          transition-all
          ${
            dark
              ? "text-white/60 hover:bg-white/10 hover:text-white"
              : "text-zinc-500 hover:bg-white hover:text-zinc-900"
          }
          disabled:cursor-not-allowed disabled:opacity-30
        `}
        aria-label="Decrease quantity"
      >
        <Minus size={14} />
      </button>

      <div className="min-w-[52px] px-1 text-center">
        <p
          className={`text-sm font-semibold ${
            dark ? "text-white" : "text-zinc-900"
          }`}
        >
          {quantity}
        </p>

        {unit && (
          <p
            className={`text-xs ${
              dark ? "text-white/35" : "text-zinc-500"
            }`}
          >
            {unit}
            {quantity !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => canIncrease && onChange(quantity + 1)}
        disabled={!canIncrease}
        className={`
          flex h-8 w-8 items-center justify-center rounded-lg
          transition-all
          ${
            dark
              ? "text-white/60 hover:bg-white/10 hover:text-white"
              : "text-zinc-500 hover:bg-white hover:text-zinc-900"
          }
          disabled:cursor-not-allowed disabled:opacity-30
        `}
        aria-label="Increase quantity"
      >
        <Plus size={14} />
      </button>
    </div>
  );
};
