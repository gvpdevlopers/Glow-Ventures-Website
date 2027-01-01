// New order: pricing, quantities, fields and saved-order helpers. Moved verbatim from NewOrder.jsx.


/*
|--------------------------------------------------------------------------
| Constants / Helpers
|--------------------------------------------------------------------------
*/

export const formatCurrency = (amount) => {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
};

export const isGridPostsService = (service) =>
  String(service?.slug || "").toLowerCase() === "social-media-grid-posts";

export const getGridPricingMode = (service, key) =>
  (Array.isArray(service?.pricingModes) ? service.pricingModes : []).find(
    (mode) => mode.key === (key || "line"),
  ) || null;

export const getSortedItems = (items = []) => {
  return [...items].sort(
    (a, b) => Number(a?.order || 0) - Number(b?.order || 0),
  );
};

export const getPricingOptions = (service) => {
  if (!Array.isArray(service?.pricingOptions)) {
    return [];
  }

  return getSortedItems(
    service.pricingOptions.filter(
      (option) => option && option.isActive !== false,
    ),
  );
};

export const getPricingGroups = (service) => {
  const options = getPricingOptions(service);

  const groups = [];
  const groupMap = new Map();

  options.forEach((option) => {
    const groupName = String(option.group || "").trim();
    const key = groupName || "__ungrouped__";

    if (!groupMap.has(key)) {
      const group = {
        key,
        name: groupName,
        options: [],
      };

      groupMap.set(key, group);
      groups.push(group);
    }

    groupMap.get(key).options.push(option);
  });

  return groups;
};

/**
 * Grid posts are sold per post or per line of posts. Each price keeps its own unit and post
 * count, cheapest first: "₹2,000 per post · ₹6,000 per line (3 posts)". Null without a price.
 */
export const gridModesLabel = (modes, format) => {
  const priced = (Array.isArray(modes) ? modes : []).filter((mode) => Number(mode?.unitPrice) > 0)
    .sort((a, b) => Number(a.unitPrice) - Number(b.unitPrice));
  if (!priced.length) return null;
  return priced.map((mode) => {
    const count = Number(mode.itemsPerUnit) || 1;
    return `${format(mode.unitPrice)} per ${mode.unit || mode.label || "unit"}${count > 1 ? ` (${count} posts)` : ""}`;
  }).join(" · ");
};

/**
 * What a service costs before it is set up, for its card in the list: a fixed price,
 * a price per unit, or "From" the cheapest option. Null when it depends on several
 * choices together, or when no price is set.
 */
export const getPriceHint = (service) => {
  if (!service) return null;
  const unitOf = (unit) => (unit ? ` per ${unit}` : "");
  if (isGridPostsService(service)) return gridModesLabel(service.pricingModes, formatCurrency);
  const groups = getPricingGroups(service);
  if (groups.length > 1 || isRepeatableOnlyService(service)) return service.pricingType === "custom" ? "Price confirmed later" : null;
  const options = getPricingOptions(service).filter((option) => Number(option.price) > 0);
  if (options.length) {
    const cheapest = options.reduce((low, option) => (Number(option.price) < Number(low.price) ? option : low));
    return `${options.length > 1 ? "From " : ""}${formatCurrency(cheapest.price)}${unitOf(cheapest.unit || service.unit)}`;
  }
  const base = Number(service.basePrice || 0);
  if (service.pricingType === "custom") return "Price confirmed later";
  if (base <= 0) return null;
  if (service.pricingType === "per_unit") return `${formatCurrency(base)}${unitOf(service.unit)}`;
  if (service.pricingType === "starting_from") return `From ${formatCurrency(base)}`;
  return formatCurrency(base);
};

export const isGroupedService = (service) => {
  return getPricingOptions(service).some(
    (option) => String(option?.group || "").trim() !== "",
  );
};

export const getQuantityRules = (service, pricingOption) => {
  const minQuantity = Math.max(
    1,
    Number(pricingOption?.minQuantity ?? service?.minQuantity ?? 1),
  );

  const rawMax =
    pricingOption?.maxQuantity ?? service?.maxQuantity ?? undefined;

  const parsedMax =
    rawMax !== undefined && rawMax !== null && rawMax !== ""
      ? Number(rawMax)
      : undefined;

  return {
    minQuantity,
    maxQuantity:
      Number.isFinite(parsedMax) && parsedMax >= minQuantity
        ? parsedMax
        : undefined,
  };
};

export const isEmptyValue = (value) => {
  if (Array.isArray(value)) {
    return value.length === 0;
  }

  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  );
};

export const normalizeFieldType = (field) => {
  if (!field?.type) {
    return "text";
  }

  return String(field.type).toLowerCase();
};

export const getRepeatableGroups = (service) => {
  if (!Array.isArray(service?.repeatableGroups)) {
    return [];
  }

  return getSortedItems(
    service.repeatableGroups.filter(
      (group) => group && group.isActive !== false,
    ),
  );
};

export const getRepeatableGroupRules = (group) => {
  const rawMin = Number(group?.minItems ?? 1);
  const rawMax = Number(group?.maxItems ?? 10);

  const minItems = Number.isFinite(rawMin) ? Math.max(0, rawMin) : 1;

  const maxItems =
    Number.isFinite(rawMax) && rawMax >= Math.max(1, minItems)
      ? rawMax
      : Math.max(10, minItems);

  return {
    minItems,
    maxItems,
  };
};

/*
|--------------------------------------------------------------------------
| Repeatable Group Pricing Helpers
|--------------------------------------------------------------------------
|
| Repeatable groups (e.g. "reels") may declare their own pricingGroups
| (e.g. ["shoot", "drone", "host"]) which reference the same grouped
| pricing options already available on the service via `option.group`.
| Each repeatable entry keeps its own independent selection/quantity for
| every pricing group it exposes.
|
*/

export const getRepeatableGroupPricingGroups = (service, group) => {
  const pricingGroupNames = Array.isArray(group?.pricingGroups)
    ? group.pricingGroups.map((name) => String(name))
    : [];

  if (!pricingGroupNames.length) {
    return [];
  }

  const allowedNames = new Set(pricingGroupNames);

  return getPricingGroups(service).filter((pricingGroup) =>
    allowedNames.has(String(pricingGroup.name)),
  );
};

export const isRepeatableOnlyService = (service) => {
  const repeatableGroups = getRepeatableGroups(service);

  if (!repeatableGroups.length) {
    return false;
  }

  const serviceFields = Array.isArray(service?.fields) ? service.fields : [];
  const repeatablePricingGroupNames = new Set(
    repeatableGroups.flatMap((group) =>
      Array.isArray(group.pricingGroups) ? group.pricingGroups.map(String) : [],
    ),
  );

  return (
    serviceFields.length === 0 &&
    getPricingGroups(service).every((pricingGroup) =>
      repeatablePricingGroupNames.has(pricingGroup.name),
    )
  );
};

export const normalizeRepeatableFieldLabel = (field) =>
  String(field?.label || field?.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export const getActiveFieldsForRepeatableEntry = (service, group, entry) => {
  const fieldMap = new Map();
  const seenLabels = new Set();

  // 1. Common fields defined on the repeatable group
  const groupFields = Array.isArray(group?.fields) ? group.fields : [];

  for (const field of groupFields) {
    const fieldName = String(field?.name || "").trim();

    if (fieldName) {
      fieldMap.set(fieldName, field);
      seenLabels.add(normalizeRepeatableFieldLabel(field));
    }
  }

  // 2. Fields from selected pricing options
  const selectedOptionIds = new Set(
    Object.values(entry?.pricingOptions || {})
      .filter(Boolean)
      .map((id) => String(id)),
  );

  if (selectedOptionIds.size > 0) {
    const pricingGroups = getRepeatableGroupPricingGroups(service, group);

    for (const pricingGroup of pricingGroups) {
      const options = Array.isArray(pricingGroup?.options)
        ? pricingGroup.options
        : [];

      for (const option of options) {
        if (!selectedOptionIds.has(String(option?._id))) {
          continue;
        }

        const optionFields = Array.isArray(option?.fields) ? option.fields : [];

        for (const field of optionFields) {
          const fieldName = String(field?.name || "").trim();
          const normalizedLabel = normalizeRepeatableFieldLabel(field);

          if (
            !fieldName ||
            fieldMap.has(fieldName) ||
            seenLabels.has(normalizedLabel)
          ) {
            continue;
          }

          fieldMap.set(fieldName, field);
          seenLabels.add(normalizedLabel);
        }
      }
    }
  }

  return getSortedItems(Array.from(fieldMap.values()));
};

export const isRequiredRepeatablePricingGroup = (group, pricingGroupName) => {
  const requiredNames = Array.isArray(group?.requiredPricingGroups)
    ? group.requiredPricingGroups.map((name) => String(name))
    : [];

  return requiredNames.includes(String(pricingGroupName));
};

export const getRepeatableEntryPricingTotal = (service, group, entry) => {
  const pricingGroups = getRepeatableGroupPricingGroups(service, group);

  if (!pricingGroups.length) {
    return 0;
  }

  let total = 0;

  for (const pricingGroup of pricingGroups) {
    const selectedOptionId = entry?.pricingOptions?.[pricingGroup.name];

    if (!selectedOptionId) {
      continue;
    }

    const option = pricingGroup.options.find(
      (candidate) => String(candidate._id) === String(selectedOptionId),
    );

    if (!option) {
      continue;
    }

    const rules = getQuantityRules(service, option);

    const rawQuantity = entry?.pricingQuantities?.[pricingGroup.name];

    const quantity =
      rawQuantity !== undefined && rawQuantity !== null
        ? Number(rawQuantity)
        : rules.minQuantity;

    total +=
      Number(option.price || 0) *
      (Number.isFinite(quantity) ? quantity : rules.minQuantity);
  }

  return total;
};

export const createEmptyRepeatableItem = (group) => {
  const item = {
    pricingOptions: {},
    pricingQuantities: {},
    fields: {},
  };

  if (Array.isArray(group?.fields)) {
    group.fields.forEach((field) => {
      const fieldName = String(field?.name || "").trim();

      if (!fieldName) {
        return;
      }

      if (normalizeFieldType(field) === "checkbox") {
        item.fields[fieldName] = [];
      } else {
        item.fields[fieldName] = "";
      }
    });
  }

  return item;
};

export const createInitialRepeatableData = (service) => {
  const data = {};

  getRepeatableGroups(service).forEach((group) => {
    const { minItems } = getRepeatableGroupRules(group);

    if (minItems > 0) {
      data[group.name] = Array.from({ length: minItems }, () =>
        createEmptyRepeatableItem(group),
      );
    }
  });

  return data;
};

export const getActiveFieldsForItem = (item) => {
  if (!item?.service) {
    return [];
  }

  const serviceFields = Array.isArray(item.service.fields)
    ? item.service.fields
    : [];

  const selectedOptions = item.isGroupedPricing
    ? Object.values(item.selectedPricingOptions || {}).filter(Boolean)
    : item.selectedPricingOption
      ? [item.selectedPricingOption]
      : [];

  const fieldMap = new Map();

  for (const field of serviceFields) {
    const fieldName = String(field?.name || "").trim();

    if (fieldName) {
      fieldMap.set(fieldName, field);
    }
  }

  for (const pricingOption of selectedOptions) {
    if (!Array.isArray(pricingOption?.fields)) {
      continue;
    }

    for (const field of pricingOption.fields) {
      const fieldName = String(field?.name || "").trim();

      if (fieldName) {
        fieldMap.set(fieldName, field);
      }
    }
  }

  return getSortedItems(Array.from(fieldMap.values()));
};

export const getFieldValuesPrice = (activeFields, values = {}) => {
  let total = 0;

  for (const field of activeFields) {
    const fieldValue = values?.[field.name];

    if (isEmptyValue(fieldValue)) {
      continue;
    }

    const selectedValues = Array.isArray(fieldValue)
      ? fieldValue
      : [fieldValue];

    for (const selectedValue of selectedValues) {
      const selectedOption = (field.options || []).find(
        (option) => String(option.value) === String(selectedValue),
      );

      if (selectedOption) {
        total += Number(selectedOption.price || 0);
      }
    }

    if (field.includeValueInPrice) {
      const numericValue = Number(fieldValue);

      if (Number.isFinite(numericValue)) {
        total += numericValue;
      }
    }
  }

  return total;
};

export const getSelectedFieldsPrice = (item) =>
  getFieldValuesPrice(getActiveFieldsForItem(item), item.formData);

export const getRepeatableGroupsPrice = (item) => {
  const groups = getRepeatableGroups(item?.service);

  if (!groups.length) {
    return 0;
  }

  let total = 0;

  for (const group of groups) {
    const entries = Array.isArray(item.formData?.[group.name])
      ? item.formData[group.name]
      : [];

    if (!entries.length) {
      continue;
    }

    for (const entry of entries) {
      const activeFields = getActiveFieldsForRepeatableEntry(
        item.service,
        group,
        entry,
      );
      total += getFieldValuesPrice(activeFields, entry?.fields || entry);

      total += getRepeatableEntryPricingTotal(item.service, group, entry);
    }
  }

  return total;
};

export const getItemQuantity = (item) => {
  const quantityOption = item.isGroupedPricing
    ? null
    : item.selectedPricingOption;

  const rules = getQuantityRules(item.service, quantityOption);

  const rawQuantity = Number(item.formData?.quantity || rules.minQuantity);

  if (!Number.isFinite(rawQuantity)) {
    return rules.minQuantity;
  }

  let normalized = Math.floor(rawQuantity);

  normalized = Math.max(rules.minQuantity, normalized);

  if (rules.maxQuantity !== undefined) {
    normalized = Math.min(rules.maxQuantity, normalized);
  }

  return normalized;
};

export const getGroupedOptionQuantity = (item, groupKey, option) => {
  const rules = getQuantityRules(item.service, option);
  const rawQuantity = item.pricingQuantities?.[groupKey];

  const quantity =
    rawQuantity !== undefined && rawQuantity !== null
      ? Number(rawQuantity)
      : rules.minQuantity;

  if (!Number.isFinite(quantity)) {
    return rules.minQuantity;
  }

  let normalized = Math.floor(quantity);

  normalized = Math.max(rules.minQuantity, normalized);

  if (rules.maxQuantity !== undefined) {
    normalized = Math.min(rules.maxQuantity, normalized);
  }

  return normalized;
};

export const getItemEstimate = (item) => {
  if (!item?.service) {
    return 0;
  }

  const selectedFieldsPrice = getSelectedFieldsPrice(item);
  const repeatableGroupsPrice = getRepeatableGroupsPrice(item);

  const selectedOptions = Object.values(
    item.selectedPricingOptions || {},
  ).filter(Boolean);

  if (item.isGroupedPricing) {
    if (selectedOptions.length > 0) {
      return (
        selectedOptions.reduce((total, option) => {
          const groupKey = String(option.group || "").trim() || "__ungrouped__";

          const quantity = getGroupedOptionQuantity(item, groupKey, option);

          return total + Number(option.price || 0) * quantity;
        }, 0) +
        selectedFieldsPrice +
        repeatableGroupsPrice
      );
    }

    return selectedFieldsPrice + repeatableGroupsPrice;
  }

  const quantity = getItemQuantity(item);
  const gridPricingMode = getGridPricingMode(
    item.service,
    item.formData?.pricingMode,
  );

  let basePrice;

  if (item.selectedPricingOption) {
    basePrice = Number(item.selectedPricingOption.price || 0) * quantity;
  } else if (gridPricingMode) {
    basePrice = Number(gridPricingMode.unitPrice || 0) * quantity;
  } else {
    switch (item.service.pricingType) {
      case "fixed":
        basePrice = Number(item.service.basePrice || 0);
        break;

      case "per_unit":
      case "starting_from":
        basePrice = Number(item.service.basePrice || 0) * quantity;
        break;

      case "custom":
        basePrice = 0;
        break;

      default:
        basePrice = Number(item.service.basePrice || 0);
        break;
    }
  }

  return basePrice + selectedFieldsPrice + repeatableGroupsPrice;
};

export const isCustomUnpricedItem = (item) => {
  if (!item?.service) {
    return false;
  }

  if (item.service.pricingType !== "custom") {
    return false;
  }

  if (item.isGroupedPricing) {
    if (isRepeatableOnlyService(item.service)) {
      return getItemEstimate(item) <= 0;
    }

    return (
      Object.values(item.selectedPricingOptions || {}).filter(Boolean)
        .length === 0
    );
  }

  return !item.selectedPricingOption;
};

export const createOrderItem = (service) => {
  const grouped = isGroupedService(service);
  const pricingOptions = getPricingOptions(service);
  const quantityRules = getQuantityRules(service, null);
  const repeatableOnly = isRepeatableOnlyService(service);

  const shouldHaveQuantity =
    !repeatableOnly &&
    (service.pricingType === "per_unit" ||
      service.pricingType === "starting_from" ||
      pricingOptions.length > 0);

  return {
    service,
    isGroupedPricing: grouped,
    selectedPricingOption: null,
    selectedPricingOptions: {},
    pricingQuantities: {},
    formData: {
      ...(shouldHaveQuantity ? { quantity: quantityRules.minQuantity } : {}),
      ...(isGridPostsService(service) ? { pricingMode: "line" } : {}),
      ...createInitialRepeatableData(service),
    },
  };
};

export const asPlainObject = (value) => {
  if (value instanceof Map) {
    return Object.fromEntries(value);
  }

  if (value && typeof value.toObject === "function") {
    return value.toObject();
  }

  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
};

export const getSavedOrderItems = (order) => {
  if (Array.isArray(order?.items) && order.items.length > 0) {
    return order.items;
  }

  return order?.service || order?.serviceSnapshot
    ? [
        {
          service: order.service,
          serviceSnapshot: order.serviceSnapshot,
          quantity: order.quantity,
          formData: order.formData,
        },
      ]
    : [];
};

export const getSavedOptionId = (option) =>
  option?.id || option?._id || option?.optionId || "";

export const restoreOrderItems = (order, activeServices) => {
  const restoredItems = [];
  const issues = [];
  const savedItems = getSavedOrderItems(order);

  const findCurrentService = (savedItem) => {
    const snapshot = savedItem?.serviceSnapshot || {};
    const savedService = savedItem?.service;
    const savedId =
      savedService?._id || savedService || snapshot.serviceId || snapshot.id;
    const savedSlug = snapshot.slug || savedService?.slug;

    if (savedId) return activeServices.find((service) => String(service._id) === String(savedId));
    return (
      activeServices.find(
        (service) => savedId && String(service._id) === String(savedId),
      ) ||
      activeServices.find(
        (service) => savedSlug && service.slug === savedSlug,
      ) ||
      (() => {
        const savedName = snapshot.name || savedService?.name;
        const matches = activeServices.filter(
          (service) => savedName && service.name === savedName,
        );
        return matches.length === 1 ? matches[0] : null;
      })()
    );
  };

  for (const [itemIndex, savedItem] of savedItems.entries()) {
    const service = findCurrentService(savedItem);

    if (!service) {
      issues.push(
        `${savedItem.serviceSnapshot?.name || savedItem.service?.name || `Service ${itemIndex + 1}`} is no longer available for your account and was skipped. Review the remaining configuration.`,
      );
      continue;
    }

    const snapshot = savedItem.serviceSnapshot || {};
    const savedFormData = asPlainObject(savedItem.formData);
    const savedSnapshotOptions = [
      ...(Array.isArray(snapshot.selectedOptions)
        ? snapshot.selectedOptions
        : []),
      ...(Array.isArray(snapshot.pricingOptions)
        ? snapshot.pricingOptions
        : []),
    ];
    const savedSingleOption =
      snapshot.selectedOption || savedSnapshotOptions[0] || null;
    const nextItem = createOrderItem(service);

    if (nextItem.isGroupedPricing) {
      const missingPricingGroups = [];
      const currentGroups = getPricingGroups(service);
      const currentGroupNames = new Set(
        currentGroups.map((group) => group.name),
      );

      const savedGroupNames = new Set([
        ...savedSnapshotOptions
          .map((option) => String(option.group || ""))
          .filter(Boolean),
        ...Object.keys(asPlainObject(savedFormData.pricingQuantities)),
      ]);

      for (const groupName of savedGroupNames) {
        if (!currentGroupNames.has(groupName)) {
          issues.push(
            `${service.name}: the previous ${groupName} option is no longer available and was not restored.`,
          );
        }
      }

      for (const group of currentGroups) {
        const savedOption = savedSnapshotOptions.find(
          (option) => String(option.group || "") === String(group.name),
        );
        const savedOptionId =
          savedFormData[group.name] || getSavedOptionId(savedOption);
        const currentOption = group.options.find(
          (option) => String(option._id) === String(savedOptionId),
        );

        if (currentOption) {
          nextItem.selectedPricingOptions[group.key] = currentOption;
          const rules = getQuantityRules(service, currentOption);
          const rawQuantity =
            asPlainObject(savedFormData.pricingQuantities)[group.name] ??
            savedOption?.quantity ??
            rules.minQuantity;
          const quantity = Number(rawQuantity);

          nextItem.pricingQuantities[group.key] =
            Number.isInteger(quantity) &&
            quantity >= rules.minQuantity &&
            (rules.maxQuantity === undefined || quantity <= rules.maxQuantity)
              ? quantity
              : rules.minQuantity;
          nextItem.formData[group.name] = String(currentOption._id);
        } else if (savedOptionId) {
          missingPricingGroups.push(group.name || group.key);
          issues.push(
            `${service.name}: the previous ${group.name || "pricing"} option is no longer available. Choose a replacement before submitting.`,
          );
        }
      }

      if (missingPricingGroups.length > 0) {
        nextItem._missingPricingGroups = missingPricingGroups;
      }
    } else if (getPricingOptions(service).length > 0) {
      const savedOptionId = getSavedOptionId(savedSingleOption);
      const currentOption = getPricingOptions(service).find(
        (option) => String(option._id) === String(savedOptionId),
      );

      if (currentOption) {
        nextItem.selectedPricingOption = currentOption;
        const rules = getQuantityRules(service, currentOption);
        const rawQuantity = Number(savedItem.quantity || rules.minQuantity);
        nextItem.formData.quantity =
          Number.isInteger(rawQuantity) &&
          rawQuantity >= rules.minQuantity &&
          (rules.maxQuantity === undefined || rawQuantity <= rules.maxQuantity)
            ? rawQuantity
            : rules.minQuantity;
      } else if (savedOptionId || savedItem.amount > 0) {
        nextItem._requiresPricingOption = true;
        issues.push(
          `${service.name}: its previous pricing option could not be restored. Choose a current option before submitting.`,
        );
      }
    } else if (
      service.pricingType === "per_unit" ||
      service.pricingType === "starting_from"
    ) {
      const rules = getQuantityRules(service, null);
      const rawQuantity = Number(savedItem.quantity || rules.minQuantity);
      nextItem.formData.quantity =
        Number.isInteger(rawQuantity) &&
        rawQuantity >= rules.minQuantity &&
        (rules.maxQuantity === undefined || rawQuantity <= rules.maxQuantity)
          ? rawQuantity
          : rules.minQuantity;
    } else if (savedSingleOption || savedSnapshotOptions.length > 0) {
      issues.push(
        `${service.name}: its previous pricing option is no longer available and was not restored.`,
      );
    }

    const savedRepeatableGroups = savedFormData;
    const snapshotRepeatableGroups = Array.isArray(snapshot.repeatableGroups)
      ? snapshot.repeatableGroups
      : [];

    for (const group of getRepeatableGroups(service)) {
      const savedGroupSnapshot = snapshotRepeatableGroups.find(
        (savedGroup) => savedGroup.name === group.name,
      );
      const savedEntries = Array.isArray(savedRepeatableGroups[group.name])
        ? savedRepeatableGroups[group.name]
        : Array.isArray(savedGroupSnapshot?.items)
          ? savedGroupSnapshot.items
          : [];

      if (savedEntries.length === 0) {
        continue;
      }

      const currentPricingGroups = getRepeatableGroupPricingGroups(
        service,
        group,
      );
      const restoredEntries = savedEntries.map((savedEntry, entryIndex) => {
        const savedPricingOptions = asPlainObject(savedEntry?.pricingOptions);
        const savedQuantities = asPlainObject(savedEntry?.pricingQuantities);
        const savedPricingSnapshots = asPlainObject(
          savedEntry?.pricingSnapshots,
        );
        const restoredEntry = createEmptyRepeatableItem(group);
        const missingPricingGroups = [];
        const currentPricingGroupNames = new Set(
          currentPricingGroups.map((pricingGroup) => pricingGroup.name),
        );
        const savedPricingGroupNames = new Set([
          ...Object.entries(savedPricingOptions)
            .filter(([, optionId]) => Boolean(optionId))
            .map(([name]) => name),
          ...Object.entries(savedPricingSnapshots)
            .filter(([, optionSnapshot]) =>
              Boolean(getSavedOptionId(optionSnapshot)),
            )
            .map(([name]) => name),
        ]);

        for (const pricingGroupName of savedPricingGroupNames) {
          if (!currentPricingGroupNames.has(pricingGroupName)) {
            issues.push(
              `${service.name}, ${group.label || group.name} ${entryIndex + 1}: the previous ${pricingGroupName} option is no longer available and was not restored.`,
            );
          }
        }

        for (const pricingGroup of currentPricingGroups) {
          const savedPricingSnapshot = savedPricingSnapshots[pricingGroup.name];
          const savedOptionId =
            savedPricingOptions[pricingGroup.name] ||
            getSavedOptionId(savedPricingSnapshot);
          const currentOption = pricingGroup.options.find(
            (option) => String(option._id) === String(savedOptionId),
          );

          if (currentOption) {
            restoredEntry.pricingOptions[pricingGroup.name] = String(
              currentOption._id,
            );
            const rules = getQuantityRules(service, currentOption);
            const quantity = Number(
              savedQuantities[pricingGroup.name] ??
                savedPricingSnapshot?.quantity ??
                rules.minQuantity,
            );
            restoredEntry.pricingQuantities[pricingGroup.name] =
              Number.isInteger(quantity) &&
              quantity >= rules.minQuantity &&
              (rules.maxQuantity === undefined || quantity <= rules.maxQuantity)
                ? quantity
                : rules.minQuantity;
          } else if (savedOptionId) {
            missingPricingGroups.push(pricingGroup.name);
            issues.push(
              `${service.name}, ${group.label || group.name} ${entryIndex + 1}: the previous ${pricingGroup.name} option is no longer available. Choose a replacement before submitting.`,
            );
          }
        }

        if (missingPricingGroups.length > 0) {
          restoredEntry._missingPricingGroups = missingPricingGroups;
        }

        const savedFields = asPlainObject(savedEntry?.fields);
        const activeFields = getActiveFieldsForRepeatableEntry(
          service,
          group,
          restoredEntry,
        );

        for (const field of activeFields) {
          if (savedFields[field.name] !== undefined) {
            restoredEntry.fields[field.name] = savedFields[field.name];
          }
        }

        return restoredEntry;
      });

      const { minItems, maxItems } = getRepeatableGroupRules(group);
      nextItem.formData[group.name] = restoredEntries
        .slice(0, maxItems)
        .concat(
          Array.from(
            { length: Math.max(0, minItems - restoredEntries.length) },
            () => createEmptyRepeatableItem(group),
          ),
        );

      if (restoredEntries.length > maxItems) {
        issues.push(
          `${service.name}: only the first ${maxItems} ${group.label || "items"} were restored because that is the current limit.`,
        );
      }
    }

    const activeFields = getActiveFieldsForItem(nextItem);
    if (isGridPostsService(service)) {
      nextItem.formData.pricingMode = savedFormData.pricingMode || "line";
    }

    for (const field of activeFields) {
      if (
        savedFormData[field.name] !== undefined &&
        field.name !== "quantity"
      ) {
        nextItem.formData[field.name] = savedFormData[field.name];
      }
    }

    restoredItems.push(nextItem);
  }

  return { items: restoredItems, issues };
};
