// New order: a repeatable group of entries (for example one per reel). Moved verbatim from NewOrder.jsx.
import { Check, ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatCurrency, getQuantityRules, getRepeatableGroupRules, getRepeatableGroupPricingGroups, getActiveFieldsForRepeatableEntry, isRequiredRepeatablePricingGroup } from "./pricing";
import { DynamicField, QuantityControl } from "./fields";

/*
|--------------------------------------------------------------------------
| Repeatable Group
|--------------------------------------------------------------------------
*/

export const RepeatableGroup = ({
  group,
  service,
  entries,
  onAdd,
  onRemove,
  onFieldChange,
  onPricingOptionChange,
  onPricingQuantityChange,
  openOptionalFields,
  toggleOptionalField,
  disabled = false,
}) => {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const { minItems, maxItems } = getRepeatableGroupRules(group);
  const lastEntryRef = useRef(null);
  const previousEntryCount = useRef(safeEntries.length);
  const [collapsedEntries, setCollapsedEntries] = useState(() => new Set());

  const pricingGroups = getRepeatableGroupPricingGroups(service, group);

  // Fields that are always part of the repeatable group
  // plus fields belonging to the pricing options selected
  // inside each individual entry.
  const getEntryFields = (entry) =>
    getActiveFieldsForRepeatableEntry(service, group, entry);

  const canRemove = safeEntries.length > minItems;
  const canAdd = safeEntries.length < maxItems;

  const toggleEntry = (entryIndex) => {
    setCollapsedEntries((current) => {
      const next = new Set(current);
      if (next.has(entryIndex)) {
        next.delete(entryIndex);
      } else {
        next.add(entryIndex);
      }
      return next;
    });
  };

  const removeEntry = (entryIndex) => {
    setCollapsedEntries((current) => {
      const next = new Set();
      current.forEach((index) => {
        if (index < entryIndex) {
          next.add(index);
        } else if (index > entryIndex) {
          next.add(index - 1);
        }
      });
      return next;
    });
    onRemove(entryIndex);
  };

  useEffect(() => {
    if (safeEntries.length > previousEntryCount.current) {
      lastEntryRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }

    previousEntryCount.current = safeEntries.length;
  }, [safeEntries.length]);

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 sm:px-3 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-900">
              {group.label || group.name}
            </h3>

            <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-xs font-medium text-zinc-500">
              {safeEntries.length} {safeEntries.length === 1 ? "item" : "items"}
            </span>
          </div>

          {group.description && (
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              {group.description}
            </p>
          )}

          <p className="mt-1 text-xs text-zinc-500">
            Minimum {minItems} · Maximum {maxItems}
          </p>
        </div>

        {canAdd && (
          <button
            type="button"
            disabled={disabled}
            onClick={onAdd}
            className="dashboard-action dashboard-action--secondary inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-all hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={14} />
            Add Another {group.label || "Item"}
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {safeEntries.map((entry, entryIndex) => {
          const optionalOpenKey = `${group.name}:${entryIndex}`;

          const fields = getEntryFields(entry);

          const requiredFields = fields.filter((field) => field.required);

          const optionalFields = fields.filter((field) => !field.required);

          return (
            <div
              key={`${group.name}-${entryIndex}`}
              ref={
                entryIndex === safeEntries.length - 1 ? lastEntryRef : undefined
              }
              className="rounded-xl border border-zinc-200 bg-white p-3 sm:px-3 py-4"
            >
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleEntry(entryIndex)}
                  aria-expanded={!collapsedEntries.has(entryIndex)}
                  aria-controls={`repeatable-${group.name}-${entryIndex}`}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1 text-left transition hover:text-zinc-700"
                >
                  <span className="text-xs font-semibold text-zinc-500">
                    {group.label || "Item"} {entryIndex + 1}
                  </span>
                  {collapsedEntries.has(entryIndex) ? (
                    <ChevronDown
                      size={15}
                      className="shrink-0 text-zinc-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronUp
                      size={15}
                      className="shrink-0 text-zinc-400"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {canRemove && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeEntry(entryIndex)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label={`Remove ${
                      group.label || "item"
                    } ${entryIndex + 1}`}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div
                id={`repeatable-${group.name}-${entryIndex}`}
                className={
                  collapsedEntries.has(entryIndex)
                    ? "hidden"
                    : "mt-4 border-t border-zinc-100 pt-1"
                }
              >
                {pricingGroups.length > 0 && (
                  <div className="space-y-4">
                    {pricingGroups.map((pricingGroup) => {
                      const title = pricingGroup.name
                        ? pricingGroup.name.charAt(0).toUpperCase() +
                          pricingGroup.name.slice(1)
                        : "Options";

                      const required = isRequiredRepeatablePricingGroup(
                        group,
                        pricingGroup.name,
                      );

                      const selectedOptionId =
                        entry?.pricingOptions?.[pricingGroup.name];

                      return (
                        <div key={pricingGroup.key}>
                          <div className="mb-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium text-zinc-900">
                                {title}
                              </p>

                              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-500">
                                {required ? "Required" : "Optional"}
                              </span>
                            </div>

                            <p className="mt-1 text-xs text-zinc-400">
                              Select one
                            </p>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            {pricingGroup.options.map((option) => {
                              const optionSelected =
                                String(selectedOptionId) === String(option._id);

                              const rules = getQuantityRules(service, option);

                              const optionQuantity = optionSelected
                                ? Number(
                                    entry?.pricingQuantities?.[
                                      pricingGroup.name
                                    ] ?? rules.minQuantity,
                                  )
                                : rules.minQuantity;

                              return (
                                <div
                                  key={option._id}
                                  className={`
                                  relative rounded-xl border p-3 sm:p-4
                                  transition-all duration-200
                                  ${
                                    optionSelected
                                      ? "border-zinc-900 bg-zinc-900 "
                                      : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
                                  }
                                `}
                                >
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() =>
                                      onPricingOptionChange(
                                        entryIndex,
                                        pricingGroup.name,
                                        option,
                                      )
                                    }
                                    className="w-full text-left disabled:cursor-not-allowed"
                                  >
                                    <div className="flex items-start gap-3">
                                      <span
                                        className={`
                                        mt-0.5 flex h-5 w-5 shrink-0
                                        items-center justify-center
                                        rounded-full border
                                        ${
                                          optionSelected
                                            ? "border-white bg-white text-zinc-900"
                                            : "border-zinc-300 bg-white"
                                        }
                                      `}
                                      >
                                        {optionSelected && (
                                          <Check size={12} strokeWidth={2.5} />
                                        )}
                                      </span>

                                      <span className="min-w-0 flex-1">
                                        <span
                                          className={`block text-sm font-semibold ${
                                            optionSelected
                                              ? "text-white"
                                              : "text-zinc-900"
                                          }`}
                                        >
                                          {option.name}
                                        </span>

                                        {option.description && (
                                          <span
                                            className={`mt-1 block text-xs leading-5 ${
                                              optionSelected
                                                ? "text-white/50"
                                                : "text-zinc-500"
                                            }`}
                                          >
                                            {option.description}
                                          </span>
                                        )}

                                        <span
                                          className={`mt-1.5 block text-xs font-medium ${
                                            optionSelected
                                              ? "text-white/70"
                                              : "text-zinc-500"
                                          }`}
                                        >
                                          {formatCurrency(option.price)} /{" "}
                                          {option.unit || "unit"}
                                        </span>
                                      </span>
                                    </div>
                                  </button>

                                  {optionSelected && (
                                    <div className="mt-3 border-t border-white/10 pt-3">
                                      <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between">
                                        <div className="min-w-0">
                                          <p className="text-xs font-medium text-white/50">
                                            Quantity
                                          </p>

                                          <p className="mt-0.5 text-xs text-white/35">
                                            Minimum: {rules.minQuantity}
                                          </p>
                                        </div>

                                        <QuantityControl
                                          className="self-start"
                                          quantity={optionQuantity}
                                          minQuantity={rules.minQuantity}
                                          maxQuantity={rules.maxQuantity}
                                          unit={option.unit || "unit"}
                                          dark
                                          onChange={(nextQuantity) =>
                                            onPricingQuantityChange(
                                              entryIndex,
                                              pricingGroup.name,
                                              nextQuantity,
                                            )
                                          }
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {requiredFields.length > 0 && (
                  <div className="mt-4 space-y-4">
                    {requiredFields.map((field) => (
                      <DynamicField
                        key={field.name}
                        field={field}
                        value={entry?.fields?.[field.name]}
                        onChange={(fieldName, value) =>
                          onFieldChange(entryIndex, fieldName, value)
                        }
                        compact
                      />
                    ))}
                  </div>
                )}

                {optionalFields.length > 0 && (
                  <div
                    className={`${
                      requiredFields.length > 0
                        ? "mt-6 border-t border-zinc-100 pt-5"
                        : "mt-5"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleOptionalField(optionalOpenKey)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-left transition hover:border-zinc-300 hover:bg-white"
                    >
                      <div>
                        <p className="text-sm font-medium text-zinc-800">
                          Optional details
                        </p>

                        <p className="mt-0.5 text-xs text-zinc-400">
                          Add any additional information for this{" "}
                          {String(group.label || "item").toLowerCase()}.
                        </p>
                      </div>

                      {openOptionalFields[optionalOpenKey] ? (
                        <ChevronUp
                          size={16}
                          className="shrink-0 text-zinc-400"
                        />
                      ) : (
                        <ChevronDown
                          size={16}
                          className="shrink-0 text-zinc-400"
                        />
                      )}
                    </button>

                    {openOptionalFields[optionalOpenKey] && (
                      <div className="mt-4 space-y-4">
                        {optionalFields.map((field) => (
                          <DynamicField
                            key={field.name}
                            field={field}
                            value={entry?.fields?.[field.name]}
                            onChange={(fieldName, value) =>
                              onFieldChange(entryIndex, fieldName, value)
                            }
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {canAdd && (
        <div className="mt-4 border-t border-zinc-200 pt-4">
          <button
            type="button"
            disabled={disabled}
            onClick={onAdd}
            className="dashboard-action dashboard-action--secondary inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={15} />
            Add Another {group.label || "Item"}
          </button>
        </div>
      )}
    </div>
  );
};
