// New order: turning the picked services into the order sent to the server. Moved verbatim from NewOrder.jsx.
import { cleanInactiveOrderFields } from "../../utils/orderItemState";
import { isGridPostsService, getPricingOptions, getQuantityRules, getRepeatableGroups, getRepeatableGroupPricingGroups, isRepeatableOnlyService, getActiveFieldsForRepeatableEntry, getActiveFieldsForItem, getItemQuantity } from "./pricing";

/*
|--------------------------------------------------------------------------
| New Order
|--------------------------------------------------------------------------
*/

export const buildCleanFormData = (item) => {
  const cleanFormData = {};
  const fields = getActiveFieldsForItem(item);

  if (isGridPostsService(item.service)) {
    cleanFormData.pricingMode = item.formData?.pricingMode || "line";
  }

  for (const field of fields) {
    const value = item.formData?.[field.name];

    if (value !== undefined && value !== null) {
      cleanFormData[field.name] = value;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Repeatable Groups
  |--------------------------------------------------------------------------
  */

  const repeatableGroups = getRepeatableGroups(item.service);

  for (const group of repeatableGroups) {
    const entries = Array.isArray(item.formData?.[group.name])
      ? item.formData[group.name]
      : [];

    if (entries.length > 0) {
      const repeatablePricingGroups = getRepeatableGroupPricingGroups(
        item.service,
        group,
      );

      cleanFormData[group.name] = entries.map((entry) => {
        const cleanEntry = {
          pricingOptions: {},
          pricingQuantities: {},
          fields: {},
        };

        /*
         * Repeatable fields
         */
        const activeFields = getActiveFieldsForRepeatableEntry(
          item.service,
          group,
          entry,
        );

        for (const field of activeFields) {
          const fieldName = String(field?.name || "").trim();

          if (!fieldName) {
            continue;
          }

          const value = entry?.fields?.[fieldName];

          if (value !== undefined && value !== null) {
            cleanEntry.fields[fieldName] = value;
          }
        }

        /*
         * Repeatable pricing selections + quantities
         */
        for (const pricingGroup of repeatablePricingGroups) {
          const selectedOptionId = entry?.pricingOptions?.[pricingGroup.name];

          if (!selectedOptionId) {
            continue;
          }

          cleanEntry.pricingOptions[pricingGroup.name] =
            String(selectedOptionId);

          const option = pricingGroup.options.find(
            (candidate) => String(candidate._id) === String(selectedOptionId),
          );

          const rules = getQuantityRules(item.service, option);

          const rawQuantity = entry?.pricingQuantities?.[pricingGroup.name];

          cleanEntry.pricingQuantities[pricingGroup.name] =
            rawQuantity !== undefined && rawQuantity !== null
              ? Number(rawQuantity)
              : rules.minQuantity;
        }

        return cleanEntry;
      });
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Grouped Pricing
  |--------------------------------------------------------------------------
  */

  if (item.isGroupedPricing && !isRepeatableOnlyService(item.service)) {
    for (const [group, option] of Object.entries(
      item.selectedPricingOptions || {},
    )) {
      if (option) {
        cleanFormData[group] = String(option._id);
      }
    }

    const selectedQuantities = {};

    for (const [group, option] of Object.entries(
      item.selectedPricingOptions || {},
    )) {
      if (!option) {
        continue;
      }

      const rules = getQuantityRules(item.service, option);

      const rawQuantity = item.pricingQuantities?.[group];

      selectedQuantities[group] =
        rawQuantity !== undefined && rawQuantity !== null
          ? Number(rawQuantity)
          : rules.minQuantity;
    }

    cleanFormData.pricingQuantities = selectedQuantities;
  }

  return cleanFormData;
};

export function buildServicesPayload(orderItems) {
  return orderItems.map((item) => ({
    serviceId: item.service._id,
    ...(item.isGroupedPricing
      ? {}
      : {
          pricingOptionId: item.selectedPricingOption?._id || undefined,
        }),
    quantity: item.isGroupedPricing
      ? 1
      : item.selectedPricingOption ||
          item.service?.pricingType === "per_unit" ||
          item.service?.pricingType === "starting_from"
        ? getItemQuantity(item)
        : 1,
    formData: buildCleanFormData(item),
  }));
}

export const reduceOrderItems = (current, update) => cleanInactiveOrderFields(
  typeof update === "function" ? update(current) : update, getPricingOptions, getActiveFieldsForItem,
);

export const getServiceCategory = (service) => {
  const value = String(service?.serviceGroup || service?.category || "Other").trim();
  const normalized = value.toLowerCase();

  if (normalized === "content") return "Content & Ads";
  if (normalized === "seo") return "SEO";
  if (normalized === "development") return "Development";

  return value || "Other";
};
