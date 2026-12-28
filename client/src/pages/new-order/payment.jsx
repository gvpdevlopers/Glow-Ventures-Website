// New order: payment method choices. Moved verbatim from NewOrder.jsx.
import { Check } from "lucide-react";

/*
|--------------------------------------------------------------------------
| Payment Option
|--------------------------------------------------------------------------
*/

export const PaymentOption = ({
  selected,
  onClick,
  icon: Icon,
  title,
  description,
  disabled = false,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`
        group relative flex min-h-[142px] w-full flex-col items-start gap-3 rounded-xl border p-4
        text-left transition-all duration-(--hub-move) sm:p-5
        ${
          selected
            ? "border-zinc-900 bg-zinc-900 "
            : "border-zinc-200 bg-white hover:border-zinc-300 "
        }
        ${disabled ? "cursor-not-allowed opacity-45" : ""}
      `}
    >
      <div
        className={`
          flex h-10 w-10 shrink-0 items-center justify-center rounded-xl
          ${
            selected
              ? "bg-white text-zinc-900"
              : "border border-zinc-200 bg-zinc-50 text-zinc-500"
          }
        `}
      >
        <Icon size={18} strokeWidth={1.8} />
      </div>

      <div className="min-w-0 w-full flex-1">
        <p
          className={`pr-6 text-sm font-semibold tracking-[-0.01em] ${
            selected ? "text-white" : "text-zinc-900"
          }`}
        >
          {title}
        </p>

        <p
          className={`mt-1.5 max-w-[28ch] text-xs leading-[1.45] ${
            selected ? "text-white/50" : "text-zinc-500"
          }`}
        >
          {description}
        </p>
      </div>

      {selected && (
        <div className="absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full bg-white text-zinc-900">
          <Check size={12} strokeWidth={2.5} />
        </div>
      )}
    </button>
  );
};

export const PaymentMethodChip = ({
  selected,
  onClick,
  icon: Icon,
  label,
  disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={selected}
    className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
      selected
        ? "border-zinc-900 bg-zinc-900 text-white"
        : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
    }`}
  >
    <Icon size={14} className="shrink-0" aria-hidden="true" />
    <span className="truncate">{label}</span>
  </button>
);

export const ChequeOption = ({
  selected,
  onClick,
  title,
  description,
  compact = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className={`${compact ? "rounded-xl p-2.5" : "rounded-xl p-4"} border text-left transition-colors ${
      selected
        ? compact
          ? "border-white bg-white/10"
          : "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900"
        : compact
          ? "border-white/10 bg-white/[0.03] hover:border-white/20"
          : "border-zinc-200 bg-white hover:border-zinc-400"
    }`}
  >
    <span className="flex items-start gap-3">
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          selected
            ? compact
              ? "border-white"
              : "border-zinc-900"
            : compact
              ? "border-white/30"
              : "border-zinc-300"
        }`}
        aria-hidden="true"
      >
        {selected && (
          <span
            className={`h-2 w-2 rounded-full ${
              compact ? "bg-white" : "bg-zinc-900"
            }`}
          />
        )}
      </span>
      <span className="min-w-0">
        <span
          className={`block text-xs font-semibold leading-4 ${
            compact ? "text-white" : "text-zinc-900"
          }`}
        >
          {title}
        </span>
        {description && (
          <span
            className={`mt-1 block text-xs leading-4 ${
              compact ? "text-white/50" : "text-zinc-500"
            }`}
          >
            {description}
          </span>
        )}
      </span>
    </span>
  </button>
);
