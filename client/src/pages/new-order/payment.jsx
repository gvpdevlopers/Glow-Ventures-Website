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
        group relative flex w-full flex-col items-start gap-3 rounded-xl border bg-white p-4
        text-left transition-[border-color,box-shadow] duration-(--hub-move) sm:p-5
        ${
          selected
            ? "border-slate-700 ring-1 ring-slate-700"
            : "border-zinc-200 hover:border-zinc-300"
        }
        ${disabled ? "cursor-not-allowed opacity-45" : ""}
      `}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" className={selected ? "text-slate-700" : "text-zinc-500"} />

      <div className="min-w-0 w-full flex-1">
        <p className="pr-6 text-sm font-semibold text-zinc-900">{title}</p>
        <p className="mt-1 max-w-[30ch] text-xs leading-5 text-zinc-600">{description}</p>
      </div>

      <span
        aria-hidden="true"
        className={`absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-full border ${
          selected ? "border-slate-700 bg-slate-700 text-white" : "border-zinc-300 bg-white text-transparent"
        }`}
      >
        <Check size={12} strokeWidth={2.5} />
      </span>
    </button>
  );
};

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
          : "border-slate-700 bg-white ring-1 ring-slate-700"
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
              : "border-slate-700"
            : compact
              ? "border-white/30"
              : "border-zinc-300"
        }`}
        aria-hidden="true"
      >
        {selected && (
          <span
            className={`h-2 w-2 rounded-full ${
              compact ? "bg-white" : "bg-slate-700"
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
