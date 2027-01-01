import { useState } from "react";
import { ChevronDown, EyeOff } from "lucide-react";
import { formatRupees } from "../utils/money";
import { gridModesLabel } from "../pages/new-order/pricing";

/*
 * A close stand-in for how a client meets this service on New order: the price line,
 * the options to pick from and the questions they answer. It follows the same rules as
 * the order form (inactive options hidden, fields without a key dropped, an option's
 * field replacing a service field with the same key, everything sorted by order).
 * Nothing in it can be typed into; only the options can be clicked, to see their fields.
 */

const byOrder = (items = []) => items
  .map((item, index) => ({ item, index }))
  .sort((a, b) => (Number(a.item?.order) || 0) - (Number(b.item?.order) || 0) || a.index - b.index)
  .map(({ item }) => item);

const unitOf = (value) => String(value || "").trim() || "unit";

// Grid posts: the same two modes the server prices (server/utils/gridPostPricing.js), from the line price.
const GRID_POSTS_PER_LINE = 3;
const gridModes = (service) => {
  const line = Number(service.basePrice) || 0;
  return [{ unitPrice: line / GRID_POSTS_PER_LINE, unit: "post", itemsPerUnit: 1 }, { unitPrice: line, unit: "line", itemsPerUnit: GRID_POSTS_PER_LINE }];
};

const priceLine = (service, options) => {
  if (String(service.slug || "").toLowerCase() === "social-media-grid-posts") return gridModesLabel(service.pricingModes?.length ? service.pricingModes : gridModes(service), formatRupees) || "Price not set";
  if (service.pricingType === "custom" && options.length === 0) return "Price confirmed later";
  if (options.length > 0) {
    const lowest = Math.min(...options.map((option) => Number(option.price) || 0));
    return `From ${formatRupees(lowest)}`;
  }
  const price = formatRupees(service.basePrice);
  if (service.pricingType === "per_unit") return `${price} per ${unitOf(service.unit)}`;
  if (service.pricingType === "starting_from") return `From ${price}`;
  return price;
};

const quantityLine = (min, max, unit) => {
  const low = Math.max(1, Number(min) || 1);
  const high = Number(max);
  const name = unitOf(unit);
  if (Number.isFinite(high) && high >= low && String(max ?? "").trim() !== "") return low === high ? `${low} (${name})` : `${low} to ${high} (${name})`;
  return low > 1 ? `${low} or more (${name})` : null;
};

const extra = (price) => (Number(price) > 0 ? ` +${formatRupees(price)}` : "");

const activeFields = (service, option) => {
  const map = new Map();
  for (const field of [...(service.fields || []), ...(option?.fields || [])]) {
    const key = String(field?.name || "").trim();
    if (key) map.set(key, field);
  }
  return byOrder([...map.values()]);
};

function PreviewField({ field }) {
  const label = String(field.label || "").trim() || String(field.name || "").trim();
  const placeholder = String(field.placeholder || "").trim();
  const options = (field.options || []).filter((option) => String(option.label || option.value || "").trim());
  let control;
  if (field.type === "radio" || field.type === "checkbox") {
    control = options.length
      ? <ul className="mt-1.5 space-y-1.5">{options.map((option, index) => <li key={option._uiId || index} className="flex items-center gap-2 text-sm text-zinc-700">
          <span aria-hidden="true" className={`size-4 shrink-0 border border-zinc-300 bg-white ${field.type === "radio" ? "rounded-full" : "rounded"}`} />
          {String(option.label || option.value).trim()}<span className="text-zinc-500">{extra(option.price)}</span>
        </li>)}</ul>
      : <p className="mt-1.5 text-xs text-amber-700">No choices added yet.</p>;
  } else if (field.type === "select") {
    control = <div className="svc-preview__input mt-1.5 flex items-center justify-between">
      <span className="truncate text-zinc-400">{placeholder || "Choose…"}</span><ChevronDown size={15} aria-hidden="true" className="shrink-0 text-zinc-400" />
    </div>;
  } else {
    control = <div className={`svc-preview__input mt-1.5 text-zinc-400 ${field.type === "textarea" ? "h-16" : ""}`}>
      {placeholder || (field.type === "date" ? "dd/mm/yyyy" : field.type === "url" ? "https://" : "")}
    </div>;
  }
  return <div>
    <p className="text-sm font-medium text-zinc-800">{label}{field.required && <span className="text-red-600" aria-label="required"> *</span>}</p>
    {control}
    {String(field.helpText || "").trim() && <p className="mt-1 text-xs leading-5 text-zinc-500">{field.helpText}</p>}
    {field.type === "select" && options.length > 0 && <p className="mt-1 text-xs text-zinc-500">Choices: {options.map((option) => `${String(option.label || option.value).trim()}${extra(option.price)}`).join(", ")}</p>}
  </div>;
}

export default function ServiceClientPreview({ service }) {
  const options = byOrder((service.pricingOptions || []).filter((option) => option && option.isActive !== false));
  const [picked, setPicked] = useState(null);
  const chosen = options.find((option) => option._uiId === picked) || null;
  const fields = activeFields(service, chosen);
  const groups = [];
  for (const option of options) {
    const name = String(option.group || "").trim();
    let group = groups.find((entry) => entry.name === name);
    if (!group) { group = { name, items: [] }; groups.push(group); }
    group.items.push(option);
  }
  const quantity = chosen
    ? quantityLine(chosen.minQuantity, chosen.maxQuantity, chosen.unit || service.unit)
    : (service.pricingType === "per_unit" || service.pricingType === "starting_from") ? quantityLine(service.minQuantity, service.maxQuantity, service.unit) : null;
  const hidden = !service.isActive;
  const hiddenFieldCount = options.reduce((total, option) => total + (option.fields?.length || 0), 0) - (chosen?.fields?.length || 0);

  return <div className="svc-preview">
    {hidden && <p className="mb-3 flex items-center gap-2 rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-700"><EyeOff size={14} aria-hidden="true" />Inactive: clients can't order this right now.</p>}
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      {String(service.category || "").trim() && <p className="text-xs font-medium text-zinc-500">{service.category}</p>}
      <div className="mt-0.5 flex items-start justify-between gap-3">
        <p className="min-w-0 text-base font-semibold text-zinc-900 [overflow-wrap:anywhere]">{String(service.name || "").trim() || "Service name"}</p>
        <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-zinc-900">{priceLine(service, options)}</p>
      </div>
      {String(service.description || "").trim() && <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm leading-6 text-zinc-600">{service.description}</p>}
      {quantity && <p className="mt-3 text-xs text-zinc-500">Quantity: {quantity}</p>}

      {groups.map((group) => <div key={group.name || "options"} className="mt-4">
        <p className="text-xs font-medium text-zinc-500">{group.name || "Choose an option"}</p>
        <div className="mt-1.5 space-y-1.5">
          {group.items.map((option) => {
            const selected = option._uiId === picked;
            return <button key={option._uiId} type="button" aria-pressed={selected} onClick={() => setPicked(selected ? null : option._uiId)} className="svc-preview__option">
              <span className="min-w-0 text-left">
                <span className="block truncate text-sm font-medium text-zinc-900">{String(option.name || "").trim() || "Untitled option"}</span>
                {String(option.description || "").trim() && <span className="block text-xs leading-5 text-zinc-500 line-clamp-2">{option.description}</span>}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-zinc-900">{formatRupees(option.price)}{String(option.unit || "").trim() && <span className="text-xs text-zinc-500"> / {option.unit}</span>}</span>
            </button>;
          })}
        </div>
      </div>)}

      <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4">
        {fields.length ? fields.map((field, index) => <PreviewField key={field._uiId || `${field.name}-${index}`} field={field} />)
          : <p className="text-sm text-zinc-500">No questions for the client{options.length && !chosen ? " until they pick an option" : ""}.</p>}
        {!chosen && hiddenFieldCount > 0 && <p className="text-xs text-zinc-500">Pick an option above to see its {hiddenFieldCount === 1 ? "extra question" : `${hiddenFieldCount} extra questions`}.</p>}
      </div>
    </div>
    <p className="mt-2 text-xs leading-5 text-zinc-500">Updates as you edit. Questions without a field name are left out, as on the order form.</p>
  </div>;
}
