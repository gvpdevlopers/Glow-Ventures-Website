import { formatDraftDate, getDraftLabel } from "../utils/draftLabels";
import { ArrowRight, Banknote, CalendarDays, Check, ChevronDown, ChevronUp, CreditCard, History, Info, Landmark, Loader2, Save, Trash2 } from "lucide-react";
import OrderSuccess from "../components/OrderSuccess";
import AdCreditCheckout from "../components/AdCreditCheckout";
import adCreditService from "../services/adCreditService";
import orderService from "../services/orderService";
import draftService from "../services/draftService";
import serviceService from "../services/serviceService";
import packageService from "../services/packageService";
import paymentService from "../services/paymentService";
import OrderActionSection from "../components/OrderActionSection";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { toast } from "sonner";
import { withUndo } from "../utils/undo";
import { useSearchParams } from "react-router-dom";
import { formatCurrency, isGridPostsService, getGridPricingMode, getPricingOptions, getPricingGroups, getPriceHint, getQuantityRules, isEmptyValue, normalizeFieldType, getRepeatableGroups, getRepeatableGroupRules, getRepeatableGroupPricingGroups, isRepeatableOnlyService, getActiveFieldsForRepeatableEntry, isRequiredRepeatablePricingGroup, getRepeatableEntryPricingTotal, createEmptyRepeatableItem, getActiveFieldsForItem, getFieldValuesPrice, getSelectedFieldsPrice, getItemQuantity, getGroupedOptionQuantity, getItemEstimate, isCustomUnpricedItem, createOrderItem, asPlainObject, restoreOrderItems } from "./new-order/pricing";
import { DynamicField, QuantityControl } from "./new-order/fields";
import { PaymentOption, PaymentMethodChip, ChequeOption } from "./new-order/payment";
import { RepeatableGroup } from "./new-order/RepeatableGroup";
import { buildServicesPayload, reduceOrderItems, getServiceCategory } from "./new-order/orderPayload";
import { PackageEntryChoice, PackageCatalogue } from "./new-order/entry";

/* New order runs in three stages. The total and the main button stay in view throughout. */
const STAGES = [
  { key: "choose", label: "Choose services", title: "Choose services", line: "Pick one or more. You add the details next." },
  { key: "brief", label: "Brief and options", title: "Brief and options", line: "Tell us what you need for each service." },
  { key: "review", label: "Review and pay", title: "Review and pay", line: "Check your order, add a coupon and choose how to pay." },
];

// forClient: set when an admin places the order for a client (pages/admin/AdminNewOrder.jsx). The
// checkout then runs as that client; drafts and online payment are left out.
const NewOrder = ({ forClient = null } = {}) => {
  const forAdmin = Boolean(forClient);
  const [services, setServices] = useState([]);
  const serviceGroups = useMemo(() => {
    const groups = new Map();

    services.forEach((service) => {
      const category = getServiceCategory(service);
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(service);
    });

    return Array.from(groups, ([category, groupedServices]) => ({
      category,
      services: groupedServices,
    }));
  }, [services]);
  const [adCreditData, setAdCreditData] = useState(null);
  const [adCreditError, setAdCreditError] = useState("");
  const [selectedAdCredit, setSelectedAdCredit] = useState({
    metaAds: false,
    googleAds: false,
  });
  const [adCreditRefresh, setAdCreditRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    adCreditService
      .getMine()
      .then((data) => {
        if (active) {
          setAdCreditData(data);
          setAdCreditError("");
        }
      })
      .catch((loadError) => {
        if (active)
          setAdCreditError(
            loadError.response?.data?.message || "Unable to load ad credit.",
          );
      });
    return () => {
      active = false;
    };
  }, [adCreditRefresh]);
  const [orderItems, setOrderItems] = useReducer(reduceOrderItems, []);

  const [activeServiceIndex, setActiveServiceIndex] = useState(0);
  const [expandedSummaryServices, setExpandedSummaryServices] = useState(
    () => new Set(),
  );
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const addCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const codes = appliedCouponCode ? appliedCouponCode.split(",") : [];
    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) { toast.error("Enter a valid coupon code."); return; }
    if (codes.includes(code)) { toast.error("This coupon is already added."); return; }
    if (codes.length >= 5) { toast.error("Apply at most five coupons per order."); return; }
    setAppliedCouponCode([...codes, code].join(","));
    setCouponInput("");
    setCouponError("");
  };
  const [couponQuote, setCouponQuote] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [couponErrorRequestKey, setCouponErrorRequestKey] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [chequeType, setChequeType] = useState("");
  const [allowMonthEndPayment, setAllowMonthEndPayment] = useState(false);
  const [paymentPricing, setPaymentPricing] = useState(null);
  const [paymentPricingLoading, setPaymentPricingLoading] = useState(true);
  const [paymentPricingError, setPaymentPricingError] = useState("");

  const [additionalRequirements, setAdditionalRequirements] = useState("");

  const [loadingServices, setLoadingServices] = useState(true);
  const [latestPreviousOrder, setLatestPreviousOrder] = useState(null);
  const [loadingPreviousOrders, setLoadingPreviousOrders] = useState(true);
  const [previousOrdersError, setPreviousOrdersError] = useState("");
  const [repeatOrderIssues, setRepeatOrderIssues] = useState([]);
  const [savedDrafts, setSavedDrafts] = useState([]);
  const [loadingDrafts, setLoadingDrafts] = useState(!forClient);
  const [draftsError, setDraftsError] = useState("");
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftNotice, setDraftNotice] = useState("");
  const [editingDraftId, setEditingDraftId] = useState("");
  const [draftQuote, setDraftQuote] = useState(null);
  const [draftQuoteLoading, setDraftQuoteLoading] = useState(false);
  const [draftQuoteError, setDraftQuoteError] = useState("");
  const [draftQuoteErrorRequestKey, setDraftQuoteErrorRequestKey] =
    useState("");

  const [loadingServiceId, setLoadingServiceId] = useState("");
  const [orderEntryMode, setOrderEntryMode] = useState("");
  const [availablePackages, setAvailablePackages] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [loadingPackages, setLoadingPackages] = useState(false);

  const [error, setError] = useState("");
  const [validationServiceId, setValidationServiceId] = useState("");
  const errorRef = useRef(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);

  const [orderSuccess, setOrderSuccess] = useState(null);

  const [openOptionalFields, setOpenOptionalFields] = useState({});

  const [openServiceIds, setOpenServiceIds] = useState({});
  const draftOperationRef = useRef(false);

  useEffect(() => {
    if (orderEntryMode !== "packages") return;
    let active = true;
    setLoadingPackages(true); // eslint-disable-line react-hooks/set-state-in-effect
    packageService.list()
      .then((data) => { if (active) setAvailablePackages(data.packages || []); })
      .catch((failure) => { if (active) setError(failure.response?.data?.message || "Unable to load packages."); })
      .finally(() => { if (active) setLoadingPackages(false); });
    return () => { active = false; };
  }, [orderEntryMode]);

  const handleChoosePackage = async (item) => {
    try {
      setDraftBusy(true); setError("");
      const loaded = await Promise.all(item.services.map(async (entry) => {
        const response = await serviceService.getServiceById(entry.serviceId);
        const service = response?.service;
        if (!service) throw new Error("A package service is no longer available.");
        const next = createOrderItem(service);
        const formData = { ...(next.formData || {}), ...(entry.formData || {}), quantity: entry.quantity };
        const selectedPricingOptions = {};
        const pricingQuantities = {};
        for (const group of getPricingGroups(service)) {
          const option = group.options.find((candidate) => String(candidate._id) === String(formData[group.name]));
          if (option) { selectedPricingOptions[group.key] = option; pricingQuantities[group.key] = formData.pricingQuantities?.[group.name] ?? option.minQuantity ?? 1; }
        }
        return { ...next, formData, selectedPricingOptions, pricingQuantities, selectedPricingOption: entry.pricingOptionId ? (service.pricingOptions || []).find((option) => String(option._id) === String(entry.pricingOptionId)) || null : next.selectedPricingOption };
      }));
      setOrderItems(loaded); setSelectedPackageId(item._id); setOrderEntryMode("custom"); setActiveServiceIndex(0); setOpenServiceIds(Object.fromEntries(loaded.map((entry) => [String(entry.service._id), true]))); goToStage("brief", { replace: true });
    } catch (failure) { setError(failure.response?.data?.message || failure.message || "Unable to load this package."); }
    finally { setDraftBusy(false); }
  };

  /*
  |--------------------------------------------------------------------------
  | Load Services
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    const loadServices = async () => {
      try {
        setLoadingServices(true);
        setError("");

        const data = await serviceService.getServices();

        const activeServices = Array.isArray(data?.services)
          ? data.services.filter((service) => service?.isActive !== false)
          : [];

        const sortedServices = [...activeServices].sort(
          (a, b) => Number(a?.displayOrder || 0) - Number(b?.displayOrder || 0),
        );

        setServices(sortedServices);
      } catch (loadError) {
        console.error("Failed to load services:", loadError);

        setError(
          loadError.response?.data?.message || "Unable to load services.",
        );
      } finally {
        setLoadingServices(false);
      }
    };

    loadServices();
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadDrafts = async () => {
      if (forAdmin) return;
      try {
        const response = await draftService.listDrafts();
        if (mounted) {
          setSavedDrafts(
            Array.isArray(response?.drafts) ? response.drafts : [],
          );
          setDraftsError("");
        }
      } catch (loadError) {
        console.error("Failed to load saved drafts:", loadError);
        if (mounted) {
          setDraftsError(
            loadError.response?.data?.message ||
              "Saved drafts could not be loaded.",
          );
        }
      } finally {
        if (mounted) {
          setLoadingDrafts(false);
        }
      }
    };

    loadDrafts();
    return () => {
      mounted = false;
    };
  }, [forAdmin]);

  useEffect(() => {
    let mounted = true;

    const loadPaymentPricing = async () => {
      try {
        const response = await orderService.getPaymentPricing();
        const rates = response?.gstRates;

        if (
          !rates ||
          ![
            "cod",
            "online",
            "chequeWithGst",
            "chequeDirectCollection",
            "month_end",
          ].every((key) => Number.isFinite(rates[key]) && rates[key] >= 0)
        ) {
          throw new Error("Payment tax configuration is unavailable.");
        }

        if (mounted) {
          setPaymentPricing(rates);
          setAllowMonthEndPayment(response.allowMonthEndPayment === true);
          setPaymentPricingError("");
        }
      } catch (loadError) {
        console.error("Failed to load payment pricing:", loadError);
        if (mounted) {
          setPaymentPricingError(
            loadError.response?.data?.message ||
              loadError.message ||
              "Unable to load payment tax information.",
          );
        }
      } finally {
        if (mounted) {
          setPaymentPricingLoading(false);
        }
      }
    };

    loadPaymentPricing();
    window.addEventListener("focus", loadPaymentPricing);
    return () => {
      mounted = false;
      window.removeEventListener("focus", loadPaymentPricing);
    };
  }, []);

  useEffect(() => {
    if (!appliedCouponCode) {
      return undefined;
    }

    const requestKey = JSON.stringify({
      code: appliedCouponCode,
      packageId: selectedPackageId,
      orderItems,
      paymentMethod,
      chequeType,
    });
    let cancelled = false;

    const timeoutId = window.setTimeout(async () => {
      setCouponLoading(true);
      setCouponError("");
      setCouponErrorRequestKey("");
      try {
        if (orderItems.length === 0) {
          throw new Error("Select at least one service to use a coupon.");
        }
        const response = await orderService.validateCoupon({
          couponCodes: appliedCouponCode.split(","),
          services: buildServicesPayload(orderItems),
          ...(selectedPackageId ? { packageId: selectedPackageId } : {}),
          paymentMethod,
          ...(paymentMethod === "cheque" ? { chequeType } : {}),
        });
        if (!cancelled) {
          setCouponQuote({ ...response.quote, _requestKey: requestKey });
        }
      } catch (validationError) {
        if (!cancelled) {
          setCouponError(
            validationError.response?.data?.message ||
              "Unable to validate this coupon.",
          );
          setCouponErrorRequestKey(requestKey);
        }
      } finally {
        if (!cancelled) {
          setCouponLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [appliedCouponCode, orderItems, paymentMethod, chequeType, selectedPackageId]);

  useEffect(() => {
    let mounted = true;

    const loadPreviousOrders = async () => {
      try {
        const response = await orderService.getLatestMyOrder();

        if (mounted) {
          setLatestPreviousOrder(response?.order || null);
          setPreviousOrdersError("");
        }
      } catch (loadError) {
        console.error("Failed to load previous orders:", loadError);

        if (mounted) {
          setPreviousOrdersError(
            loadError.response?.data?.message ||
              "Previous orders could not be loaded.",
          );
        }
      } finally {
        if (mounted) {
          setLoadingPreviousOrders(false);
        }
      }
    };

    loadPreviousOrders();

    return () => {
      mounted = false;
    };
  }, []);

  /*
  |--------------------------------------------------------------------------
  | Item Helpers
  |--------------------------------------------------------------------------
  */

  const updateItem = (index, updater) => {
    setOrderItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) {
          return item;
        }

        return typeof updater === "function"
          ? updater(item)
          : { ...item, ...updater };
      }),
    );
  };

  /*
  |--------------------------------------------------------------------------
  | Service Selection
  |--------------------------------------------------------------------------
  */

  const handleToggleService = async (serviceId) => {
    if (!serviceId || submitting || loadingServiceId) {
      return;
    }

    const existingIndex = orderItems.findIndex(
      (item) => String(item?.service?._id) === String(serviceId),
    );

    if (existingIndex >= 0) {
      setOrderItems((current) =>
        current.filter((_, index) => index !== existingIndex),
      );

      setActiveServiceIndex((current) => {
        if (current > existingIndex) {
          return current - 1;
        }

        if (current === existingIndex && current >= orderItems.length - 1) {
          return Math.max(0, current - 1);
        }

        return current;
      });

      setOpenServiceIds((current) => {
        const next = { ...current };
        delete next[serviceId];
        return next;
      });

      setError("");
      return;
    }

    try {
      setLoadingServiceId(serviceId);
      setError("");

      const data = await serviceService.getServiceById(serviceId);

      const service = data?.service;

      if (!service) {
        throw new Error("Selected service could not be loaded.");
      }

      const nextItem = createOrderItem(service);

      setOrderItems((current) => {
        const next = [...current, nextItem];

        setActiveServiceIndex(next.length - 1);

        return next;
      });

      setOpenServiceIds((current) => ({
        ...current,
        [serviceId]: true,
      }));
    } catch (loadError) {
      console.error("Failed to load service:", loadError);

      setError(
        loadError.response?.data?.message ||
          loadError.message ||
          "Unable to load selected service.",
      );
    } finally {
      setLoadingServiceId("");
    }
  };

  const handleServiceNameClick = (serviceId) => {
    const existingIndex = orderItems.findIndex(
      (item) => String(item?.service?._id) === String(serviceId),
    );

    if (existingIndex < 0) {
      return;
    }

    setOpenServiceIds((current) => ({
      ...current,
      [serviceId]: !current[serviceId],
    }));

    setActiveServiceIndex(existingIndex);
  };

  const handleRepeatPreviousOrder = async (previousOrder) => {
    if (draftOperationRef.current || submitting || loadingServices) return;
    draftOperationRef.current = true;
    setDraftBusy(true);
    let currentServices;
    try {
      const response = await serviceService.getServices();
      currentServices = response.services || [];
      setServices(currentServices);
      const restored = restoreOrderItems(previousOrder, currentServices);

      setEditingDraftId("");
      setSelectedPackageId(previousOrder.packageSnapshot?.packageId ? String(previousOrder.packageSnapshot.packageId) : "");
      setOrderEntryMode("custom");
      setDraftQuote(null);
      setDraftQuoteError("");
      setCouponInput("");
      setAppliedCouponCode("");
      setDraftNotice("");
      setAdditionalRequirements(previousOrder.additionalRequirements || "");
      setActiveServiceIndex(0);
      setOpenServiceIds({});
      setError("");

      if (restored.items.length === 0) {
        setOrderItems([]);
        setRepeatOrderIssues(
          restored.issues.length > 0
            ? restored.issues
            : ["No active services from this order could be restored."],
        );
        return;
      }

      setOrderItems(restored.items);
      setActiveServiceIndex(0);
      setOpenServiceIds(
        Object.fromEntries(
          restored.items.map((item) => [String(item.service._id), true]),
        ),
      );
      setRepeatOrderIssues(restored.issues);
      goToStage("brief", { replace: true });
    } catch (failure) {
      setError(failure.response?.data?.message || "Unable to check current service access. Please try again.");
    } finally {
      draftOperationRef.current = false;
      setDraftBusy(false);
    }
  };

  /* "Order again" links here as /dashboard/new-order?repeat=<order id>: once services load, that
     order's services and answers are copied into a new order, then the address is cleaned up. */
  const [searchParams, setSearchParams] = useSearchParams();
  const repeatId = searchParams.get("repeat");

  /* The stage lives in the address (?step=brief), so the browser's Back button steps back a stage. */
  const requestedStage = searchParams.get("step");
  const stage = orderItems.length && STAGES.some((entry) => entry.key === requestedStage) ? requestedStage : "choose";
  const stageIndex = STAGES.findIndex((entry) => entry.key === stage);
  const stageHeadingRef = useRef(null);
  const goToStage = (next, { replace = false, focus = true } = {}) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      if (next === "choose") params.delete("step"); else params.set("step", next);
      return params;
    }, { replace });
    if (!focus) return;
    requestAnimationFrame(() => {
      const heading = stageHeadingRef.current;
      if (!heading) return;
      heading.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      heading.focus({ preventScroll: true });
    });
  };
  /* The first service whose brief is incomplete, said the way Place order says it. */
  const briefProblem = () => {
    if (repeatOrderIssues.length) return { message: "Review the service changes and confirm the remaining configuration before you continue." };
    for (let index = 0; index < orderItems.length; index += 1) {
      const itemError = validateOrderItem(orderItems[index]);
      if (itemError) return { index, message: `${orderItems[index].service?.name || "Service"}: ${itemError}` };
    }
    return null;
  };
  const showBriefProblem = (problem) => {
    if (problem.index !== undefined) {
      const serviceId = orderItems[problem.index]?.service?._id;
      setActiveServiceIndex(problem.index);
      setValidationServiceId(serviceId || "");
      if (serviceId) setOpenServiceIds((current) => ({ ...current, [serviceId]: true }));
    }
    setError(problem.message);
  };
  /* Moving forward checks what the stages in between need; moving back never asks. */
  const goForwardTo = (target) => {
    const targetIndex = STAGES.findIndex((entry) => entry.key === target);
    if (targetIndex <= stageIndex) { goToStage(target); return; }
    setError("");
    setValidationServiceId("");
    if (!orderItems.length) { setError("Choose at least one service to continue."); return; }
    if (loadingServiceId) return;
    if (stage === "choose") setOpenServiceIds(Object.fromEntries(orderItems.map((item) => [String(item.service._id), true])));
    if (targetIndex === 2) {
      const problem = briefProblem();
      if (problem) {
        if (stage !== "brief") goToStage("brief", { focus: false });
        showBriefProblem(problem);
        return;
      }
    }
    goToStage(target);
  };
  const nextStage = STAGES[stageIndex + 1];
  const repeatHandledRef = useRef("");
  useEffect(() => {
    if (!repeatId || loadingServices || repeatHandledRef.current === repeatId) return;
    repeatHandledRef.current = repeatId;
    orderService.getOrderById(repeatId)
      .then((response) => {
        if (response?.order) {
          toast(`Starting a new order from ${response.order.orderNumber || "your past order"}. Check the details before placing it.`);
          return handleRepeatPreviousOrder(response.order);
        }
        toast.error("That order could not be found.");
        return undefined;
      })
      .catch((failure) => toast.error(failure.response?.data?.message || failure.message || "That order could not be opened."))
      .finally(() => setSearchParams((current) => { const next = new URLSearchParams(current); next.delete("repeat"); return next; }, { replace: true }));
    // Runs once per order id; the handler reads current state when it runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repeatId, loadingServices]);

  const restoreDraft = (draft, services, accessIssues = []) => {
    const draftItems = (draft.services || []).map((savedItem) => {
      const service = services.find(
        (candidate) => String(candidate._id) === String(savedItem.serviceId),
      );
      const option = service
        ? getPricingOptions(service).find(
            (candidate) =>
              String(candidate._id) === String(savedItem.pricingOptionId || ""),
          )
        : null;
      const selectedOptionSnapshot = option
        ? {
            id: option._id,
            name: option.name,
            price: option.price,
            unit: option.unit,
            group: option.group || "",
            quantity: savedItem.quantity || 1,
          }
        : null;

      return {
        service: savedItem.serviceId,
        serviceSnapshot: {
          serviceId: savedItem.serviceId,
          slug: service?.slug || "",
          name: service?.name || savedItem.serviceId,
          selectedOption: selectedOptionSnapshot,
          selectedOptions: selectedOptionSnapshot
            ? [selectedOptionSnapshot]
            : [],
        },
        quantity: savedItem.quantity || 1,
        formData: asPlainObject(savedItem.formData),
      };
    });

    const restored = restoreOrderItems({ items: draftItems }, services);
    restored.issues.push(...accessIssues.map((issue) => issue.message));
    setAdditionalRequirements(draft.additionalRequirements || "");
    setCouponInput("");
    setAppliedCouponCode(draft.couponCodes?.length ? draft.couponCodes.join(",") : draft.couponCode || "");
    setPaymentMethod("cod");
    setChequeType("");
    setEditingDraftId(String(draft._id));
    setSelectedPackageId(draft.packageId ? String(draft.packageId) : "");
    setOrderEntryMode("custom");
    setDraftQuote(null);
    setDraftQuoteError("");
    setRepeatOrderIssues(restored.issues);
    setDraftNotice("");
    setError("");
    setActiveServiceIndex(0);
    setOpenServiceIds({});
    if (restored.items.length === 0) {
      setOrderItems([]);
      setRepeatOrderIssues(
        restored.issues.length > 0
          ? restored.issues
          : ["No active services from this draft could be restored."],
      );
      return false;
    }

    setOrderItems(restored.items);
    setActiveServiceIndex(0);
    setOpenServiceIds(
      Object.fromEntries(
        restored.items.map((item) => [String(item.service._id), true]),
      ),
    );
    goToStage("brief", { replace: true });
    return true;
  };

  const handleOpenDraft = async (draftId) => {
    if (draftOperationRef.current || submitting || loadingServices) {
      return;
    }

    draftOperationRef.current = true;
    setDraftBusy(true);
    setDraftsError("");
    try {
      const response = await draftService.getDraft(draftId);
      const catalogue = await serviceService.getServices();
      const currentServices = catalogue.services || [];
      setServices(currentServices);
      restoreDraft(response.draft, currentServices, response.accessIssues || []);
    } catch (openError) {
      setDraftsError(
        openError.response?.data?.message || "Unable to open this draft.",
      );
    } finally {
      draftOperationRef.current = false;
      setDraftBusy(false);
    }
  };

  // The draft leaves the list at once; it is deleted when the Undo toast closes.
  const handleDeleteDraft = (draftId) => {
    if (draftOperationRef.current || submitting) return;
    const index = savedDrafts.findIndex((draft) => String(draft._id) === String(draftId));
    if (index < 0) return;
    const removed = savedDrafts[index];
    setDraftsError("");
    setDraftNotice("");
    setSavedDrafts((current) => current.filter((draft) => String(draft._id) !== String(draftId)));
    if (String(editingDraftId) === String(draftId)) {
      setEditingDraftId("");
      setDraftQuote(null);
    }
    withUndo({
      message: "Draft deleted.",
      commit: () => draftService.deleteDraft(draftId),
      undo: () => setSavedDrafts((current) => (current.some((draft) => String(draft._id) === String(draftId))
        ? current : [...current.slice(0, index), removed, ...current.slice(index)])),
      failed: (deleteError) => deleteError.response?.data?.message || "Unable to delete this draft.",
    });
  };

  const handleSaveDraft = async () => {
    if (repeatOrderIssues.length) { setError("Review the service changes and confirm the remaining configuration before saving."); return; }
    if (draftOperationRef.current || submitting || !orderItems.length) {
      return;
    }

    draftOperationRef.current = true;
    setDraftBusy(true);
    setDraftNotice("");
    setDraftsError("");
    try {
      const payload = {
        title: `Draft ${new Date().toLocaleDateString("en-IN")}`,
        services: buildServicesPayload(orderItems),
        ...(selectedPackageId ? { packageId: selectedPackageId } : {}),
        additionalRequirements: additionalRequirements.trim(),
        couponCodes: appliedCouponCode ? appliedCouponCode.split(",") : [],
      };
      const response = editingDraftId
        ? await draftService.updateDraft(editingDraftId, payload)
        : await draftService.createDraft(payload);
      const updated = await draftService.listDrafts();
      setSavedDrafts(Array.isArray(updated?.drafts) ? updated.drafts : []);
      setEditingDraftId(String(response.draft._id));
      setDraftQuote(null);
      setDraftQuoteError("");
      setDraftNotice(response.message || "Draft saved.");
    } catch (saveError) {
      setDraftsError(
        saveError.response?.data?.message || "Unable to save this draft.",
      );
    } finally {
      draftOperationRef.current = false;
      setDraftBusy(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Pricing
  |--------------------------------------------------------------------------
  */

  const handlePricingOptionChange = (itemIndex, option) => {
    updateItem(itemIndex, (current) => {
      const rules = getQuantityRules(current.service, option);

      return {
        ...current,
        selectedPricingOption: option,
        _requiresPricingOption: false,
        formData: {
          ...(current.formData || {}),
          quantity: rules.minQuantity,
        },
      };
    });

    setError("");
  };

  const handleGroupedPricingOptionChange = (itemIndex, group, option) => {
    updateItem(itemIndex, (current) => {
      const currentSelected = current.selectedPricingOptions?.[group] || null;

      const isDeselecting = currentSelected?._id === option?._id;

      const nextSelected = isDeselecting ? null : option;

      const nextSelectedOptions = {
        ...(current.selectedPricingOptions || {}),
        [group]: nextSelected,
      };

      const nextQuantities = {
        ...(current.pricingQuantities || {}),
      };

      const nextFormData = {
        ...(current.formData || {}),
      };

      if (nextSelected) {
        const rules = getQuantityRules(current.service, nextSelected);

        nextQuantities[group] = rules.minQuantity;
        nextFormData[group] = String(nextSelected._id);
      } else {
        delete nextQuantities[group];
        delete nextFormData[group];
      }

      return {
        ...current,
        selectedPricingOptions: nextSelectedOptions,
        _missingPricingGroups: (current._missingPricingGroups || []).filter(
          (name) => name !== group,
        ),
        pricingQuantities: nextQuantities,
        formData: nextFormData,
      };
    });

    setError("");
  };

  const handleGroupedQuantityChange = (itemIndex, group, nextQuantity) => {
    updateItem(itemIndex, (current) => {
      const option = current.selectedPricingOptions?.[group];

      if (!option) {
        return current;
      }

      const rules = getQuantityRules(current.service, option);

      let normalized = Number(nextQuantity);

      if (!Number.isFinite(normalized)) {
        normalized = rules.minQuantity;
      }

      normalized = Math.floor(normalized);
      normalized = Math.max(rules.minQuantity, normalized);

      if (rules.maxQuantity !== undefined) {
        normalized = Math.min(rules.maxQuantity, normalized);
      }

      return {
        ...current,
        pricingQuantities: {
          ...(current.pricingQuantities || {}),
          [group]: normalized,
        },
      };
    });

    setError("");
  };

  /*
  |--------------------------------------------------------------------------
  | Normal Field Changes
  |--------------------------------------------------------------------------
  */

  const handleFieldChange = (itemIndex, fieldName, value) => {
    updateItem(itemIndex, (current) => ({
      ...current,
      formData: {
        ...(current.formData || {}),
        [fieldName]: value,
      },
    }));

    setError("");
  };

  /*
  |--------------------------------------------------------------------------
  | Repeatable Groups
  |--------------------------------------------------------------------------
  */

  const handleRepeatableAdd = (itemIndex, group) => {
    updateItem(itemIndex, (current) => {
      const currentEntries = Array.isArray(current.formData?.[group.name])
        ? current.formData[group.name]
        : [];

      const { maxItems } = getRepeatableGroupRules(group);

      if (currentEntries.length >= maxItems) {
        return current;
      }

      return {
        ...current,
        formData: {
          ...(current.formData || {}),
          [group.name]: [...currentEntries, createEmptyRepeatableItem(group)],
        },
      };
    });

    setError("");
  };

  const handleRepeatableRemove = (itemIndex, group, entryIndex) => {
    updateItem(itemIndex, (current) => {
      const currentEntries = Array.isArray(current.formData?.[group.name])
        ? current.formData[group.name]
        : [];

      const { minItems } = getRepeatableGroupRules(group);

      if (currentEntries.length <= minItems) {
        return current;
      }

      return {
        ...current,
        formData: {
          ...(current.formData || {}),
          [group.name]: currentEntries.filter(
            (_, index) => index !== entryIndex,
          ),
        },
      };
    });

    setError("");
  };

  const handleRepeatableFieldChange = (
    itemIndex,
    group,
    entryIndex,
    fieldName,
    value,
  ) => {
    updateItem(itemIndex, (current) => {
      const currentEntries = Array.isArray(current.formData?.[group.name])
        ? current.formData[group.name]
        : [];

      const nextEntries = currentEntries.map((entry, index) =>
        index === entryIndex
          ? {
              ...(entry || {}),
              fields: {
                ...(entry?.fields || {}),
                [fieldName]: value,
              },
            }
          : entry,
      );

      return {
        ...current,
        formData: {
          ...(current.formData || {}),
          [group.name]: nextEntries,
        },
      };
    });

    setError("");
  };

  const handleRepeatableEntryPricingOptionChange = (
    itemIndex,
    group,
    entryIndex,
    pricingGroupName,
    option,
  ) => {
    updateItem(itemIndex, (current) => {
      const currentEntries = Array.isArray(current.formData?.[group.name])
        ? current.formData[group.name]
        : [];

      const existingEntry =
        currentEntries[entryIndex] || createEmptyRepeatableItem(group);

      const currentSelectedId =
        existingEntry?.pricingOptions?.[pricingGroupName];

      const isDeselecting = String(currentSelectedId) === String(option?._id);

      const nextEntry = {
        ...existingEntry,
        _missingPricingGroups: (
          existingEntry._missingPricingGroups || []
        ).filter((name) => name !== pricingGroupName),

        pricingOptions: {
          ...(existingEntry.pricingOptions || {}),
        },

        pricingQuantities: {
          ...(existingEntry.pricingQuantities || {}),
        },

        fields: {
          ...(existingEntry.fields || {}),
        },
      };

      if (isDeselecting) {
        delete nextEntry.pricingOptions[pricingGroupName];
        delete nextEntry.pricingQuantities[pricingGroupName];
      } else {
        nextEntry.pricingOptions[pricingGroupName] = String(option._id);

        const rules = getQuantityRules(current.service, option);

        nextEntry.pricingQuantities[pricingGroupName] = rules.minQuantity;
      }

      const activeFields = getActiveFieldsForRepeatableEntry(
        current.service,
        group,
        nextEntry,
      );
      const activeFieldNames = new Set(
        activeFields.map((field) => String(field.name)),
      );

      Object.keys(nextEntry.fields).forEach((fieldName) => {
        if (!activeFieldNames.has(fieldName)) {
          delete nextEntry.fields[fieldName];
        }
      });

      activeFields.forEach((field) => {
        if (!(field.name in nextEntry.fields)) {
          nextEntry.fields[field.name] =
            normalizeFieldType(field) === "checkbox" ? [] : "";
        }
      });

      const nextEntries = currentEntries.map((entry, index) =>
        index === entryIndex ? nextEntry : entry,
      );

      return {
        ...current,
        formData: {
          ...(current.formData || {}),
          [group.name]: nextEntries,
        },
      };
    });

    setError("");
  };

  const handleRepeatableEntryPricingQuantityChange = (
    itemIndex,
    group,
    entryIndex,
    pricingGroupName,
    nextQuantity,
  ) => {
    updateItem(itemIndex, (current) => {
      const currentEntries = Array.isArray(current.formData?.[group.name])
        ? current.formData[group.name]
        : [];

      const existingEntry = currentEntries[entryIndex];

      if (!existingEntry) {
        return current;
      }

      const selectedOptionId =
        existingEntry?.pricingOptions?.[pricingGroupName];

      if (!selectedOptionId) {
        return current;
      }

      const pricingGroups = getRepeatableGroupPricingGroups(
        current.service,
        group,
      );

      const pricingGroup = pricingGroups.find(
        (candidate) => candidate.name === pricingGroupName,
      );

      const option = pricingGroup?.options.find(
        (candidate) => String(candidate._id) === String(selectedOptionId),
      );

      if (!option) {
        return current;
      }

      const rules = getQuantityRules(current.service, option);

      let normalized = Number(nextQuantity);

      if (!Number.isFinite(normalized)) {
        normalized = rules.minQuantity;
      }

      normalized = Math.floor(normalized);
      normalized = Math.max(rules.minQuantity, normalized);

      if (rules.maxQuantity !== undefined) {
        normalized = Math.min(rules.maxQuantity, normalized);
      }

      const nextEntry = {
        ...existingEntry,

        pricingOptions: {
          ...(existingEntry.pricingOptions || {}),
        },

        pricingQuantities: {
          ...(existingEntry.pricingQuantities || {}),
          [pricingGroupName]: normalized,
        },

        fields: {
          ...(existingEntry.fields || {}),
        },
      };

      const nextEntries = currentEntries.map((entry, index) =>
        index === entryIndex ? nextEntry : entry,
      );

      return {
        ...current,
        formData: {
          ...(current.formData || {}),
          [group.name]: nextEntries,
        },
      };
    });

    setError("");
  };

  const toggleOptionalField = (key) => {
    setOpenOptionalFields((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  /*
  |--------------------------------------------------------------------------
  | Quantity
  |--------------------------------------------------------------------------
  */

  const getQuantityInfo = (item) => {
    if (!item || item.isGroupedPricing) {
      return {
        hasQuantity: false,
        quantity: 1,
        rules: getQuantityRules(item?.service, null),
        unit: item?.service?.unit,
      };
    }

    const selectedPricingOption = item.selectedPricingOption || null;

    const rules = getQuantityRules(item.service, selectedPricingOption);

    const hasQuantity = Boolean(
      selectedPricingOption ||
      item.service?.pricingType === "per_unit" ||
      item.service?.pricingType === "starting_from",
    );

    return {
      hasQuantity,
      quantity: getItemQuantity(item),
      rules,
      unit:
        selectedPricingOption?.unit ||
        getGridPricingMode(item.service, item.formData?.pricingMode)?.unit ||
        item.service?.unit,
    };
  };

  /*
  |--------------------------------------------------------------------------
  | Active Fields / Cleanup
  |--------------------------------------------------------------------------
  */

  /*
  |--------------------------------------------------------------------------
  | Totals
  |--------------------------------------------------------------------------
  */

  const itemEstimates = useMemo(
    () => orderItems.map((item) => getItemEstimate(item)),
    [orderItems],
  );

  const subtotal = useMemo(
    () =>
      itemEstimates.reduce((total, amount) => total + Number(amount || 0), 0),
    [itemEstimates],
  );

  const hasCustomUnpricedService = useMemo(
    () => orderItems.some((item) => isCustomUnpricedItem(item)),
    [orderItems],
  );

  const gstRate = useMemo(() => {
    if (paymentMethod === "cod") {
      return paymentPricing?.cod ?? 0;
    }

    if (!paymentPricing) {
      return null;
    }

    if (paymentMethod === "month_end") return paymentPricing.month_end;

    if (paymentMethod === "online") {
      return paymentPricing.online;
    }

    if (paymentMethod === "cheque") {
      return chequeType === "with_gst"
        ? paymentPricing.chequeWithGst
        : chequeType === "direct_collection"
          ? paymentPricing.chequeDirectCollection
          : null;
    }

    return null;
  }, [paymentPricing, paymentMethod, chequeType]);

  const adSpendBudgets = useMemo(() => {
    const budgets = { metaAds: 0, googleAds: 0 };
    for (const item of orderItems) {
      if (item.service?.slug !== "ads") continue;
      const fields = getActiveFieldsForItem(item);
      for (const platform of ["metaAds", "googleAds"]) {
        const name = `${platform}AdSpendAmount`;
        if (!fields.some((field) => field.name === name)) continue;
        const value = Number(item.formData?.[name] || 0);
        if (Number.isFinite(value) && value > 0)
          budgets[platform] += Math.round(value * 100) / 100;
      }
    }
    return budgets;
  }, [orderItems]);
  const appliedAdCredit = Object.fromEntries(
    ["metaAds", "googleAds"].map((platform) => [
      platform,
      selectedAdCredit[platform] && !adCreditError
        ? Math.min(
            adSpendBudgets[platform],
            Number(adCreditData?.available?.[platform] || 0),
            selectedAdCredit[platform] === true ? Infinity : Math.max(0, Number(selectedAdCredit[platform]) || 0),
          )
        : 0,
    ]),
  );
  const adCreditTotal = Number(
    (appliedAdCredit.metaAds + appliedAdCredit.googleAds).toFixed(2),
  );

  const renderAdCreditForField = (field, service) => {
    if (service?.slug !== "ads") return null;
    const platform =
      field.name === "metaAdsAdSpendAmount"
        ? "metaAds"
        : field.name === "googleAdsAdSpendAmount"
          ? "googleAds"
          : null;
    if (!platform) return null;
    return (
      <AdCreditCheckout
        platform={platform}
        data={adCreditData}
        error={adCreditError}
        budgets={adSpendBudgets}
        selected={selectedAdCredit}
        onSelect={setSelectedAdCredit}
        disabled={submitting}
        onRefresh={() => setAdCreditRefresh((current) => current + 1)}
      />
    );
  };

  const currentCouponRequestKey = appliedCouponCode
    ? JSON.stringify({
        code: appliedCouponCode,
        packageId: selectedPackageId,
        orderItems,
        paymentMethod,
        chequeType,
      })
    : "";
  const currentCouponQuote =
    couponQuote?._requestKey === currentCouponRequestKey ? couponQuote : null;
  const currentCouponError =
    couponErrorRequestKey === currentCouponRequestKey ? couponError : "";
  const hasCurrentCouponQuote = Boolean(currentCouponQuote);
  const couponDiscountTotal = Number(currentCouponQuote?.discountTotal || 0);
  const subtotalBeforeAdCredit = currentCouponQuote
    ? Number(currentCouponQuote.taxableSubtotal || 0)
    : Math.max(0, subtotal - couponDiscountTotal);
  const taxableSubtotal = Math.max(
    0,
    Number((subtotalBeforeAdCredit - adCreditTotal).toFixed(2)),
  );
  const currentCouponLoading =
    couponLoading ||
    Boolean(appliedCouponCode && !currentCouponQuote && !currentCouponError);

  const gstAmount = useMemo(
    () =>
      hasCurrentCouponQuote && adCreditTotal === 0
        ? Number(currentCouponQuote.gstAmount || 0)
        : gstRate === null
          ? 0
          : Number(((taxableSubtotal * gstRate) / 100).toFixed(2)),
    [
      currentCouponQuote,
      gstRate,
      hasCurrentCouponQuote,
      taxableSubtotal,
      adCreditTotal,
    ],
  );

  const estimatedTotal =
    hasCurrentCouponQuote && adCreditTotal === 0
      ? Number(currentCouponQuote.finalTotal)
      : gstRate === null
        ? null
        : taxableSubtotal + gstAmount;

  const selectPaymentMethod = (method) => {
    if (
      !["cod", "online", "cheque", "month_end"].includes(method) ||
      (method === "month_end" && !allowMonthEndPayment) ||
      (method === "online" && forAdmin)
    )
      return;
    setPaymentMethod(method);
    if (method !== "cheque") {
      setChequeType("");
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Validation
  |--------------------------------------------------------------------------
  */

  const validateFields = (item) => {
    const validationErrors = {};
    const fields = getActiveFieldsForItem(item);

    for (const field of fields) {
      const value = item.formData?.[field.name];
      const type = normalizeFieldType(field);

      if (field.required && isEmptyValue(value)) {
        validationErrors[field.name] = `${field.label} is required.`;
        continue;
      }

      if (isEmptyValue(value)) {
        continue;
      }

      if (type === "checkbox") {
        const selectedValues = Array.isArray(value) ? value : [value];

        const allowedValues = (field.options || []).map((option) =>
          String(option.value),
        );

        const invalidValue = selectedValues.some(
          (selectedValue) => !allowedValues.includes(String(selectedValue)),
        );

        if (invalidValue) {
          validationErrors[field.name] =
            `${field.label} has an invalid selection.`;
        }

        continue;
      }

      if (type === "radio" || type === "select") {
        const allowedValues = (field.options || []).map((option) =>
          String(option.value),
        );

        if (!allowedValues.includes(String(value))) {
          validationErrors[field.name] =
            `${field.label} has an invalid selection.`;
        }

        continue;
      }

      if (type === "number") {
        const numberValue = Number(value);

        if (!Number.isFinite(numberValue)) {
          validationErrors[field.name] =
            `${field.label} must be a valid number.`;
          continue;
        }

        if (
          field.min !== undefined &&
          field.min !== null &&
          numberValue < Number(field.min)
        ) {
          validationErrors[field.name] =
            `${field.label} must be at least ${field.min}.`;
        }

        if (
          field.max !== undefined &&
          field.max !== null &&
          numberValue > Number(field.max)
        ) {
          validationErrors[field.name] =
            `${field.label} must be at most ${field.max}.`;
        }

        if (field.step !== undefined && Number(field.step) > 0) {
          const remainder = numberValue % Number(field.step);

          if (Math.abs(remainder) > 0.000001) {
            validationErrors[field.name] =
              `${field.label} must use increments of ${field.step}.`;
          }
        }

        continue;
      }

      if (type === "url") {
        try {
          const url = new URL(String(value));

          if (!["http:", "https:"].includes(url.protocol)) {
            validationErrors[field.name] =
              `${field.label} must be a valid URL.`;
          }
        } catch {
          validationErrors[field.name] = `${field.label} must be a valid URL.`;
        }

        continue;
      }

      if (type === "date") {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
          validationErrors[field.name] = `${field.label} must be a valid date.`;
        }
      }
    }

    return validationErrors;
  };

  const validateRepeatableGroups = (item) => {
    const groups = getRepeatableGroups(item?.service);

    for (const group of groups) {
      const entries = Array.isArray(item.formData?.[group.name])
        ? item.formData[group.name]
        : [];

      const { minItems, maxItems } = getRepeatableGroupRules(group);

      if (entries.length < minItems) {
        return `${group.label || group.name} requires at least ${minItems} ${
          minItems === 1 ? "item" : "items"
        }.`;
      }

      if (entries.length > maxItems) {
        return `${group.label || group.name} allows a maximum of ${maxItems} ${
          maxItems === 1 ? "item" : "items"
        }.`;
      }

      const repeatablePricingGroups = getRepeatableGroupPricingGroups(
        item.service,
        group,
      );

      for (let entryIndex = 0; entryIndex < entries.length; entryIndex += 1) {
        const entry = entries[entryIndex] || {};

        if (entry._missingPricingGroups?.length > 0) {
          return `${group.label || group.name} ${
            entryIndex + 1
          }: choose a current replacement for the unavailable ${entry._missingPricingGroups[0]} option.`;
        }

        for (const pricingGroup of repeatablePricingGroups) {
          const selectedOptionId = entry?.pricingOptions?.[pricingGroup.name];

          const required = isRequiredRepeatablePricingGroup(
            group,
            pricingGroup.name,
          );

          const pricingGroupLabel = pricingGroup.name
            ? pricingGroup.name.charAt(0).toUpperCase() +
              pricingGroup.name.slice(1)
            : "Option";

          if (required && !selectedOptionId) {
            return `${group.label || group.name} ${
              entryIndex + 1
            }: ${pricingGroupLabel} is required.`;
          }

          if (!selectedOptionId) {
            continue;
          }

          const option = pricingGroup.options.find(
            (candidate) => String(candidate._id) === String(selectedOptionId),
          );

          if (!option) {
            return `${group.label || group.name} ${
              entryIndex + 1
            }: ${pricingGroupLabel} has an invalid selection.`;
          }

          const rules = getQuantityRules(item.service, option);

          const rawQuantity = entry?.pricingQuantities?.[pricingGroup.name];

          const quantity = Number(rawQuantity ?? rules.minQuantity);

          if (!Number.isInteger(quantity)) {
            return `${group.label || group.name} ${
              entryIndex + 1
            }: ${pricingGroupLabel} quantity must be a whole number.`;
          }

          if (quantity < rules.minQuantity) {
            return `${group.label || group.name} ${
              entryIndex + 1
            }: ${pricingGroupLabel} requires a minimum quantity of ${
              rules.minQuantity
            }.`;
          }

          if (rules.maxQuantity !== undefined && quantity > rules.maxQuantity) {
            return `${group.label || group.name} ${
              entryIndex + 1
            }: ${pricingGroupLabel} allows a maximum quantity of ${
              rules.maxQuantity
            }.`;
          }
        }

        const activeFields = getActiveFieldsForRepeatableEntry(
          item.service,
          group,
          entry,
        );

        for (const field of activeFields) {
          const value = entry?.fields?.[field.name];
          const type = normalizeFieldType(field);

          if (field.required && isEmptyValue(value)) {
            return `${group.label || group.name} ${entryIndex + 1}: ${
              field.label
            } is required.`;
          }

          if (isEmptyValue(value)) {
            continue;
          }

          if (type === "checkbox") {
            const selectedValues = Array.isArray(value) ? value : [value];

            const allowedValues = (field.options || []).map((option) =>
              String(option.value),
            );

            const invalidValue = selectedValues.some(
              (selectedValue) => !allowedValues.includes(String(selectedValue)),
            );

            if (invalidValue) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} has an invalid selection.`;
            }

            continue;
          }

          if (type === "radio" || type === "select") {
            const allowedValues = (field.options || []).map((option) =>
              String(option.value),
            );

            if (!allowedValues.includes(String(value))) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} has an invalid selection.`;
            }

            continue;
          }

          if (type === "number") {
            const numberValue = Number(value);

            if (!Number.isFinite(numberValue)) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} must be a valid number.`;
            }

            if (
              field.min !== undefined &&
              field.min !== null &&
              numberValue < Number(field.min)
            ) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} must be at least ${field.min}.`;
            }

            if (
              field.max !== undefined &&
              field.max !== null &&
              numberValue > Number(field.max)
            ) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} must be at most ${field.max}.`;
            }

            continue;
          }

          if (type === "url") {
            try {
              const url = new URL(String(value));

              if (!["http:", "https:"].includes(url.protocol)) {
                return `${group.label || group.name} ${
                  entryIndex + 1
                }: ${field.label} must be a valid URL.`;
              }
            } catch {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} must be a valid URL.`;
            }

            continue;
          }

          if (type === "date") {
            const date = new Date(value);

            if (Number.isNaN(date.getTime())) {
              return `${group.label || group.name} ${
                entryIndex + 1
              }: ${field.label} must be a valid date.`;
            }
          }
        }
      }
    }

    return "";
  };

  const validateGroupedPricing = (item) => {
    if (!item.isGroupedPricing) {
      return "";
    }

    if (item._missingPricingGroups?.length > 0) {
      return `Choose a current replacement for the unavailable ${item._missingPricingGroups[0]} option.`;
    }

    const groups = getPricingGroups(item.service);

    for (const group of groups) {
      const selectedOption = item.selectedPricingOptions?.[group.key];

      if (!selectedOption) {
        continue;
      }

      const rules = getQuantityRules(item.service, selectedOption);

      const rawQuantity = item.pricingQuantities?.[group.key];

      const selectedQuantity = Number(rawQuantity ?? rules.minQuantity);

      if (!Number.isInteger(selectedQuantity)) {
        return `${group.name || "Option"} quantity must be a whole number.`;
      }

      if (selectedQuantity < rules.minQuantity) {
        return `${selectedOption.name} requires a minimum quantity of ${rules.minQuantity}.`;
      }

      if (
        rules.maxQuantity !== undefined &&
        selectedQuantity > rules.maxQuantity
      ) {
        return `${selectedOption.name} allows a maximum quantity of ${rules.maxQuantity}.`;
      }
    }

    return "";
  };

  const validateOrderItem = (item) => {
    const itemPricingOptions = getPricingOptions(item.service);
    const repeatableOnly = isRepeatableOnlyService(item.service);

    if (item.isGroupedPricing && !repeatableOnly) {
      const groupedError = validateGroupedPricing(item);

      if (groupedError) {
        return groupedError;
      }
    } else if (
      !repeatableOnly &&
      itemPricingOptions.length > 0 &&
      (!item.selectedPricingOption || item._requiresPricingOption)
    ) {
      return "Please select a service option.";
    }

    if (!item.isGroupedPricing) {
      const shouldHaveQuantity = Boolean(
        item.selectedPricingOption ||
        item.service?.pricingType === "per_unit" ||
        item.service?.pricingType === "starting_from",
      );

      if (shouldHaveQuantity) {
        const itemQuantity = getItemQuantity(item);

        const rules = getQuantityRules(
          item.service,
          item.selectedPricingOption,
        );

        if (itemQuantity < rules.minQuantity) {
          return `Minimum quantity is ${rules.minQuantity}.`;
        }

        if (
          rules.maxQuantity !== undefined &&
          itemQuantity > rules.maxQuantity
        ) {
          return `Maximum quantity is ${rules.maxQuantity}.`;
        }
      }
    }

    const repeatableError = validateRepeatableGroups(item);

    if (repeatableError) {
      return repeatableError;
    }

    const validationErrors = validateFields(item);

    if (Object.keys(validationErrors).length > 0) {
      return Object.values(validationErrors)[0];
    }

    return "";
  };

  /*
  |--------------------------------------------------------------------------
  | Backend Payload
  |--------------------------------------------------------------------------
  */

  /*
  |--------------------------------------------------------------------------
  | Submit
  |--------------------------------------------------------------------------
  */

  const getDraftQuoteRequestKey = () =>
    JSON.stringify({
      services: buildServicesPayload(orderItems),
      additionalRequirements: additionalRequirements.trim(),
      paymentMethod,
      chequeType: paymentMethod === "cheque" ? chequeType : "",
      couponCodes: appliedCouponCode ? appliedCouponCode.split(",") : [],
      adCredit: appliedAdCredit,
    });

  const currentDraftQuoteRequestKey = editingDraftId
    ? getDraftQuoteRequestKey()
    : "";
  const currentDraftQuote =
    draftQuote?.requestKey === currentDraftQuoteRequestKey ? draftQuote : null;
  const currentDraftQuoteError =
    draftQuoteErrorRequestKey === currentDraftQuoteRequestKey
      ? draftQuoteError
      : "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitInFlight.current || draftOperationRef.current || draftBusy) return;
    if (repeatOrderIssues.length) { goToStage("brief", { focus: false }); setError("Review the service changes and confirm the remaining configuration before submitting."); return; }
    setError("");
    setValidationServiceId("");

    if (
      !["cod", "online", "cheque", "month_end"].includes(paymentMethod) ||
      (paymentMethod === "month_end" && !allowMonthEndPayment)
    ) {
      setError(
        "Choose a permitted payment method. Pay on Month-End is not enabled for your account.",
      );
      return;
    }

    if (paymentMethod === "cheque" && !chequeType) {
      setError("Choose a cheque payment type before placing your order.");
      return;
    }

    if (["online", "month_end"].includes(paymentMethod) && !paymentPricing) {
      setError(
        paymentPricingError ||
          "Payment tax information is still loading. Please try again.",
      );
      return;
    }

    if (
      appliedCouponCode &&
      (currentCouponLoading || !currentCouponQuote || currentCouponError)
    ) {
      setError(
        "Wait for the coupon to finish validating before placing your order.",
      );
      return;
    }

    if (!orderItems.length) {
      setError("Please select at least one service.");
      return;
    }

    for (let index = 0; index < orderItems.length; index += 1) {
      const itemError = validateOrderItem(orderItems[index]);

      if (itemError) {
        goToStage("brief", { focus: false });
        setActiveServiceIndex(index);

        const erroredServiceId = orderItems[index]?.service?._id;
        setValidationServiceId(erroredServiceId || "");

        if (erroredServiceId) {
          setOpenServiceIds((current) => ({
            ...current,
            [erroredServiceId]: true,
          }));
        }

        setError(
          `${orderItems[index].service?.name || "Service"}: ${itemError}`,
        );
        return;
      }
    }

    if (
      paymentMethod === "online" &&
      estimatedTotal <= 0 &&
      adCreditTotal === 0
    ) {
      setError(
        "Online payment requires a payable order amount. Please select a priced service option or use Cash Payment.",
      );
      return;
    }

    const draftQuoteRequestKey = currentDraftQuoteRequestKey;
    const confirmedDraftQuote =
      draftQuote?.requestKey === draftQuoteRequestKey ? draftQuote : null;
    const hasConfirmedDraftQuote = Boolean(confirmedDraftQuote?.confirmed);

    if (editingDraftId && !hasConfirmedDraftQuote) {
      if (confirmedDraftQuote) {
        setError("Confirm the current draft price before placing the order.");
        return;
      }
      if (draftQuote) {
        setDraftQuote(null);
      }

      try {
        setDraftQuoteLoading(true);
        setDraftQuoteError("");
        const quoteResponse = await orderService.getOrderQuote({
          services: buildServicesPayload(orderItems),
          ...(selectedPackageId ? { packageId: selectedPackageId } : {}),
          adCredit: appliedAdCredit,
          paymentMethod,
          ...(paymentMethod === "cheque" ? { chequeType } : {}),
          ...(appliedCouponCode ? { couponCodes: appliedCouponCode.split(",") } : {}),
        });
        setDraftQuote({
          ...quoteResponse.quote,
          confirmed: false,
          requestKey: draftQuoteRequestKey,
        });
      } catch (quoteError) {
        const message =
          quoteError.response?.data?.message ||
          "Unable to verify current draft pricing.";
        setDraftQuoteError(message);
        setDraftQuoteErrorRequestKey(draftQuoteRequestKey);
        setError(message);
      } finally {
        setDraftQuoteLoading(false);
      }
      return;
    }

    try {
      submitInFlight.current = true;
      setSubmitting(true);

      const servicesPayload = buildServicesPayload(orderItems);

      const orderResponse = await orderService.createOrder({
        services: servicesPayload,
        ...(selectedPackageId ? { packageId: selectedPackageId } : {}),
        ...(adCreditTotal > 0 ? { adCredit: appliedAdCredit } : {}),
        additionalRequirements: additionalRequirements.trim(),
        paymentMethod,
        ...(paymentMethod === "cheque" ? { chequeType } : {}),
        ...(appliedCouponCode ? { couponCodes: appliedCouponCode.split(",") } : {}),
        ...(editingDraftId
          ? {
              draftId: editingDraftId,
              confirmedAmount: confirmedDraftQuote.amount,
            }
          : {}),
      });

      const createdOrder = orderResponse?.order;

      if (!createdOrder) {
        throw new Error(
          "Order was created but no order details were returned.",
        );
      }

      const createdOrderId = createdOrder._id || createdOrder.id;
      if (!/^[a-f\d]{24}$/i.test(String(createdOrderId || ""))) {
        throw new Error("Order was created but no valid order ID was returned. Please open Order History and try again.");
      }

      /*
      |--------------------------------------------------------------------------
      | COD
      |--------------------------------------------------------------------------
      */

      if (["cod", "cheque", "month_end"].includes(paymentMethod)) {
        orderService.clearPendingCheckout();
        setOrderSuccess(createdOrder);
        return;
      }

      /*
      |--------------------------------------------------------------------------
      | Razorpay
      |--------------------------------------------------------------------------
      */

      if (paymentMethod === "online") {
        if (createdOrder.paymentStatus === "paid") {
          orderService.clearPendingCheckout();
          setOrderSuccess(createdOrder);
          return;
        }
        const razorpayResponse = await paymentService.createRazorpayOrder(
          createdOrder._id || createdOrder.id,
        );

        if (razorpayResponse.alreadyPaid) {
          orderService.clearPendingCheckout();
          setOrderSuccess(razorpayResponse.order);
          return;
        }

        const razorpayOrder = razorpayResponse?.razorpayOrder;

        if (!razorpayOrder) {
          throw new Error("Unable to initialize online payment.");
        }

        if (!window.Razorpay) {
          throw new Error("Razorpay Checkout failed to load.");
        }

        const serviceNames =
          Array.isArray(createdOrder.items) && createdOrder.items.length > 0
            ? createdOrder.items
                .map(
                  (item) =>
                    item?.serviceSnapshot?.name ||
                    item?.service?.name ||
                    "Content Service",
                )
                .filter(Boolean)
                .join(", ")
            : orderItems
                .map((item) => item.service?.name)
                .filter(Boolean)
                .join(", ");

        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID,

          amount: razorpayOrder.amount,

          currency: razorpayOrder.currency,

          name: "Glow Ventures",

          description:
            serviceNames.length > 90
              ? `${serviceNames.slice(0, 87)}...`
              : serviceNames || "Content Service Order",

          order_id: razorpayOrder.id,

          handler: async function (response) {
            try {
              setSubmitting(true);
              setError("");

              const verification = await paymentService.verifyRazorpayPayment({
                orderId: createdOrder._id || createdOrder.id,

                razorpay_order_id: response.razorpay_order_id,

                razorpay_payment_id: response.razorpay_payment_id,

                razorpay_signature: response.razorpay_signature,
              });

              if (verification?.success) {
                orderService.clearPendingCheckout();
                setOrderSuccess(verification.order);
                toast.success("Payment completed successfully.");
              } else {
                setError("Payment verification failed.");
                toast.error("Payment verification failed.");
              }
            } catch (verificationError) {
              console.error("Payment verification error:", verificationError);

              const message =
                verificationError.response?.data?.message ||
                "Payment verification failed.";
              setError(message);
              toast.error(message);
            } finally {
              setSubmitting(false);
            }
          },

          prefill: {
            name: "",
            email: "",
            contact: "",
          },

          theme: {
            color: "#18181b",
          },

          modal: {
            ondismiss: function () {
              setSubmitting(false);

              const message =
                "Payment was cancelled. You can try again from your order.";
              setError(message);
              toast.info(message);
            },
          },
        };

        const razorpay = new window.Razorpay(options);

        razorpay.open();
      }
    } catch (submitError) {
      console.error("Create order/payment error:", submitError);

      const responseData = submitError.response?.data;
      if (responseData?.code === "MONTH_END_NOT_ALLOWED") {
        setAllowMonthEndPayment(false);
      }
      if (
        String(responseData?.message || "")
          .toLowerCase()
          .includes("ad credit")
      ) {
        setAdCreditRefresh((current) => current + 1);
      }
      if (
        editingDraftId &&
        submitError.response?.status === 409 &&
        String(responseData?.message || "").includes("Pricing changed")
      ) {
        setDraftQuote(null);
        setDraftQuoteError(responseData.message);
        setDraftQuoteErrorRequestKey(draftQuoteRequestKey);
      }

      if (responseData?.errors) {
        const firstError = Object.values(responseData.errors)[0];

        const message =
          typeof firstError === "string"
            ? firstError
            : "Please check your order details.";
        setError(message);
        toast.error(message);
      } else {
        const message =
          responseData?.message ||
          submitError.message ||
          "Unable to process your order.";
        setError(message);
        toast.error(message);
      }
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Success
  |--------------------------------------------------------------------------
  */

  if (orderSuccess) {
    return <OrderSuccess order={orderSuccess} forClient={forClient} />;
  }

  /*
  |--------------------------------------------------------------------------
  | Loading
  |--------------------------------------------------------------------------
  */

  if (loadingServices) {
    return (
      <div
        role="status"
        className="mx-auto flex min-h-[60vh] w-full max-w-[1180px] items-center justify-center px-5"
      >
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={22} className="animate-spin text-zinc-400" />

          <p className="text-sm text-zinc-400">Loading services...</p>
        </div>
      </div>
    );
  }

  /*
  |--------------------------------------------------------------------------
  | No Services
  |--------------------------------------------------------------------------
  */

  if (!services.length && !savedDrafts.length && !repeatOrderIssues.length) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-[1180px] items-center justify-center px-5">
        <div className="max-w-md text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-400">
            <Info size={20} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-zinc-900">
            {error ? "Unable to load services" : "No services available"}
          </h2>

          <p className="mt-2 text-sm leading-6 text-zinc-500">
            {error
              ? "Your service list could not be loaded. Please try again."
              : "No services are currently available for your account. Contact your administrator to check your service access."}
          </p>

          {error ? (
            <>
              <p
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="mt-4 text-xs text-red-700"
              >
                {error}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="dashboard-action dashboard-action--primary mt-5"
              >
                Try again
              </button>
            </>
          ) : (
            <a
              href="/contact"
              className="dashboard-action dashboard-action--secondary mt-5"
            >
              Contact support
            </a>
          )}
        </div>
      </div>
    );
  }

  if (!orderEntryMode && !orderItems.length && !editingDraftId && !repeatOrderIssues.length && !savedDrafts.length && !loadingDrafts && !loadingPreviousOrders) {
    return <PackageEntryChoice onCustom={() => setOrderEntryMode("custom")} onPackages={() => setOrderEntryMode("packages")} />;
  }

  if (orderEntryMode === "packages" && !orderItems.length) {
    return <PackageCatalogue packages={availablePackages} loading={loadingPackages} error={error} onBack={() => { setError(""); setOrderEntryMode(""); }} onChoose={handleChoosePackage} onCustom={() => setOrderEntryMode("custom")} />;
  }

  /* Same checks as before for the summary's Place order button, shared with the phone bar. */
  const placeBlocked =
    submitting ||
    draftQuoteLoading ||
    draftBusy ||
    Boolean(editingDraftId && currentDraftQuote && !currentDraftQuote.confirmed) ||
    currentCouponLoading ||
    Boolean(appliedCouponCode && (!hasCurrentCouponQuote || currentCouponError)) ||
    (["online", "month_end"].includes(paymentMethod) && (paymentPricingLoading || !paymentPricing)) ||
    (paymentMethod === "month_end" && !allowMonthEndPayment) ||
    Boolean(loadingServiceId) ||
    !orderItems.length ||
    (paymentMethod === "online" && estimatedTotal !== null && estimatedTotal <= 0 && adCreditTotal === 0);
  const placeLabel = editingDraftId && !currentDraftQuote
    ? "Review current total"
    : paymentMethod === "online"
      ? "Continue to payment"
      : "Place order";
  /* A resumed draft confirms today's total before it can be placed. Shown beside Place order on every width. */
  const draftTotalCheck = editingDraftId && (
                    <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-xs font-semibold text-amber-900">
                        Confirm order total
                      </p>
                      <p className="mt-1 text-xs leading-5 text-amber-800">
                        Review the updated total before placing your order.
                      </p>
                      {draftQuoteLoading && (
                        <p className="mt-3 flex items-center gap-2 text-xs text-amber-800">
                          <Loader2 size={14} className="animate-spin" />
                          Verifying current prices...
                        </p>
                      )}
                      {currentDraftQuoteError && (
                        <p className="mt-3 text-xs text-red-700">
                          {currentDraftQuoteError}
                        </p>
                      )}
                      {currentDraftQuote && (
                        <div className="mt-3 space-y-2 border-t border-amber-200 pt-3">
                          {currentDraftQuote.serviceBreakdown.map((line) => (
                            <div
                              key={line.serviceId}
                              className="flex justify-between gap-3 text-xs text-amber-900"
                            >
                              <span className="min-w-0 truncate">
                                {line.serviceName}
                                {line.discountAmount > 0 &&
                                  ` · −${formatCurrency(line.discountAmount)}`}
                              </span>
                              <span className="shrink-0">
                                {formatCurrency(line.amount)}
                              </span>
                            </div>
                          ))}
                          <div className="flex justify-between border-t border-amber-200 pt-2 text-xs text-amber-900">
                            <span>
                              Taxable subtotal · GST (
                              {currentDraftQuote.gstRate}%)
                            </span>
                            <span>
                              {formatCurrency(
                                currentDraftQuote.taxableSubtotal,
                              )}{" "}
                              · {formatCurrency(currentDraftQuote.gstAmount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 pt-1">
                            <span className="text-sm font-semibold text-amber-950">
                              Current payable total
                            </span>
                            <span className="text-base font-bold text-amber-950">
                              {formatCurrency(currentDraftQuote.amount)}
                            </span>
                          </div>
                          {currentDraftQuote.confirmed ? (
                            <p className="pt-1 text-xs font-medium text-emerald-800">
                              Current total confirmed.
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftQuote((current) =>
                                  current
                                    ? {
                                        ...current,
                                        confirmed:
                                          current.requestKey ===
                                          currentDraftQuoteRequestKey,
                                      }
                                    : current,
                                )
                              }
                              className="mt-2 w-full rounded-xl bg-amber-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-amber-800"
                            >
                              Confirm total of{" "}
                              {formatCurrency(currentDraftQuote.amount)}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );

  /* On the brief stage only the chosen services show. */
  const visibleServiceGroups = stage === "brief"
    ? serviceGroups
      .map((group) => ({ ...group, services: group.services.filter((service) => orderItems.some((item) => String(item?.service?._id) === String(service._id))) }))
      .filter((group) => group.services.length)
    : serviceGroups;

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div
      className={`mx-auto w-full max-w-[1180px] px-2 py-6 sm:px-5 sm:py-10 ${orderItems.length ? "new-order-has-shortcut" : ""}`}
    >
      {selectedPackageId && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div><p className="text-sm font-semibold text-slate-800">{availablePackages.find((item) => String(item._id) === selectedPackageId)?.name || "Package order"}</p><p className="mt-1 text-xs leading-5 text-slate-600">Complete the remaining service details below. Package quantities and saved defaults apply at checkout. Switch to a custom order to change the bundle.</p></div>
        <button type="button" disabled={submitting || draftBusy} className="dashboard-action dashboard-action--secondary" onClick={() => { setSelectedPackageId(""); setAppliedCouponCode(""); }}>Switch to custom order</button>
      </div>}
      <nav aria-label="Order stages" className="new-order-stages">
        <ol>
          {STAGES.map((entry, index) => (
            <li key={entry.key}>
              <button type="button" className="new-order-stage" aria-current={stage === entry.key ? "step" : undefined}
                data-state={index < stageIndex ? "done" : index === stageIndex ? "current" : "next"}
                disabled={index > stageIndex && (!orderItems.length || Boolean(loadingServiceId))}
                onClick={() => goForwardTo(entry.key)}>
                <span className="new-order-stage__mark" aria-hidden="true">{index < stageIndex ? <Check size={13} strokeWidth={2.5} /> : index + 1}</span>
                <span className="new-order-stage__label">{entry.label}</span>
                {index < stageIndex && <span className="sr-only"> (done)</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form id="new-order-form" onSubmit={handleSubmit}>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* ================================================================
              LEFT COLUMN
          ================================================================= */}

          <div className="min-w-0 space-y-6">
            <div className="new-order-stage-head">
              <div className="min-w-0">
                <h1 ref={stageHeadingRef} tabIndex={-1} className="scroll-mt-28 text-xl font-semibold tracking-tight text-zinc-900 outline-none">
                  {STAGES[stageIndex].title}
                </h1>
                <p className="mt-1.5 text-sm leading-6 text-zinc-500">
                  {STAGES[stageIndex].line}
                  {stage === "brief" && <> <button type="button" className="font-medium text-zinc-900 underline underline-offset-4" onClick={() => goToStage("choose")}>Add or remove services</button></>}
                </p>
              </div>
              {stage !== "review" && <div className="shrink-0 self-start rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-500">
                {orderItems.length} selected
              </div>}
            </div>

                  {(error ||
                    (["online", "month_end"].includes(paymentMethod) &&
                      paymentPricingError)) && (
                    <div
                      ref={errorRef}
                      tabIndex={-1}
                      role="alert"
                      className="scroll-mt-28 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
                    >
                      <p className="text-sm font-medium text-red-800">
                        Your order needs attention
                      </p>
                      <p className="mt-1 text-xs leading-5 text-red-700">
                        {error ||
                          (["online", "month_end"].includes(paymentMethod) &&
                            paymentPricingError)}
                      </p>
                      {validationServiceId &&
                        orderItems.some(
                          (item) => item.service._id === validationServiceId,
                        ) && (
                          <a
                            href={`#order-service-${validationServiceId}`}
                            onClick={() => stage !== "brief" && goToStage("brief", { focus: false })}
                            className="mt-2 inline-flex min-h-11 items-center text-xs font-medium text-red-800 underline underline-offset-4"
                          >
                            Review service configuration
                          </a>
                        )}
                    </div>
                  )}

            {stage === "choose" && <div className="order-actions-panel">
              <OrderActionSection
                title="Order again"
                icon={<History size={16} aria-hidden="true" />}
              >
                <p className="mb-3 text-xs leading-5 text-zinc-500">
                  Start from a past order at today's prices.
                </p>
                {loadingPreviousOrders ? (
                  <p className="text-xs text-zinc-500">
                    Checking your latest order…
                  </p>
                ) : previousOrdersError ? (
                  <p className="text-xs text-red-700">{previousOrdersError}</p>
                ) : latestPreviousOrder ? (
                  <button
                    type="button"
                    disabled={loadingServices || draftBusy || submitting}
                    onClick={() =>
                      handleRepeatPreviousOrder(latestPreviousOrder)
                    }
                    className="dashboard-action dashboard-action--primary inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    Repeat an order
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ) : (
                  <p className="text-xs text-zinc-500">
                    {forAdmin ? "This client hasn’t placed any orders yet." : "You haven’t placed any orders yet."}
                  </p>
                )}
              </OrderActionSection>
              {!forAdmin && (
              <OrderActionSection
                title="Drafts"
                icon={<Save size={16} aria-hidden="true" />}
                badge={
                  editingDraftId ? (
                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                      Editing draft
                    </span>
                  ) : savedDrafts.length > 0 ? (
                    <span className="text-xs text-zinc-500">
                      {savedDrafts.length}
                    </span>
                  ) : null
                }
              >
                {draftNotice && (
                  <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {draftNotice}
                  </p>
                )}
                {draftsError && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {draftsError}
                  </p>
                )}

                {loadingDrafts ? (
                  <p className="mt-3 flex items-center gap-2 text-xs text-zinc-500">
                    <Loader2 size={14} className="animate-spin" />
                    Loading saved drafts...
                  </p>
                ) : savedDrafts.length === 0 ? (
                  !draftsError && (
                    <p className="mt-3 text-xs text-zinc-500">
                      You don’t have any saved drafts yet.
                    </p>
                  )
                ) : (
                  <ul className="order-drafts-list space-y-2">
                    {savedDrafts.map((draft) => (
                      <li
                        key={draft._id}
                        className="draft-row flex min-w-0 flex-col gap-2 rounded-xl border border-zinc-100 bg-zinc-50/50 p-3"
                      >
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium text-zinc-800">
                            {getDraftLabel(draft)}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-zinc-500">
                            {(draft.services || []).length}{" "}
                            {(draft.services || []).length === 1
                              ? "service"
                              : "services"}{" "}
                            · Updated {formatDraftDate(draft.updatedAt)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={draftBusy || loadingServices}
                            onClick={() => handleOpenDraft(draft._id)}
                            className="dashboard-action dashboard-action--primary rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-50"
                          >
                            Resume
                          </button>
                          <button
                            type="button"
                            disabled={draftBusy}
                            onClick={() => handleDeleteDraft(draft._id)}
                            aria-label={`Delete ${getDraftLabel(draft)}`}
                            className="dashboard-action dashboard-action--secondary text-red-600"
                          >
                            <Trash2
                              size={15}
                              className="icon-accent-red"
                              aria-hidden="true"
                            />
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </OrderActionSection>
              )}
            </div>}

            {/* ==============================================================
                SERVICE CHECKLIST
            ============================================================== */}

            {stage !== "review" && <section aria-label={stage === "brief" ? "Your services" : "Services"} className="relative z-30 rounded-xl border border-zinc-200 bg-white px-2 py-5 sm:px-5 sm:py-6">

              {repeatOrderIssues.length > 0 && (
                <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
                    <div className="space-y-1">
                      {repeatOrderIssues.map((issue) => (
                        <p
                          key={issue}
                          className="text-xs leading-5 text-amber-900"
                        >
                          {issue}
                        </p>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRepeatOrderIssues([])}
                      className="shrink-0 text-xs font-medium text-amber-800 underline underline-offset-2"
                    >
                      I reviewed the remaining configuration
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-8">
                {visibleServiceGroups.map((group) => (
                  <section key={group.category}>
                    {visibleServiceGroups.length > 1 && (
                      <div className="mb-4 flex items-center gap-3">
                        <h3 className="text-xs font-semibold text-zinc-500">
                          {group.category}
                        </h3>
                        <div className="h-px flex-1 bg-zinc-200" aria-hidden="true" />
                      </div>
                    )}
                    <div className="space-y-4">
                      {group.services.map((service) => {
                  const serviceId = String(service._id);

                  const selectedIndex = orderItems.findIndex(
                    (item) => String(item?.service?._id) === serviceId,
                  );

                  const selected = selectedIndex >= 0;

                  const item = selected ? orderItems[selectedIndex] : null;

                  const quantityInfo = item ? getQuantityInfo(item) : null;

                  const pricingOptions = item
                    ? getPricingOptions(item.service)
                    : [];

                  const pricingGroups = item
                    ? getPricingGroups(item.service)
                    : [];

                  const gridPricingModes =
                    item && isGridPostsService(item.service)
                      ? item.service.pricingModes || []
                      : [];
                  const selectedGridPricingMode = item
                    ? getGridPricingMode(
                        item.service,
                        item.formData?.pricingMode,
                      )
                    : null;

                  const isGroupedPricing = Boolean(item?.isGroupedPricing);
                  const hasServiceLevelPricing = Boolean(
                    item &&
                    pricingOptions.length > 0 &&
                    !isRepeatableOnlyService(item.service),
                  );

                  const activeFields = item ? getActiveFieldsForItem(item) : [];
                  const inlinePriceFieldNames = new Set(
                    isGroupedPricing
                      ? Object.values(item.selectedPricingOptions || {})
                          .filter(Boolean)
                          .flatMap((option) =>
                            (option.fields || [])
                              .filter((field) => field.includeValueInPrice)
                              .map((field) => field.name),
                          )
                      : [],
                  );
                  const visibleActiveFields = activeFields.filter(
                    (field) => !inlinePriceFieldNames.has(field.name),
                  );

                  const repeatableGroups = item
                    ? getRepeatableGroups(item.service)
                    : [];

                  const requiredFields = visibleActiveFields.filter(
                    (field) => field.required,
                  );

                  const optionalFields = visibleActiveFields.filter(
                    (field) => !field.required,
                  );

                  const itemAmount = selected
                    ? itemEstimates[selectedIndex] || 0
                    : 0;

                  return (
                    <div
                      key={serviceId}
                      id={`order-service-${serviceId}`}
                      tabIndex={-1}
                      className={`
                        scroll-mt-28 overflow-hidden rounded-xl border
                        transition-all duration-(--hub-move)
                        ${
                          selected
                            ? "border-zinc-900 bg-white "
                            : "border-zinc-200 bg-white hover:border-zinc-300"
                        }
                      `}
                    >
                      {/* Service header */}

                      <div
                        className={`
                          flex flex-col gap-3 px-4 py-4
                          sm:flex-row sm:items-center sm:justify-between
                          sm:px-3 sm:py-4
                          ${selected ? "bg-zinc-50/70" : ""}
                        `}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <button
                            type="button"
                            disabled={submitting || Boolean(loadingServiceId)}
                            onClick={() => handleToggleService(serviceId)}
                            aria-label={
                              selected
                                ? `Remove ${service.name} from order`
                                : `Add ${service.name} to order`
                            }
                            className={`
                              flex h-6 w-6 shrink-0
                              items-center justify-center
                              rounded-md border
                              transition-all duration-200
                              ${
                                selected
                                  ? "border-zinc-900 bg-zinc-900 text-white"
                                  : "border-zinc-300 bg-white text-transparent"
                              }
                            `}
                          >
                            {loadingServiceId === serviceId ? (
                              <Loader2
                                size={14}
                                className="animate-spin text-zinc-400"
                              />
                            ) : (
                              <Check size={14} strokeWidth={2.5} />
                            )}
                          </button>

                          <button
                            type="button"
                            // Before it is picked, the name adds the service like the checkbox does (the
                            // checkbox stays the keyboard control); once picked, it jumps to its settings.
                            disabled={submitting || Boolean(loadingServiceId)}
                            tabIndex={selected ? undefined : -1}
                            onClick={() => (selected ? handleServiceNameClick(serviceId) : handleToggleService(serviceId))}
                            className="flex min-w-0 flex-1 items-center text-left disabled:cursor-default"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-zinc-900 sm:text-[15px]">
                                {service.name}
                              </span>
                              {!selected && service.description && <span className="mt-0.5 line-clamp-2 text-sm leading-5 text-zinc-500 sm:line-clamp-1">
                                {service.description}
                              </span>}
                            </span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          {!selected && getPriceHint(service) && (
                            <p className="shrink-0 pl-9 text-sm tabular-nums text-zinc-600 sm:pl-0">{getPriceHint(service)}</p>
                          )}
                          {selected && quantityInfo?.hasQuantity && (
                            <div className="flex items-center gap-2">
                              <span className="hidden text-xs font-medium text-zinc-500 sm:block">
                                Qty
                              </span>

                              <QuantityControl
                                quantity={quantityInfo.quantity}
                                minQuantity={quantityInfo.rules.minQuantity}
                                maxQuantity={quantityInfo.rules.maxQuantity}
                                unit={quantityInfo.unit}
                                onChange={(nextQuantity) =>
                                  updateItem(selectedIndex, (current) => ({
                                    ...current,
                                    formData: {
                                      ...(current.formData || {}),
                                      quantity: nextQuantity,
                                    },
                                  }))
                                }
                                dark={false}
                              />
                            </div>
                          )}

                          {selected && (
                            <p className="shrink-0 text-right text-sm tabular-nums">
                              {isCustomUnpricedItem(item)
                                ? <span className="text-zinc-600">Price confirmed later</span>
                                : itemAmount > 0
                                  ? <span className="font-semibold text-zinc-900">{formatCurrency(itemAmount)}</span>
                                  : <span className="text-zinc-600">Choose options</span>}
                            </p>
                          )}

                          {selected && stage === "brief" && (
                            <button
                              type="button"
                              onClick={() => handleServiceNameClick(serviceId)}
                              aria-label={`${
                                openServiceIds[serviceId]
                                  ? "Collapse"
                                  : "Expand"
                              } ${service.name} configuration`}
                              aria-expanded={Boolean(openServiceIds[serviceId])}
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-900"
                            >
                              {openServiceIds[serviceId] ? (
                                <ChevronUp size={16} />
                              ) : (
                                <ChevronDown size={16} />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* ======================================================
                          SELECTED SERVICE CONFIGURATION
                      ======================================================= */}

                      {selected && item && stage === "brief" && openServiceIds[serviceId] && (
                        <div className="border-t border-zinc-200 p-4 sm:px-4 py-6">
                          {gridPricingModes.length > 0 && (
                            <div className="mb-7">
                              <div>
                                <p className="text-xs font-medium text-zinc-400">
                                  Pricing mode
                                </p>
                                <p className="mt-1 text-xs leading-5 text-zinc-500">
                                  One line includes 3 coordinated posts. Choose
                                  single-post pricing when you need an
                                  individual post.
                                </p>
                              </div>
                              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                {gridPricingModes.map((mode) => {
                                  const isSelected =
                                    selectedGridPricingMode?.key === mode.key;
                                  const isLine = mode.key === "line";
                                  return (
                                    <button
                                      key={mode.key}
                                      type="button"
                                      disabled={submitting}
                                      onClick={() =>
                                        updateItem(
                                          selectedIndex,
                                          (current) => ({
                                            ...current,
                                            formData: {
                                              ...(current.formData || {}),
                                              pricingMode: mode.key,
                                              quantity:
                                                current.formData
                                                  ?.pricingMode === mode.key
                                                  ? getItemQuantity(current)
                                                  : getQuantityRules(
                                                      current.service,
                                                      null,
                                                    ).minQuantity,
                                            },
                                          }),
                                        )
                                      }
                                      aria-pressed={isSelected}
                                      className={`rounded-xl border p-4 text-left transition ${
                                        isSelected
                                          ? "border-zinc-900 bg-zinc-900 text-white"
                                          : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400"
                                      }`}
                                    >
                                      <span className="block text-sm font-semibold">
                                        {mode.label}
                                      </span>
                                      <span
                                        className={`mt-1 block text-xs ${
                                          isSelected
                                            ? "text-white/65"
                                            : "text-zinc-500"
                                        }`}
                                      >
                                        {isLine
                                          ? "3 coordinated posts per line"
                                          : "Price each post separately"}
                                      </span>
                                      <span className="mt-3 block text-sm font-semibold">
                                        {formatCurrency(mode.unitPrice)} /{" "}
                                        {mode.unit}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              {selectedGridPricingMode && (
                                <p className="mt-3 text-xs text-zinc-500">
                                  {getItemQuantity(item)}{" "}
                                  {selectedGridPricingMode.unit}
                                  {getItemQuantity(item) === 1
                                    ? ""
                                    : "s"} ·{" "}
                                  {getItemQuantity(item) *
                                    selectedGridPricingMode.itemsPerUnit}{" "}
                                  total posts · Line total{" "}
                                  {formatCurrency(itemAmount)}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Pricing */}

                          {hasServiceLevelPricing && (
                            <div>
                              <div>
                                <p className="text-xs font-medium text-zinc-400">
                                  Service options
                                </p>

                                <h3 className="mt-1 text-base font-semibold text-zinc-900">
                                  {isGroupedPricing
                                    ? "Configure your content"
                                    : "Choose an option"}
                                </h3>

                                <p className="mt-1 text-xs leading-5 text-zinc-500">
                                  {isGroupedPricing
                                    ? "Choose the options you need for this service."
                                    : "Select the service package that best fits your project."}
                                </p>
                              </div>

                              {isGroupedPricing ? (
                                <div className="mt-5 space-y-6">
                                  {pricingGroups.map((group) => {
                                    const selectedOption =
                                      item.selectedPricingOptions?.[group.key];
                                    const inlineFields = (
                                      selectedOption?.fields || []
                                    ).filter(
                                      (field) => field.includeValueInPrice,
                                    );

                                    const title = group.name
                                      ? group.name.charAt(0).toUpperCase() +
                                        group.name.slice(1)
                                      : "Options";

                                    return (
                                      <div key={group.key}>
                                        <div className="mb-3">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-medium text-zinc-900">
                                              {title}
                                            </p>

                                            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-500">
                                              Optional
                                            </span>
                                          </div>

                                          <p className="mt-1 text-xs text-zinc-400">
                                            Optional · Select ONE
                                          </p>
                                        </div>

                                        <div className="grid gap-3 sm:grid-cols-2">
                                          {group.options.map((option) => {
                                            const optionSelected =
                                              selectedOption?._id ===
                                              option._id;

                                            const rules = getQuantityRules(
                                              service,
                                              option,
                                            );

                                            const optionQuantity =
                                              optionSelected
                                                ? getGroupedOptionQuantity(
                                                    item,
                                                    group.key,
                                                    option,
                                                  )
                                                : rules.minQuantity;

                                            return (
                                              <div
                                                key={option._id}
                                                className={`
                                                      relative rounded-xl border p-4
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
                                                  disabled={submitting}
                                                  onClick={() =>
                                                    handleGroupedPricingOptionChange(
                                                      selectedIndex,
                                                      group.key,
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
                                                        <Check
                                                          size={12}
                                                          strokeWidth={2.5}
                                                        />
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
                                                        {formatCurrency(
                                                          option.price,
                                                        )}{" "}
                                                        /{" "}
                                                        {option.unit || "unit"}
                                                      </span>
                                                    </span>
                                                  </div>
                                                </button>

                                                {optionSelected && (
                                                  <div className="mt-4 border-t border-white/10 pt-3">
                                                    <div className="flex items-center justify-between gap-3">
                                                      <div>
                                                        <p className="text-xs font-medium text-white/50">
                                                          Quantity
                                                        </p>

                                                        <p className="mt-0.5 text-xs text-white/35">
                                                          Minimum:{" "}
                                                          {rules.minQuantity}
                                                        </p>
                                                      </div>

                                                      <QuantityControl
                                                        quantity={
                                                          optionQuantity
                                                        }
                                                        minQuantity={
                                                          rules.minQuantity
                                                        }
                                                        maxQuantity={
                                                          rules.maxQuantity
                                                        }
                                                        unit={
                                                          option.unit || "unit"
                                                        }
                                                        dark
                                                        onChange={(
                                                          nextQuantity,
                                                        ) =>
                                                          handleGroupedQuantityChange(
                                                            selectedIndex,
                                                            group.key,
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

                                        {inlineFields.map((field) => (
                                          <div
                                            key={field.name}
                                            className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4"
                                          >
                                            <DynamicField
                                              field={field}
                                              value={
                                                item.formData?.[field.name]
                                              }
                                              onChange={(fieldName, value) =>
                                                handleFieldChange(
                                                  selectedIndex,
                                                  fieldName,
                                                  value,
                                                )
                                              }
                                            />
                                            {renderAdCreditForField(
                                              field,
                                              service,
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="mt-5 space-y-3">
                                  {pricingOptions.map((option) => {
                                    const optionSelected =
                                      item.selectedPricingOption?._id ===
                                      option._id;

                                    return (
                                      <button
                                        key={option._id}
                                        type="button"
                                        disabled={submitting}
                                        onClick={() =>
                                          handlePricingOptionChange(
                                            selectedIndex,
                                            option,
                                          )
                                        }
                                        className={`
                                            relative flex w-full items-start gap-4 rounded-xl
                                            border p-4 text-left transition-all duration-200
                                            sm:p-5
                                            ${
                                              optionSelected
                                                ? "border-zinc-900 bg-zinc-900 "
                                                : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
                                            }
                                          `}
                                      >
                                        <div
                                          className={`
                                              mt-0.5 flex h-5 w-5 shrink-0
                                              items-center justify-center rounded-full border
                                              ${
                                                optionSelected
                                                  ? "border-white bg-white text-zinc-900"
                                                  : "border-zinc-300 bg-white"
                                              }
                                            `}
                                        >
                                          {optionSelected && (
                                            <Check
                                              size={12}
                                              strokeWidth={2.5}
                                            />
                                          )}
                                        </div>

                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                            <p
                                              className={`text-sm font-semibold ${
                                                optionSelected
                                                  ? "text-white"
                                                  : "text-zinc-900"
                                              }`}
                                            >
                                              {option.name}
                                            </p>

                                            <p
                                              className={`shrink-0 text-sm font-semibold ${
                                                optionSelected
                                                  ? "text-white"
                                                  : "text-zinc-900"
                                              }`}
                                            >
                                              {formatCurrency(option.price)}
                                              {option.unit
                                                ? ` / ${option.unit}`
                                                : ""}
                                            </p>
                                          </div>

                                          {option.description && (
                                            <p
                                              className={`mt-1.5 text-xs leading-5 ${
                                                optionSelected
                                                  ? "text-white/50"
                                                  : "text-zinc-500"
                                              }`}
                                            >
                                              {option.description}
                                            </p>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* ==================================================
                              REQUIRED FIELDS
                          =================================================== */}

                          {requiredFields.length > 0 && (
                            <div
                              className={`${
                                hasServiceLevelPricing
                                  ? "mt-7 border-t border-zinc-100 pt-7"
                                  : ""
                              }`}
                            >
                              <div>
                                <p className="text-sm font-medium text-zinc-900">
                                  Details
                                </p>
                              </div>

                              <div className="mt-6 space-y-6">
                                {requiredFields.map((field) => (
                                  <div key={field.name}>
                                    <DynamicField
                                      field={field}
                                      value={item.formData?.[field.name]}
                                      onChange={(fieldName, value) =>
                                        handleFieldChange(
                                          selectedIndex,
                                          fieldName,
                                          value,
                                        )
                                      }
                                    />
                                    {renderAdCreditForField(field, service)}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* ==================================================
                              OPTIONAL FIELDS
                          =================================================== */}

                          {optionalFields.length > 0 && (
                            <div
                              className={`${
                                hasServiceLevelPricing ||
                                requiredFields.length > 0
                                  ? "mt-7 border-t border-zinc-100 pt-7"
                                  : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  toggleOptionalField(`service:${serviceId}`)
                                }
                                className="flex w-full items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-left transition hover:border-zinc-300 hover:bg-white"
                              >
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-medium text-zinc-900">
                                      Optional details
                                    </p>

                                    <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-xs font-medium text-zinc-500">
                                      {optionalFields.length} fields
                                    </span>
                                  </div>
                                </div>

                                {openOptionalFields[`service:${serviceId}`] ? (
                                  <ChevronUp
                                    size={17}
                                    className="shrink-0 text-zinc-400"
                                  />
                                ) : (
                                  <ChevronDown
                                    size={17}
                                    className="shrink-0 text-zinc-400"
                                  />
                                )}
                              </button>

                              {openOptionalFields[`service:${serviceId}`] && (
                                <div className="mt-6 space-y-6 rounded-xl border border-zinc-100 bg-zinc-50/40 p-4 sm:p-5">
                                  {optionalFields.map((field) => (
                                    <div key={field.name}>
                                      <DynamicField
                                        field={field}
                                        value={item.formData?.[field.name]}
                                        onChange={(fieldName, value) =>
                                          handleFieldChange(
                                            selectedIndex,
                                            fieldName,
                                            value,
                                          )
                                        }
                                      />
                                      {renderAdCreditForField(field, service)}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* ==================================================
                              REPEATABLE GROUPS
                          =================================================== */}

                          {repeatableGroups.length > 0 && (
                            <div
                              className={`${
                                hasServiceLevelPricing ||
                                requiredFields.length > 0 ||
                                optionalFields.length > 0
                                  ? "mt-7 border-t border-zinc-100 pt-7"
                                  : ""
                              }`}
                            >
                              {!isRepeatableOnlyService(item.service) && (
                                <div>
                                  <p className="text-xs font-medium text-zinc-400">
                                    Repeated configurations
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-zinc-500">
                                    Add multiple independent configurations
                                    where required.
                                  </p>
                                </div>
                              )}

                              <div className="mt-5 space-y-5">
                                {repeatableGroups.map((group) => (
                                  <RepeatableGroup
                                    key={group.name}
                                    group={group}
                                    service={item.service}
                                    entries={item.formData?.[group.name]}
                                    disabled={submitting}
                                    onAdd={() =>
                                      handleRepeatableAdd(selectedIndex, group)
                                    }
                                    onRemove={(entryIndex) =>
                                      handleRepeatableRemove(
                                        selectedIndex,
                                        group,
                                        entryIndex,
                                      )
                                    }
                                    onFieldChange={(
                                      entryIndex,
                                      fieldName,
                                      value,
                                    ) =>
                                      handleRepeatableFieldChange(
                                        selectedIndex,
                                        group,
                                        entryIndex,
                                        fieldName,
                                        value,
                                      )
                                    }
                                    onPricingOptionChange={(
                                      entryIndex,
                                      pricingGroupName,
                                      option,
                                    ) =>
                                      handleRepeatableEntryPricingOptionChange(
                                        selectedIndex,
                                        group,
                                        entryIndex,
                                        pricingGroupName,
                                        option,
                                      )
                                    }
                                    onPricingQuantityChange={(
                                      entryIndex,
                                      pricingGroupName,
                                      nextQuantity,
                                    ) =>
                                      handleRepeatableEntryPricingQuantityChange(
                                        selectedIndex,
                                        group,
                                        entryIndex,
                                        pricingGroupName,
                                        nextQuantity,
                                      )
                                    }
                                    openOptionalFields={openOptionalFields}
                                    toggleOptionalField={toggleOptionalField}
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          {/* No configuration */}

                          {!pricingOptions.length &&
                            !requiredFields.length &&
                            !optionalFields.length &&
                            !repeatableGroups.length && (
                              <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-5 py-8 text-center">
                                <p className="text-sm text-zinc-500">
                                  No additional configuration is required for
                                  this service.
                                </p>
                              </div>
                            )}

                          {/* Selected service amount */}

                          <div className="mt-7 flex items-center justify-between gap-4 border-t border-zinc-100 pt-5">
                            <div>
                              <p className="text-sm text-zinc-600">{isCustomUnpricedItem(item) ? "Price confirmed later" : "Estimate"}</p>
                            </div>

                            <p className="shrink-0 text-lg font-semibold text-zinc-900">
                              {isCustomUnpricedItem(item)
                                ? "Custom"
                                : formatCurrency(itemAmount)}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              {loadingServiceId && (
                <div className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
                  <Loader2 size={13} className="animate-spin" />
                  Loading service configuration...
                </div>
              )}
            </section>}

            {/* ==============================================================
                GLOBAL ADDITIONAL REQUIREMENTS
            ============================================================== */}

            {orderItems.length > 0 && (
              <>
                {stage === "brief" && <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-7">

                  <h2
                    id="new-order-requirements-label"
                    className="text-lg font-semibold text-zinc-900"
                  >
                    Additional requirements
                  </h2>

                  <p className="mt-1.5 text-sm leading-6 text-zinc-500">
                    Optional instructions that apply to the complete order.
                  </p>

                  <textarea
                    aria-labelledby="new-order-requirements-label"
                    value={additionalRequirements}
                    onChange={(event) =>
                      setAdditionalRequirements(event.target.value)
                    }
                    rows={5}
                    placeholder="Is there anything else you'd like us to know?"
                    className="mt-5 w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-sm leading-6 text-zinc-900 outline-none transition-all duration-200 placeholder:text-zinc-400 hover:border-zinc-300 focus:border-zinc-400 focus:bg-white focus:ring-4 focus:ring-zinc-900/[0.04]"
                  />

                  <p className="mt-2 text-xs text-zinc-500">References, deadlines or preferences.</p>
                </section>}

                {stage === "review" && <section aria-labelledby="new-order-recap-title" className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-7">
                  <div className="flex items-start justify-between gap-3">
                    <h2 id="new-order-recap-title" className="text-lg font-semibold text-zinc-900">Your order</h2>
                    <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact" onClick={() => goToStage("brief")}>Edit brief</button>
                  </div>
                  <ul className="mt-4 divide-y divide-zinc-100">
                    {orderItems.map((item, index) => (
                      <li key={String(item.service._id)} className="flex items-start justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-900">{item.service.name}</p>
                          {getQuantityInfo(item) && <p className="mt-0.5 text-xs text-zinc-500">{getQuantityInfo(item).quantity} {getQuantityInfo(item).unit}</p>}
                        </div>
                        <p className="shrink-0 text-sm tabular-nums">
                          {isCustomUnpricedItem(item)
                            ? <span className="text-zinc-600">Price confirmed later</span>
                            : <span className="font-semibold text-zinc-900">{formatCurrency(itemEstimates[index] || 0)}</span>}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 border-t border-zinc-100 pt-3">
                    <p className="text-xs font-medium text-zinc-500">Additional requirements</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-zinc-700 [overflow-wrap:anywhere]">{additionalRequirements.trim() || "None added."}</p>
                  </div>
                </section>}

                {/* ==========================================================
                    PAYMENT: on wide screens the sticky summary holds the payment
                    choice and the Place order button, so this copy is for phones
                    and tablets only.
                =========================================================== */}

                {stage === "review" && <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-7 lg:hidden">

                  <h2 className="text-lg font-semibold text-zinc-900">
                    Payment method
                  </h2>

                  <p className="mt-1.5 text-sm leading-6 text-zinc-500">
                    Choose how you'd like to complete the payment.
                  </p>

                  <div
                    className={`mt-5 grid gap-3 ${allowMonthEndPayment || forAdmin ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
                  >
                    <PaymentOption
                      selected={paymentMethod === "cod"}
                      onClick={() => selectPaymentMethod("cod")}
                      icon={Banknote}
                      title="Cash Payment"
                      description="Pay after your order is processed."
                    />

                    {!forAdmin && (
                    <PaymentOption
                      selected={paymentMethod === "online"}
                      onClick={() => selectPaymentMethod("online")}
                      icon={CreditCard}
                      title="Pay Online"
                      description={
                        hasCustomUnpricedService
                          ? "Available when the order has a payable amount."
                          : `Secure Razorpay payment · ${paymentPricing?.online ?? "Loading"}% GST`
                      }
                      disabled={hasCustomUnpricedService && subtotal <= 0}
                    />
                    )}

                    <PaymentOption
                      selected={paymentMethod === "cheque"}
                      onClick={() => selectPaymentMethod("cheque")}
                      icon={Landmark}
                      title="Cheque"
                      description="Choose how the cheque will be collected."
                    />
                    {allowMonthEndPayment && (
                      <PaymentOption
                        selected={paymentMethod === "month_end"}
                        onClick={() => selectPaymentMethod("month_end")}
                        icon={CalendarDays}
                        title="Pay on Month-End"
                        description="Payment is due at the end of the month."
                      />
                    )}
                  </div>
                  {allowMonthEndPayment && (
                    <p className="mt-3 text-xs leading-5 text-zinc-500">
                      Your account is eligible for Pay on Month-End. Place your
                      order now and pay at the end of the month.
                    </p>
                  )}
                  {paymentMethod === "month_end" && !allowMonthEndPayment && (
                    <p
                      role="alert"
                      className="mt-3 text-xs leading-5 text-red-600"
                    >
                      Pay on Month-End is no longer enabled. Choose another
                      payment method.
                    </p>
                  )}

                  {paymentMethod === "cheque" && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <ChequeOption
                        selected={chequeType === "with_gst"}
                        onClick={() => setChequeType("with_gst")}
                        title="Cheque — With GST"
                        description={`Bank-deposited cheque with ${paymentPricing?.chequeWithGst ?? "Loading"}% GST.`}
                      />
                      <ChequeOption
                        selected={chequeType === "direct_collection"}
                        onClick={() => setChequeType("direct_collection")}
                        title="Self Cash Cheque"
                        description={`${paymentPricing?.chequeDirectCollection ?? "Loading"}% GST for self cash cheque.`}
                      />
                    </div>
                  )}

                  {draftTotalCheck}

                  <div className="mt-5 grid gap-2 sm:grid-cols-[auto_minmax(0,1fr)]">
                    {!forAdmin && (
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={
                          draftBusy ||
                          submitting ||
                          !orderItems.length ||
                          Boolean(loadingServiceId)
                        }
                        className="dashboard-action dashboard-action--secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {draftBusy ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Save size={16} />
                        )}
                        {editingDraftId ? "Update draft" : "Save draft"}
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={
                        submitting ||
                        draftQuoteLoading ||
                        draftBusy ||
                        Boolean(
                          editingDraftId &&
                          currentDraftQuote &&
                          !currentDraftQuote.confirmed,
                        ) ||
                        currentCouponLoading ||
                        Boolean(
                          appliedCouponCode &&
                          (!hasCurrentCouponQuote || currentCouponError),
                        ) ||
                        (["online", "month_end"].includes(paymentMethod) &&
                          (paymentPricingLoading || !paymentPricing)) ||
                        (paymentMethod === "month_end" &&
                          !allowMonthEndPayment) ||
                        Boolean(loadingServiceId) ||
                        !orderItems.length ||
                        (paymentMethod === "online" &&
                          estimatedTotal <= 0 &&
                          adCreditTotal === 0)
                      }
                      className="dashboard-action dashboard-action--primary group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3.5 text-sm font-semibold text-white transition-all duration-(--hub-move) ease-out hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting || draftQuoteLoading ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          {submitting ? "Processing..." : "Checking price..."}
                        </>
                      ) : (
                        <>
                          <span>
                            {editingDraftId && !currentDraftQuote
                              ? "Review current total"
                              : paymentMethod === "online"
                                ? "Continue to payment"
                                : "Place order"}
                          </span>

                          <ArrowRight
                            size={17}
                            className="transition-transform duration-200 group-hover:translate-x-0.5"
                          />
                        </>
                      )}
                    </button>
                  </div>

                  {(paymentMethod === "online" ||
                    (paymentMethod === "cheque" && chequeType)) && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50 px-4 py-3.5">
                      <Info
                        size={15}
                        className="mt-0.5 shrink-0 text-zinc-400"
                      />

                      <p className="text-xs leading-5 text-zinc-500">
                        {paymentMethod === "online"
                          ? `Online payments include ${gstRate}% GST on the order subtotal.`
                          : chequeType === "with_gst"
                            ? `This cheque option includes ${gstRate}% GST on the order subtotal.`
                            : `Self Cash Cheque currently uses ${gstRate}% GST. Confirm this treatment with your accountant.`}
                      </p>
                    </div>
                  )}
                </section>}
              </>
            )}
          </div>

          {/* ================================================================
              RIGHT SUMMARY
          ================================================================= */}

          <aside
            id="new-order-summary"
            tabIndex={-1}
            aria-label="Order summary"
            className="scroll-mt-28 order-summary-scroll min-w-0 self-start lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
          >
            {orderItems.length === 0 ? (
              <section className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 sm:p-7">
                <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-300">
                    <CreditCard size={20} />
                  </div>

                  <h2 className="mt-4 text-base font-semibold text-zinc-800">
                    Summary
                  </h2>

                  <p className="mt-2 max-w-[260px] text-sm leading-6 text-zinc-400">
                    Pick a service to see the price.
                  </p>
                </div>
              </section>
            ) : (
              <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
                <div className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-zinc-500">
                        Order summary
                      </p>

                      <h2 className="mt-1.5 text-lg font-semibold text-zinc-900">
                        {orderItems.length}{" "}
                        {orderItems.length === 1 ? "service" : "services"}
                      </h2>
                    </div>

                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-600">
                      <CreditCard size={16} />
                    </div>
                  </div>

                  <div className="mt-6 space-y-3">
                    {orderItems.map((item, index) => {
                      const itemAmount = itemEstimates[index] || 0;
                      const serviceId = String(item.service._id);
                      const expanded = expandedSummaryServices.has(serviceId);
                      const serviceCouponLine =
                        currentCouponQuote?.serviceBreakdown?.find(
                          (line) => String(line.serviceId) === serviceId,
                        );
                      const discountedItemAmount = serviceCouponLine
                        ? Number(serviceCouponLine.discountedAmount)
                        : itemAmount;

                      const selectedOptions = item.isGroupedPricing
                        ? Object.values(
                            item.selectedPricingOptions || {},
                          ).filter(Boolean)
                        : item.selectedPricingOption
                          ? [item.selectedPricingOption]
                          : [];

                      const quantityInfo = getQuantityInfo(item);
                      const gridPricingMode = getGridPricingMode(
                        item.service,
                        item.formData?.pricingMode,
                      );
                      const repeatableGroups = getRepeatableGroups(
                        item.service,
                      );
                      const hasBasePriceLine =
                        selectedOptions.length === 0 &&
                        Number(item.service.basePrice || 0) > 0 &&
                        item.service.pricingType !== "custom";

                      return (
                        <article
                          key={serviceId}
                          className={`
                              w-full rounded-xl border p-3.5
                              transition-all duration-200
                              ${
                                index === activeServiceIndex
                                  ? "border-zinc-200 bg-zinc-100"
                                  : "border-zinc-200 bg-zinc-50"
                              }
                            `}
                        >
                          <div className="flex items-start gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveServiceIndex(index)}
                              className="min-w-0 flex-1 rounded-lg text-left"
                            >
                              <p className="text-xs text-zinc-500">
                                Service {index + 1}
                              </p>

                              <p className="mt-1 truncate text-sm font-medium text-zinc-900">
                                {item.service.name}
                              </p>

                              {quantityInfo.hasQuantity && (
                                <p className="mt-1 text-xs text-zinc-500">
                                  Qty {quantityInfo.quantity}{" "}
                                  {quantityInfo.unit || ""}
                                  {gridPricingMode &&
                                    ` · ${quantityInfo.quantity * gridPricingMode.itemsPerUnit} posts`}
                                </p>
                              )}
                            </button>

                            <div className="shrink-0 pt-3 text-right">
                              {serviceCouponLine?.discountAmount > 0 && (
                                <p className="text-xs text-zinc-500 line-through">
                                  {formatCurrency(itemAmount)}
                                </p>
                              )}
                              <p className="text-sm font-medium text-zinc-900">
                                {isCustomUnpricedItem(item)
                                  ? "Custom"
                                  : formatCurrency(discountedItemAmount)}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={submitting || Boolean(loadingServiceId)}
                              onClick={() => handleToggleService(serviceId)}
                              aria-label={`Remove ${item.service.name} from order`}
                              title={`Remove ${item.service.name} from order`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 size={16} aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              aria-expanded={expanded}
                              aria-label={`${expanded ? "Hide" : "Show"} ${item.service.name} pricing details`}
                              onClick={() =>
                                setExpandedSummaryServices((current) => {
                                  const next = new Set(current);
                                  if (next.has(serviceId)) {
                                    next.delete(serviceId);
                                  } else {
                                    next.add(serviceId);
                                  }
                                  return next;
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900"
                            >
                              {expanded ? (
                                <ChevronUp size={16} aria-hidden="true" />
                              ) : (
                                <ChevronDown size={16} aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          {expanded && (
                            <div className="mt-3 space-y-3 border-t border-zinc-200 pt-3">
                              {selectedOptions.length > 0 &&
                                selectedOptions.map((option) => {
                                  const groupKey =
                                    String(option.group || "").trim() ||
                                    "__ungrouped__";
                                  const optionQuantity = item.isGroupedPricing
                                    ? getGroupedOptionQuantity(
                                        item,
                                        groupKey,
                                        option,
                                      )
                                    : getItemQuantity(item);
                                  const lineTotal =
                                    Number(option.price || 0) * optionQuantity;

                                  return (
                                    <div
                                      key={option._id}
                                      className="flex items-start justify-between gap-3"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-xs text-zinc-700">
                                          {option.name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-zinc-500">
                                          {optionQuantity} ×{" "}
                                          {formatCurrency(option.price)} /{" "}
                                          {option.unit || "unit"}
                                        </p>
                                      </div>
                                      <p className="shrink-0 text-xs text-zinc-700">
                                        {formatCurrency(lineTotal)}
                                      </p>
                                    </div>
                                  );
                                })}

                              {hasBasePriceLine && (
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-xs text-zinc-700">
                                      {item.service.pricingType === "fixed"
                                        ? "Service price"
                                        : item.service.name}
                                    </p>
                                    <p className="mt-0.5 text-xs text-zinc-500">
                                      {quantityInfo.quantity} ×{" "}
                                      {formatCurrency(
                                        gridPricingMode?.unitPrice ??
                                          item.service.basePrice,
                                      )}{" "}
                                      /{" "}
                                      {gridPricingMode?.unit ||
                                        item.service.unit ||
                                        "unit"}
                                      {gridPricingMode &&
                                        ` · ${gridPricingMode.label} · ${gridPricingMode.itemsPerUnit} posts per unit`}
                                    </p>
                                  </div>
                                  <p className="shrink-0 text-xs text-zinc-700">
                                    {formatCurrency(
                                      Number(
                                        gridPricingMode?.unitPrice ??
                                          item.service.basePrice ??
                                          0,
                                      ) *
                                        (item.service.pricingType === "fixed"
                                          ? 1
                                          : quantityInfo.quantity),
                                    )}
                                  </p>
                                </div>
                              )}

                              {repeatableGroups.map((group) => {
                                const entries = Array.isArray(
                                  item.formData?.[group.name],
                                )
                                  ? item.formData[group.name]
                                  : [];
                                const pricingGroups =
                                  getRepeatableGroupPricingGroups(
                                    item.service,
                                    group,
                                  );

                                return entries.map((entry, entryIndex) => {
                                  const selectedEntryOptions =
                                    pricingGroups.flatMap((pricingGroup) => {
                                      const selectedId =
                                        entry?.pricingOptions?.[
                                          pricingGroup.name
                                        ];
                                      const option = pricingGroup.options.find(
                                        (candidate) =>
                                          String(candidate._id) ===
                                          String(selectedId),
                                      );

                                      if (!option) {
                                        return [];
                                      }

                                      const rules = getQuantityRules(
                                        item.service,
                                        option,
                                      );
                                      const rawQuantity =
                                        entry?.pricingQuantities?.[
                                          pricingGroup.name
                                        ];
                                      const optionQuantity =
                                        rawQuantity !== undefined &&
                                        rawQuantity !== null
                                          ? Number(rawQuantity)
                                          : rules.minQuantity;

                                      return [
                                        {
                                          option,
                                          quantity: optionQuantity,
                                          lineTotal:
                                            Number(option.price || 0) *
                                            optionQuantity,
                                        },
                                      ];
                                    });
                                  const entryFieldPrice = getFieldValuesPrice(
                                    getActiveFieldsForRepeatableEntry(
                                      item.service,
                                      group,
                                      entry,
                                    ),
                                    entry?.fields || entry,
                                  );
                                  const entryPricingTotal =
                                    getRepeatableEntryPricingTotal(
                                      item.service,
                                      group,
                                      entry,
                                    ) + entryFieldPrice;

                                  return (
                                    <div
                                      key={`${group.name}-${entryIndex}`}
                                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                                    >
                                      <div className="mb-2 flex items-center justify-between gap-3">
                                        <p className="text-xs font-semibold text-zinc-700">
                                          {group.label || "Item"}{" "}
                                          {entryIndex + 1}
                                        </p>
                                        <p className="text-xs text-zinc-500">
                                          Reel subtotal{" "}
                                          {formatCurrency(entryPricingTotal)}
                                        </p>
                                      </div>

                                      {selectedEntryOptions.map(
                                        ({ option, quantity, lineTotal }) => (
                                          <div
                                            key={option._id}
                                            className="flex items-start justify-between gap-3 py-1"
                                          >
                                            <div className="min-w-0">
                                              <p className="truncate text-xs text-zinc-600">
                                                {option.name}
                                              </p>
                                              <p className="mt-0.5 text-xs text-zinc-500">
                                                {quantity} ×{" "}
                                                {formatCurrency(option.price)} /{" "}
                                                {option.unit || "unit"}
                                              </p>
                                            </div>
                                            <p className="shrink-0 text-xs text-zinc-600">
                                              {formatCurrency(lineTotal)}
                                            </p>
                                          </div>
                                        ),
                                      )}

                                      {entryFieldPrice > 0 && (
                                        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 pt-2">
                                          <p className="text-xs text-zinc-500">
                                            Applicable charges
                                          </p>
                                          <p className="text-xs text-zinc-600">
                                            {formatCurrency(entryFieldPrice)}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  );
                                });
                              })}

                              {getSelectedFieldsPrice(item) > 0 && (
                                <div className="flex items-center justify-between gap-3">
                                  <p className="text-xs text-zinc-500">
                                    Applicable charges
                                  </p>
                                  <p className="text-xs text-zinc-600">
                                    {formatCurrency(
                                      getSelectedFieldsPrice(item),
                                    )}
                                  </p>
                                </div>
                              )}

                              {serviceCouponLine && (
                                <div className="flex items-start justify-between gap-3 rounded-lg bg-zinc-50 px-2.5 py-2">
                                  <div>
                                    <p className="text-xs text-emerald-200/80">
                                      Coupon discount {serviceCouponLine.discountType === "combined" ? "(combined coupons)" : serviceCouponLine.discountType === "fixed" ? "(fixed amount)" : `(${serviceCouponLine.discountPercent}%)`}
                                    </p>
                                    {serviceCouponLine.optionBreakdown?.map(option => <p key={option.key} className="mt-1 text-xs text-zinc-700">{option.label}: -{formatCurrency(option.discountAmount)}</p>)}
                                    {serviceCouponLine.eligibleAmount <
                                      serviceCouponLine.originalAmount && (
                                      <p className="mt-0.5 text-xs text-zinc-500">
                                        Applied to{" "}
                                        {formatCurrency(
                                          serviceCouponLine.eligibleAmount,
                                        )}{" "}
                                        eligible charges
                                      </p>
                                    )}
                                  </div>
                                  <p className="shrink-0 text-xs font-medium text-emerald-200">
                                    −
                                    {formatCurrency(
                                      serviceCouponLine.discountAmount,
                                    )}
                                  </p>
                                </div>
                              )}

                              {itemAmount > 0 && (
                                <div className="flex items-center justify-between gap-3 border-t border-zinc-200 pt-2">
                                  <p className="text-xs text-zinc-500">
                                    {serviceCouponLine
                                      ? "After discount"
                                      : "Service subtotal"}
                                  </p>
                                  <p className="text-xs font-medium text-zinc-700">
                                    {formatCurrency(discountedItemAmount)}
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  <div className="mt-5 border-t border-zinc-200 pt-4">
                    <label
                      htmlFor="order-coupon-code"
                      className="text-xs font-medium text-zinc-500"
                    >
                      Discount coupon
                    </label>
                    <div className="mt-2 flex gap-2">
                      <input
                        id="order-coupon-code"
                        value={couponInput}
                        disabled={submitting || currentCouponLoading}
                        onChange={(event) =>
                          setCouponInput(event.target.value.toUpperCase())
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            if (couponInput.trim() && !currentCouponLoading && !submitting) addCoupon();
                          }
                        }}
                        placeholder="Enter coupon code"
                        className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm !text-zinc-900 caret-current outline-none placeholder:normal-case placeholder:text-zinc-400 focus:border-zinc-400 disabled:opacity-60"
                      />
                      <button type="button" disabled={!couponInput.trim() || !orderItems.length || currentCouponLoading || submitting}
                        onClick={addCoupon} className="dashboard-action dashboard-action--primary shrink-0">
                        Add coupon
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-zinc-600">Up to five coupons, applied before GST.</p>
                    {appliedCouponCode && <div className="mt-3 space-y-2">
                      {appliedCouponCode.split(",").map((code, index) => {
                        const quote = currentCouponQuote?.coupons?.find(entry => entry.code === code);
                        return <div key={code} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 p-2 text-xs text-zinc-700">
                          <span>{index + 1}. {code}{quote ? `: -${formatCurrency(quote.discountTotal)}` : currentCouponError ? " (review coupon error)" : " (checking eligibility)"}</span>
                          <button type="button" disabled={submitting} aria-label={`Remove coupon ${code}`} className="dashboard-action dashboard-action--tertiary"
                            onClick={() => { setAppliedCouponCode(appliedCouponCode.split(",").filter(value => value !== code).join(",")); setCouponQuote(null); setCouponError(""); setCouponLoading(false); }}>Remove</button>
                        </div>;
                      })}
                    </div>}

                    {currentCouponQuote?.coupons?.length > 1 && <div className="mt-3 space-y-2 text-xs text-zinc-700">
                      {currentCouponQuote.coupons.map(coupon => <div key={coupon.code}>
                        <p className="font-medium">{coupon.code}</p>
                        {coupon.serviceBreakdown.filter(line => line.discountAmount > 0).map(line => <p key={line.serviceId}>{line.serviceName}: -{formatCurrency(line.discountAmount)}{line.optionBreakdown?.length ? ` (${line.optionBreakdown.map(option => option.label).join(", ")})` : ""}</p>)}
                      </div>)}
                    </div>}
                    {currentCouponLoading && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
                        <Loader2 size={13} className="animate-spin" />
                        Checking coupon against your order...
                      </p>
                    )}
                    {currentCouponError && !currentCouponLoading && (
                      <p className="mt-2 text-xs text-red-300">
                        {currentCouponError}
                      </p>
                    )}
                    {hasCurrentCouponQuote && !currentCouponLoading && (
                      <p className="mt-2 text-xs text-emerald-200">
                        {currentCouponQuote.code} applied successfully.
                      </p>
                    )}
                  </div>

                  <div className="mt-5 space-y-3 border-t border-zinc-200 pt-5">
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-xs text-zinc-500">
                        {hasCurrentCouponQuote
                          ? "Original subtotal"
                          : "Subtotal"}
                      </p>

                      <p className="text-sm font-medium text-zinc-900">
                        {formatCurrency(subtotal)}
                      </p>
                    </div>

                    {hasCurrentCouponQuote && (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-xs text-emerald-200/80">
                              Coupon {currentCouponQuote.code}
                            </p>
                            <p className="mt-0.5 text-xs text-zinc-500">
                              Eligible service / option discounts
                            </p>
                          </div>
                          <p className="text-sm font-medium text-emerald-200">
                            −{formatCurrency(couponDiscountTotal)}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <p className="text-xs text-zinc-500">
                            {adCreditTotal > 0
                              ? "Subtotal after coupon"
                              : "Taxable subtotal"}
                          </p>
                          <p className="text-sm font-medium text-zinc-900">
                            {formatCurrency(subtotalBeforeAdCredit)}
                          </p>
                        </div>
                        <div className="space-y-1 border-l border-zinc-200 pl-3">
                          {currentCouponQuote.serviceBreakdown
                            .filter((line) => line.discountAmount > 0)
                            .map((line) => (
                              <div
                                key={line.serviceId}
                                className="flex justify-between gap-3 text-xs text-zinc-500"
                              >
                                <span className="truncate">
                                  {line.serviceName} ({line.discountType === "combined" ? "combined coupons" : line.discountType === "fixed" ? "fixed amount" : `${line.discountPercent}%`})
                                  {line.optionBreakdown?.map(option => <span key={option.key} className="block whitespace-normal">{option.label}: -{formatCurrency(option.discountAmount)}</span>)}
                                </span>
                                <span className="shrink-0">
                                  −{formatCurrency(line.discountAmount)}
                                </span>
                              </div>
                            ))}
                        </div>
                      </>
                    )}

                    {adCreditTotal > 0 && (
                      <div className="flex items-center justify-between text-sm text-emerald-300">
                        <span>Ad credit applied</span>
                        <span>-{formatCurrency(adCreditTotal)}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-xs text-zinc-500">
                          GST
                          {hasCurrentCouponQuote ? " on taxable subtotal" : ""}
                        </p>

                        <p className="mt-0.5 text-xs text-zinc-500">
                          {gstRate === null
                            ? paymentMethod === "cheque" && chequeType
                              ? "Loading tax rate"
                              : paymentMethod === "cheque"
                                ? "Choose a cheque type"
                                : "Loading tax rate"
                            : paymentMethod === "cod"
                              ? `${gstRate}% for Cash Payment`
                              : paymentMethod === "cheque" &&
                                  chequeType === "direct_collection"
                                ? `${gstRate}% for Self Cash Cheque`
                                : `${gstRate}% on subtotal`}
                        </p>
                      </div>

                      <p className="text-sm font-medium text-zinc-900">
                        {gstRate === null ? "—" : formatCurrency(gstAmount)}
                      </p>
                    </div>

                    <div className="flex items-end justify-between gap-4 border-t border-zinc-200 pt-5">
                      <div>
                        <p className="text-xs text-zinc-500">Estimated total</p>

                        {hasCustomUnpricedService && (
                          <p className="mt-1 text-xs leading-4 text-zinc-500">
                            Final pricing will be confirmed by our team.
                          </p>
                        )}
                      </div>

                      <p className="shrink-0 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
                        {hasCustomUnpricedService
                          ? "Custom"
                          : estimatedTotal === null
                            ? "Loading"
                            : formatCurrency(estimatedTotal)}
                      </p>
                    </div>
                  </div>

                  {/* Beside the form (wide screens) this is the one payment choice; below that width the form's own section takes over. */}
                  <div className="mt-5 hidden border-t border-zinc-200 pt-4 lg:block">
                    {stage === "review" && <>
                    <p className="mb-2.5 text-xs font-medium text-zinc-500">
                      Payment method
                    </p>

                    <div
                      className={`grid gap-2 ${allowMonthEndPayment || forAdmin ? "grid-cols-2" : "grid-cols-3"}`}
                    >
                      <PaymentMethodChip
                        selected={paymentMethod === "cod"}
                        onClick={() => selectPaymentMethod("cod")}
                        icon={Banknote}
                        label="Cash"
                      />
                      {!forAdmin && (
                      <PaymentMethodChip
                        selected={paymentMethod === "online"}
                        onClick={() => selectPaymentMethod("online")}
                        icon={CreditCard}
                        label="Online"
                        disabled={hasCustomUnpricedService && subtotal <= 0}
                      />
                      )}
                      <PaymentMethodChip
                        selected={paymentMethod === "cheque"}
                        onClick={() => selectPaymentMethod("cheque")}
                        icon={Landmark}
                        label="Cheque"
                      />
                      {allowMonthEndPayment && (
                        <PaymentMethodChip
                          selected={paymentMethod === "month_end"}
                          onClick={() => selectPaymentMethod("month_end")}
                          icon={CalendarDays}
                          label="Month end"
                        />
                      )}
                    </div>
                    {allowMonthEndPayment && (
                      <p className="mt-2 text-xs leading-4 text-zinc-600">
                        Eligible for month-end payment. Payment is due at the
                        end of the month.
                      </p>
                    )}

                    {paymentMethod === "cheque" && (
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <ChequeOption
                          compact
                          selected={chequeType === "with_gst"}
                          onClick={() => setChequeType("with_gst")}
                          title="With GST"
                        />
                        <ChequeOption
                          compact
                          selected={chequeType === "direct_collection"}
                          onClick={() => setChequeType("direct_collection")}
                          title="Self Cash Cheque"
                        />
                      </div>
                    )}
                    {draftTotalCheck}
                    </>}

                    {!forAdmin && (
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={
                          draftBusy ||
                          submitting ||
                          !orderItems.length ||
                          Boolean(loadingServiceId)
                        }
                        className={`dashboard-action dashboard-action--secondary ${stage === "review" ? "mt-3" : ""} flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        {draftBusy ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Save size={14} />
                        )}
                        {editingDraftId ? "Update draft" : "Save draft"}
                      </button>
                    )}
                    {stage !== "review" ? (
                      <button type="button" onClick={() => goForwardTo(nextStage.key)} disabled={Boolean(loadingServiceId) || draftBusy}
                        className="dashboard-action dashboard-action--primary mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50">
                        Continue to {nextStage.label.toLowerCase()}
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    ) : (
                    <button
                      type="submit"
                      disabled={placeBlocked}
                      className="dashboard-action dashboard-action--primary mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting || draftQuoteLoading ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          {submitting ? "Processing..." : "Checking price..."}
                        </>
                      ) : (
                        <>
                          {placeLabel}
                          <ArrowRight size={14} aria-hidden="true" />
                        </>
                      )}
                    </button>
                    )}
                  </div>
                </div>
              </section>
            )}
          </aside>
        </div>
      </form>
      {orderItems.length > 0 && (
        <nav className="mobile-order-review" aria-label="Order review shortcut">
          <div className="min-w-0">
            <p className="text-xs text-zinc-500">Estimated total</p>
            <p className="text-base font-semibold text-zinc-900">
              {hasCustomUnpricedService
                ? "Custom pricing"
                : estimatedTotal === null
                  ? "Loading..."
                  : formatCurrency(estimatedTotal)}
            </p>
          </div>
          {stage !== "review" ? (
            <button type="button" onClick={() => goForwardTo(nextStage.key)} disabled={Boolean(loadingServiceId) || draftBusy}
              className="dashboard-action dashboard-action--primary shrink-0">
              {stage === "choose" ? "Continue" : "Review"} <ArrowRight size={15} aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" form="new-order-form" disabled={placeBlocked}
              className="dashboard-action dashboard-action--primary shrink-0">
              {submitting || draftQuoteLoading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}
              {submitting ? "Processing..." : draftQuoteLoading ? "Checking price..." : placeLabel}
              {!submitting && !draftQuoteLoading && <ArrowRight size={15} aria-hidden="true" />}
            </button>
          )}
        </nav>
      )}
    </div>
  );
};

export default NewOrder;
