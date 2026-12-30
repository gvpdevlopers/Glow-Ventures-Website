import useAsyncResource from "../../hooks/useAsyncResource";
import { useConfirm } from "../../components/confirmContext";
import ActiveFilters from "../../components/ActiveFilters";
import FormFeedback from "../../components/FormFeedback";
import CustomSelect from "../../components/CustomSelect";
import RowMenu from "../../components/RowMenu";
import { useCallback, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Power,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import useHiddenIds from "../../hooks/useHiddenIds";
import { withUndo } from "../../utils/undo";

import couponService from "../../services/couponService";
import { CompactBand, RefreshButton, SidePanel } from "../../components/dash";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { ListLoading, ListSearch, QuickViews, PhoneFilters } from "../../components/dash/list";
import { sortItems, useListParams } from "../../components/dash/listState";
import DateField from "../../components/dash/DateField";
import { FieldError, FormSection } from "../../components/dash/form";
import { matchField, useFieldErrors } from "../../components/dash/formState";
import { formatRupees } from "../../utils/money";


const emptyForm = {
  scope: "service",
  discountType: "percentage",
  discountValue: "0",
  code: "",
  serviceDiscounts: [],
  expiresAt: "",
  totalUsageLimit: "",
  perClientUsageLimit: "",
  minimumOrderAmount: "0",
  isActive: true,
};

const errorMessage = (error) =>
  error?.response?.data?.message || error?.message || "Something went wrong.";

const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";

const toDateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const todayIso = () => toDateInputValue(new Date()).slice(0, 10);
const formatExpiryTime = (value) => {
  const [hours, minutes] = (value.slice(11, 16) || "23:59").split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

const SERVICE_CATEGORY_TABS = [
  { key: "content", label: "Content & Ads" },
  { key: "seo", label: "SEO" },
  { key: "development", label: "Development" },
];

const getServiceGroup = (service) => {
  const group = String(service?.serviceGroup || "").trim().toLowerCase();
  if (group === "content" || group === "seo" || group === "development") {
    return group;
  }

  const category = String(service?.category || "").trim().toLowerCase();
  if (category.includes("seo")) return "seo";
  if (category.includes("develop")) return "development";
  return "content";
};

// What a coupon does for a client right now. "Active" alone hid coupons that are switched on but
// expired or used up: switched off wins, then expired, then the use limit.
const COUPON_STATES = {
  available: { label: "Available", className: "bg-success-bg text-success", dot: "bg-success" },
  expired: { label: "Expired", className: "bg-warning-bg text-warning", dot: "bg-warning" },
  limit: { label: "Limit reached", className: "bg-warning-bg text-warning", dot: "bg-warning" },
  disabled: { label: "Disabled", className: "bg-surface-muted text-text-secondary", dot: "bg-text-muted" },
};
const couponState = (coupon) => {
  if (coupon.isActive === false) return "disabled";
  if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) return "expired";
  if (coupon.totalUsageLimit && Number(coupon.usageCount || 0) >= Number(coupon.totalUsageLimit)) return "limit";
  return "available";
};

const DEFAULTS = { q: "", status: "all", sort: "-created" };
const ALLOWED = { status: ["all", ...Object.keys(COUPON_STATES)], sort: ["-created", "code", "-uses"] };
const SORT_OPTIONS = [{ value: "-created", label: "Newest first" }, { value: "code", label: "Code, A to Z" }, { value: "-uses", label: "Most used" }];
const SORT_BY = { created: (coupon) => new Date(coupon.createdAt || 0).getTime(), code: (coupon) => coupon.code || "", uses: (coupon) => Number(coupon.usageCount || 0) };

const AdminCoupons = () => {
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const { filters, setFilter, setFilters, clear, filterCount } = useListParams(DEFAULTS, ALLOWED);
  const [formError, setFormError] = useState("");
  const { errors, formRef, fieldProps, showError, clearErrors } = useFieldErrors();
  const [panelOpen, setPanelOpen] = useState(false);
  const [openedWith, setOpenedWith] = useState("");
  // Deleted coupons are hidden at once and removed when the Undo toast closes.
  const [hiddenCoupons, hideCoupon] = useHiddenIds();
  const [togglingId, setTogglingId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [expandedUsageId, setExpandedUsageId] = useState("");
  const [usagesByCoupon, setUsagesByCoupon] = useState({});
  const [loadingUsageId, setLoadingUsageId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [activeServiceCategory, setActiveServiceCategory] = useState("content");

  const readData = useCallback(async () => {
    const [couponResponse, serviceResponse] = await Promise.all([
      couponService.listCoupons(), couponService.getTargets(),
    ]);
    return { coupons: couponResponse.coupons || [], services: serviceResponse.services || [] };
  }, []);
  const configureDiscounts = useCallback(({ services }) => {
    setForm((current) => ({ ...current, serviceDiscounts: services.map((service) => ({
      serviceId: String(service._id),
      ...current.serviceDiscounts.find((entry) => String(entry.serviceId) === String(service._id)),
      discountPercent: current.serviceDiscounts.find((entry) => String(entry.serviceId) === String(service._id))?.discountPercent ?? "0",
    })) }));
  }, []);
  const notifyLoadError = useCallback((error) => toast.error(errorMessage(error)), []);
  const { data: { coupons, services }, loading, error: loadError, reload: loadData } = useAsyncResource(readData,
    { initialData: { coupons: [], services: [] }, errorMessage: "Unable to load coupons and services.", onSuccess: configureDiscounts, onError: notifyLoadError });

  const sortedServices = useMemo(
    () =>
      [...services].sort(
        (left, right) =>
          Number(left.displayOrder || 0) - Number(right.displayOrder || 0),
      ),
    [services],
  );
  const visibleDiscountServices = useMemo(
    () => sortedServices.filter((service) => getServiceGroup(service) === activeServiceCategory),
    [sortedServices, activeServiceCategory],
  );

  const shownCoupons = useMemo(() => coupons.filter((coupon) => !hiddenCoupons.has(coupon._id)), [coupons, hiddenCoupons]);
  const filteredCoupons = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    return sortItems(shownCoupons.filter((coupon) => (!query || String(coupon.code || "").toLowerCase().includes(query))
      && (filters.status === "all" || couponState(coupon) === filters.status)), filters.sort, SORT_BY);
  }, [shownCoupons, filters]);
  const paged = usePaged(filteredCoupons, { size: 25, resetKey: JSON.stringify({ ...filters, sort: undefined }) });
  const stateCount = (state) => shownCoupons.filter((coupon) => state === "all" || couponState(coupon) === state).length;
  const views = [{ key: "all", label: "All coupons" }, ...Object.entries(COUPON_STATES).map(([key, state]) => ({ key, label: state.label }))]
    .map((view) => ({ ...view, count: stateCount(view.key), active: !filters.q.trim() && filters.status === view.key,
      onSelect: () => setFilters((current) => ({ ...current, q: "", status: view.key })) }));

  const blankForm = () => ({
    ...emptyForm,
    serviceDiscounts: sortedServices.map((service) => ({
      serviceId: String(service._id),
      discountPercent: "0",
    })),
  });

  /* Opens the side panel on a form, remembering it so closing with edits can ask first. */
  const openPanel = (nextForm, id = "") => {
    setForm(nextForm);
    setOpenedWith(JSON.stringify(nextForm));
    setEditingId(id);
    setFormError("");
    clearErrors();
    setPanelOpen(true);
  };

  const closePanel = async () => {
    if (saving) return;
    if (JSON.stringify(form) !== openedWith && !(await confirm({ title: "Discard your changes?", description: "Your edits to this coupon haven't been saved.", confirmLabel: "Discard", cancelLabel: "Keep editing", destructive: true }))) return;
    setPanelOpen(false);
    setEditingId("");
    setFormError("");
    clearErrors();
  };

  const changeDiscount = (serviceId, patch) => {
    setForm((current) => ({
      ...current,
      serviceDiscounts: current.serviceDiscounts.map((entry) =>
        entry.serviceId === serviceId
          ? { ...entry, ...patch }
          : entry,
      ),
    }));
  };

  const startEditing = (coupon) => {
    openPanel({
      scope: coupon.scope || "service",
      discountType: coupon.discountType || "percentage",
      discountValue: coupon.discountValue ?? "0",
      code: coupon.code,
      serviceDiscounts: sortedServices.map((service) => {
        const saved = coupon.serviceDiscounts?.find(
          (entry) => String(entry.serviceId) === String(service._id),
        );
        return {
          ...saved,
          serviceId: service._id,
          discountPercent: String(saved?.discountPercent ?? 0),
        };
      }),
      expiresAt: toDateInputValue(coupon.expiresAt),
      totalUsageLimit: coupon.totalUsageLimit ?? "",
      perClientUsageLimit: coupon.perClientUsageLimit ?? "",
      minimumOrderAmount: String(coupon.minimumOrderAmount ?? 0),
      isActive: coupon.isActive !== false,
    }, coupon._id);
  };

  const saveCoupon = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setFormError("");
    clearErrors();
    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        serviceDiscounts: (form.scope === "all" ? [] : form.serviceDiscounts.filter(entry => Number(entry.discountValue ?? entry.discountPercent) > 0)).map((entry) => ({
          ...entry,
          serviceId: entry.serviceId,
          discountPercent: Number(entry.discountPercent || 0),
        })),
        totalUsageLimit:
          form.totalUsageLimit === "" ? null : Number(form.totalUsageLimit),
        perClientUsageLimit:
          form.perClientUsageLimit === ""
            ? null
            : Number(form.perClientUsageLimit),
        minimumOrderAmount: Number(form.minimumOrderAmount || 0),
        expiresAt: form.expiresAt || null,
      };
      const response = editingId
        ? await couponService.updateCoupon(editingId, payload)
        : await couponService.createCoupon(payload);
      toast.success(response.message || "Coupon saved.");
      setPanelOpen(false);
      setEditingId("");
      await loadData();
    } catch (error) {
      const message = errorMessage(error);
      // A message about the code goes under the code; anything else shows at the end of the form.
      if (matchField(message, { code: /code/i })) showError("code", message);
      else { setFormError(message); toast.error(message); }
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon) => {
    if (togglingId) return;
    setTogglingId(coupon._id);
    try {
      const payload = {
        scope: coupon.scope || "service",
        discountType: coupon.discountType || "percentage",
        discountValue: coupon.discountValue ?? "0",
        code: coupon.code,
        serviceDiscounts: (coupon.serviceDiscounts || []).map((entry) => ({
          ...entry,
          serviceId: entry.serviceId,
          discountPercent: entry.discountPercent,
        })),
        expiresAt: coupon.expiresAt || null,
        totalUsageLimit: coupon.totalUsageLimit ?? null,
        perClientUsageLimit: coupon.perClientUsageLimit ?? null,
        minimumOrderAmount: coupon.minimumOrderAmount ?? 0,
        isActive: !coupon.isActive,
      };
      const response = await couponService.updateCoupon(coupon._id, payload);
      toast.success(response.message);
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setTogglingId("");
    }
  };

  const removeCoupon = (coupon) => {
    hideCoupon(coupon._id);
    withUndo({
      message: `Coupon ${coupon.code} deleted.`,
      commit: () => couponService.deleteCoupon(coupon._id),
      undo: () => hideCoupon(coupon._id, false),
      failed: errorMessage,
      done: () => loadData(true),
    });
  };

  const toggleUsage = async (couponId) => {
    if (expandedUsageId === couponId) {
      setExpandedUsageId("");
      return;
    }

    setExpandedUsageId(couponId);
    if (usagesByCoupon[couponId]) return;

    try {
      setLoadingUsageId(couponId);
      const response = await couponService.getCouponUsages(couponId);
      setUsagesByCoupon((current) => ({
        ...current,
        [couponId]: response.usages || [],
      }));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoadingUsageId("");
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-border bg-white px-3.5 py-3 text-sm text-text-primary outline-none transition placeholder:text-text-subtle focus:border-zinc-500";

  return (
    <>
    <CompactBand start title="Coupons"
      line={loading ? "Loading coupons…" : `${shownCoupons.length} ${shownCoupons.length === 1 ? "coupon" : "coupons"} · ${stateCount("available")} available to clients`}
      actions={<>
        <RefreshButton onClick={() => loadData(true)} busy={loading} />
        <button type="button" className="dashboard-action dashboard-action--primary" disabled={loading || sortedServices.length === 0} onClick={() => openPanel(blankForm())}>
          <Plus size={16} aria-hidden="true" />New coupon
        </button>
      </>} />
    <div className="max-w-(--page-data) space-y-6">

      <SidePanel open={panelOpen} onClose={closePanel} busy={saving}
        title={editingId ? `Edit ${form.code || "coupon"}` : "New coupon"}
        description="Choose eligible services or options, then set a percentage or fixed discount."
        footer={<>
          <button type="button" onClick={closePanel} disabled={saving} className="dashboard-action dashboard-action--secondary">Cancel</button>
          <button type="submit" form="coupon-form" disabled={saving || loading || sortedServices.length === 0} className="dashboard-action dashboard-action--primary">
            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {saving ? "Saving…" : editingId ? "Save changes" : "Create coupon"}
          </button>
        </>}>
      <form
        id="coupon-form"
        onSubmit={saveCoupon}
        aria-busy={saving}
        ref={formRef}
      >
        <FormSection title="Code and limits" description="Clients type the code at checkout. Leave a limit empty for no limit.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-text-body">
            Coupon code
            <input
              required
              data-modal-initial-focus
              maxLength={40}
              value={form.code}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  code: event.target.value.toUpperCase(),
                }))
              }
              placeholder="e.g. SOHAM"
              data-error-missing="Enter a code for clients to type."
              className={inputClass}
              {...fieldProps("code")}
            />
            <FieldError name="code" errors={errors} />
          </label>
          {/* Date only: a new expiry ends at 11:59 pm that day; an edited coupon keeps its saved time. */}
          <div className="text-xs font-medium text-text-body">
            <label htmlFor="coupon-expiry">Expiry date (optional)</label>
            <DateField id="coupon-expiry" value={form.expiresAt.slice(0, 10)} min={todayIso()}
              placeholder="No expiry"
              onChange={(event) => {
                const day = event.target.value;
                setForm((current) => ({
                  ...current,
                  expiresAt: day ? `${day}T${current.expiresAt.slice(11, 16) || "23:59"}` : "",
                }));
              }}
              className={inputClass} />
            {form.expiresAt && <span className="mt-1 block font-normal text-text-muted">Ends at {formatExpiryTime(form.expiresAt)} that day</span>}
          </div>
          <label className="text-xs font-medium text-text-body">
            Total uses (optional)
            <input
              type="number"
              min="1"
              step="1"
              value={form.totalUsageLimit}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  totalUsageLimit: event.target.value,
                }))
              }
              placeholder="Unlimited"
              className={inputClass}
              {...fieldProps("totalUsageLimit")}
            />
            <FieldError name="totalUsageLimit" errors={errors} />
          </label>
          <label className="text-xs font-medium text-text-body">
            Uses per client (optional)
            <input
              type="number"
              min="1"
              step="1"
              value={form.perClientUsageLimit}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  perClientUsageLimit: event.target.value,
                }))
              }
              placeholder="Unlimited"
              className={inputClass}
              {...fieldProps("perClientUsageLimit")}
            />
            <FieldError name="perClientUsageLimit" errors={errors} />
          </label>
          <label className="text-xs font-medium text-text-body sm:col-span-2">
            Minimum order amount (optional)
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.minimumOrderAmount}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  minimumOrderAmount: event.target.value,
                }))
              }
              placeholder="0"
              className={inputClass}
              {...fieldProps("minimumOrderAmount")}
            />
            <FieldError name="minimumOrderAmount" errors={errors} />
          </label>
          <label className="flex items-center gap-2 self-end rounded-xl border border-border px-3.5 py-3 text-sm text-text-secondary sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  isActive: event.target.checked,
                }))
              }
              className="dash-check"
            />
            Coupon is active
          </label>
        </div>
        </FormSection>

        <FormSection title="Discount" description="Fixed discounts apply once to the eligible charges, capped at their value. Ad spend is excluded.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><CustomSelect label="Discount scope" value={form.scope} onChange={scope => setForm(current => ({ ...current, scope }))}
            options={[{ value: "all", label: "All services" }, { value: "service", label: "Individual service" }, { value: "options", label: "Specific service options / add-ons" }]} /></div>
          {form.scope === "all" && <>
            <CustomSelect label="Discount type" value={form.discountType} onChange={discountType => setForm(current => ({ ...current, discountType }))}
              options={[{ value: "percentage", label: "Percentage" }, { value: "fixed", label: "Fixed amount (INR)" }]} />
            <label className="text-xs font-medium text-text-body">Discount value
              <input type="number" min="0.01" max={form.discountType === "percentage" ? 100 : undefined} step="0.01" required data-error-missing="Enter the discount." className={inputClass} value={form.discountValue} onChange={e => setForm(current => ({ ...current, discountValue: e.target.value }))} {...fieldProps("discountValue")} />
              <FieldError name="discountValue" errors={errors} />
            </label>
          </>}
        </div>
        {form.scope !== "all" && <fieldset className="mt-6">

          <legend className="text-sm font-semibold text-zinc-800">
            Service discounts
          </legend>
          <p className="mt-1 text-xs text-text-muted">Leave a service at zero to keep its full price.</p>
          <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-border bg-surface-soft p-1.5" role="tablist" aria-label="Service discount categories">
            {SERVICE_CATEGORY_TABS.map((category) => {
              const selected = activeServiceCategory === category.key;
              return (
                <button
                  key={category.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveServiceCategory(category.key)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-1 sm:px-4 ${
                    selected
                      ? "border border-border bg-white text-text-primary "
                      : "border border-transparent text-text-muted hover:bg-white/70 hover:text-zinc-800"
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 grid gap-2" role="tabpanel">
            {visibleDiscountServices.map((service) => {
              const discount = form.serviceDiscounts.find(
                (entry) => String(entry.serviceId) === String(service._id),
              );
              const targets = service.couponTargets || [];
              const selectedTargets = discount?.targets || [];
              const unavailable = selectedTargets.filter(key => !targets.some(t => t.key === key));
              return (
                <div key={service._id} className="space-y-3 rounded-xl border border-border bg-surface-soft/60 p-3.5">
                  <p className="text-sm font-medium text-zinc-800">{service.name}{service.isActive === false ? " (inactive)" : ""}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <CustomSelect aria-label={`${service.name} discount type`} value={discount?.discountType || "percentage"}
                      onChange={discountType => changeDiscount(String(service._id), { discountType })}
                      options={[{ value: "percentage", label: "Percentage" }, { value: "fixed", label: "Fixed amount (INR)" }]} />
                    <input type="number" min="0" max={discount?.discountType === "fixed" ? undefined : 100} step="0.01" required
                      aria-label={`${service.name} discount value`} value={discount?.discountValue ?? discount?.discountPercent ?? "0"}
                      onChange={event => changeDiscount(String(service._id), { discountValue: event.target.value, discountPercent: event.target.value })}
                      className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm" {...fieldProps(`discount-${service._id}`)} />
                  </div>
                  <FieldError name={`discount-${service._id}`} errors={errors} />
                  {form.scope === "options" && <>
                    <CustomSelect label="Eligible options / add-ons" multiple searchable value={selectedTargets}
                      disabled={targets.length === 0 && unavailable.length === 0}
                      options={[...targets.map(t => ({ value: t.key, label: t.label })), ...unavailable.map(key => ({ value: key, label: "Unavailable option - remove before saving" }))]}
                      onChange={targets => changeDiscount(String(service._id), { targets })} />
                    {targets.length === 0 && <p className="text-xs text-text-muted">No separately priced options are available.</p>}
                    {selectedTargets.length > 0 && <ul className="space-y-1 text-xs text-text-body">{selectedTargets.map(key => <li key={key} className="flex items-center justify-between gap-2">
                      <span>{targets.find(t => t.key === key)?.label || "Unavailable option"}</span>
                      <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--icon" aria-label="Remove selected coupon option" onClick={() => changeDiscount(String(service._id), { targets: selectedTargets.filter(t => t !== key) })}><X size={14} /></button>
                    </li>)}</ul>}
                  </>}
                </div>
              );
            })}
            {visibleDiscountServices.length === 0 && (
              <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">
                No services in this category.
              </p>
            )}
          </div>
        </fieldset>}
        </FormSection>

        <FormFeedback message={formError} />
      </form>
      </SidePanel>

      <div>
      <QuickViews views={views} loading={loading} />
      <section className="dash-filters" aria-label="Filters">
        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
          <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search coupons by code" placeholder="Search coupon codes..." /></div>
          <PhoneFilters count={filterCount}>
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter coupons by status" value={filters.status} onChange={(value) => setFilter("status", value)}
              options={[{ value: "all", label: "All statuses" }, ...Object.entries(COUPON_STATES).map(([value, state]) => ({ value, label: state.label }))]} />
          </div>
          {/* Coupons are rows without column headings, so the sort menu stays on every screen. */}
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Sort coupons" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
          </div>
          </PhoneFilters>
        </div>
        <ActiveFilters filters={[{ label: "Search", value: filters.q.trim() }, { label: "Status", value: COUPON_STATES[filters.status]?.label || "" }]} onClear={clear} />
      </section>
      </div>
      <FormFeedback message={loadError} />

      {loading ? <ListLoading label="Loading coupons" /> : (
      <section className="overflow-hidden rounded-xl border border-border bg-white" aria-label="Coupons">
        {loadError && coupons.length === 0 ? null : filteredCoupons.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center">
            <TicketPercent size={24} className="text-zinc-300" />
            <p className="mt-3 text-sm font-medium text-text-secondary">
              {coupons.length ? "No matching coupons" : "No coupons yet"}
            </p>
            <p className="mt-1 text-xs text-text-subtle">
              {coupons.length ? "Change your search or clear the active filters." : "Use New coupon to create your first one."}
            </p>
            {coupons.length > 0 && <button type="button" onClick={clear} className="dashboard-action dashboard-action--secondary mt-4">Clear filters</button>}
          </div>
        ) : (
          <div className="relative overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-sm text-text-primary">
                <th scope="col" className="px-5 py-3 font-semibold">Code</th>
                <th scope="col" className="px-4 py-3 font-semibold">Discount</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Uses</th>
                <th scope="col" className="px-4 py-3 font-semibold">Valid until</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            {paged.pageItems.map((coupon) => {
              const expanded = expandedUsageId === coupon._id;
              const usage = usagesByCoupon[coupon._id] || [];
              const state = COUPON_STATES[couponState(coupon)];
              const amount = (type, value) => type === "fixed" ? formatRupees(value) : `${value}%`;
              const discounts = (coupon.serviceDiscounts || []).filter((entry) => Number(entry.discountValue ?? entry.discountPercent) > 0);
              const discountLine = coupon.scope === "all" ? `${amount(coupon.discountType, coupon.discountValue)} off all services`
                : !discounts.length ? "No service discounts"
                : discounts.length === 1 ? `${amount(discounts[0].discountType, discounts[0].discountValue ?? discounts[0].discountPercent)} off ${discounts[0].serviceName}`
                : `${discounts.length} services`;
              const expired = coupon.expiresAt && new Date(coupon.expiresAt) <= new Date();
              return (
                <tbody key={coupon._id} className="border-b border-zinc-100 last:border-b-0">
                  <tr className="align-middle">
                    <td className="px-5 py-3">
                      <span className="inline-block rounded-md border border-border bg-surface-muted px-2 py-0.5 text-[0.875rem] font-semibold tracking-wide text-text-primary">{coupon.code}</span>
                    </td>
                    <td className="max-w-[22rem] px-4 py-3">
                      <p className="truncate text-sm text-text-primary" title={discounts.length > 1 ? discounts.map((entry) => `${entry.serviceName}: ${amount(entry.discountType, entry.discountValue ?? entry.discountPercent)}`).join(" · ") : undefined}>{discountLine}</p>
                      <p className="text-[0.8125rem] text-text-secondary">Minimum order {formatCurrency(coupon.minimumOrderAmount)}</p>
                    </td>
                    <td className="px-4 py-3 text-right text-sm tabular-nums text-text-primary">
                      {coupon.usageCount || 0}<span className="text-text-secondary"> / {coupon.totalUsageLimit || <><span aria-hidden="true">∞</span><span className="sr-only">unlimited</span></>}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-text-secondary">{coupon.expiresAt ? <>{expired ? "Ended " : ""}{formatDate(coupon.expiresAt)}</> : "No end date"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-[0.8125rem] font-semibold ${state.className}`}>
                        <span className={`h-2 w-2 rounded-full ${state.dot}`} aria-hidden="true" />
                        {state.label}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="table-actions justify-end">
                        <button
                          type="button"
                          onClick={() => toggleUsage(coupon._id)}
                          aria-expanded={expanded} aria-controls={`coupon-usage-${coupon._id}`}
                          aria-label={`${expanded ? "Hide" : "Show"} details for ${coupon.code}`}
                          className="dashboard-action dashboard-action--secondary dashboard-action--compact"
                        >
                          {loadingUsageId === coupon._id ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : expanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(coupon)}
                          disabled={saving || loading}
                          title="Edit coupon" aria-label={`Edit ${coupon.code}`}
                          className="dashboard-action dashboard-action--secondary dashboard-action--icon"
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <RowMenu label={`More actions for ${coupon.code}`} disabled={saving || loading || Boolean(togglingId)} items={[
                          { key: "status", label: coupon.isActive ? "Deactivate" : "Activate", icon: Power, onSelect: () => toggleCoupon(coupon) },
                          { key: "delete", label: coupon.usageCount > 0 ? "Delete (used, kept)" : "Delete", icon: Trash2, tone: "danger", disabled: coupon.usageCount > 0, onSelect: () => removeCoupon(coupon) },
                        ]} />
                      </div>
                    </td>
                  </tr>
                  {expanded && <tr><td colSpan={6} className="p-0">
                  {(
                    <div id={`coupon-usage-${coupon._id}`} className="border-t border-zinc-100 bg-surface-soft/60 px-5 py-4 sm:px-6">
                      {discounts.length > 1 && <div className="mb-4">
                        <p className="mb-1.5 text-xs font-semibold text-text-primary">Service discounts</p>
                        <ul className="flex flex-wrap gap-x-8 gap-y-1 text-[0.8125rem] text-text-secondary">{discounts.map((entry) => <li key={entry.serviceName}><span className="text-text-primary">{entry.serviceName}</span>: {amount(entry.discountType, entry.discountValue ?? entry.discountPercent)}{coupon.scope === "options" ? ` (${entry.targets?.length || 0} options)` : ""}</li>)}</ul>
                      </div>}
                      <p className="mb-1.5 text-xs font-semibold text-text-primary">Usage</p>
                      {usage.length === 0 ? (
                        <p className="text-xs text-text-muted">
                          No successful redemptions recorded.
                        </p>
                      ) : (
                        <div className="relative overflow-x-auto">
                          <table className="w-full min-w-[720px] text-left text-xs">
                            <thead className="text-xs text-text-muted">
                              <tr>
                                <th className="pb-2 pr-4 font-medium">Client</th>
                                <th className="pb-2 pr-4 font-medium">Order</th>
                                <th className="pb-2 pr-4 font-medium">Discount</th>
                                <th className="pb-2 pr-4 font-medium">
                                  Order total
                                </th>
                                <th className="pb-2 font-medium">Used on</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {usage.map((entry) => (
                                <tr key={entry._id}>
                                  <td className="py-2.5 pr-4 text-text-secondary">
                                    {entry.client?.name ||
                                      entry.client?.email ||
                                      "Client"}
                                  </td>
                                  <td className="py-2.5 pr-4 font-medium text-text-secondary">
                                    <span className="block">
                                      {entry.order?.orderNumber || "—"}
                                    </span>
                                    <span className="mt-0.5 block font-normal text-text-subtle">
                                      ID: {entry.order?._id || "—"}
                                    </span>
                                  </td>
                                  <td className="py-2.5 pr-4 text-text-secondary">
                                    {formatCurrency(entry.discountTotal)}
                                  </td>
                                  <td className="py-2.5 pr-4 text-text-secondary">
                                    {formatCurrency(entry.finalTotal)}
                                  </td>
                                  <td className="py-2.5 text-text-muted">
                                    {formatDate(entry.redeemedAt)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                  </td></tr>}
                </tbody>
              );
            })}
          </table>
          </div>
        )}
      </section>
      )}
      {!loading && <Pagination paged={paged} label="coupons" />}
      {!loading && coupons.length > 0 && <p className="mt-3 text-[0.8125rem] text-text-muted">Used coupons are kept for order history and can't be deleted.</p>}
    </div>
    </>
  );
};

export default AdminCoupons;
