import useAsyncResource from "../../hooks/useAsyncResource";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useConfirm } from "../../components/confirmContext";
import ActiveFilters from "../../components/ActiveFilters";
import FormFeedback from "../../components/FormFeedback";
import CustomSelect from "../../components/CustomSelect";
import { useCallback, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  TicketPercent,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import couponService from "../../services/couponService";
import { PageHeader, RefreshButton, SidePanel } from "../../components/dash";
import DateField from "../../components/dash/DateField";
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

const AdminCoupons = () => {
  const confirm = useConfirm();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [formError, setFormError] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [openedWith, setOpenedWith] = useState("");
  const [couponToDelete, setCouponToDelete] = useState(null);
  const [deletingId, setDeletingId] = useState("");
  const [togglingId, setTogglingId] = useState("");
  const [deleteError, setDeleteError] = useState("");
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

  const filteredCoupons = useMemo(() => coupons.filter((coupon) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || String(coupon.code || "").toLowerCase().includes(query);
    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? coupon.isActive : !coupon.isActive);
    return matchesSearch && matchesStatus;
  }), [coupons, search, statusFilter]);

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
    setPanelOpen(true);
  };

  const closePanel = async () => {
    if (saving) return;
    if (JSON.stringify(form) !== openedWith && !(await confirm({ title: "Discard your changes?", description: "Your edits to this coupon haven't been saved.", confirmLabel: "Discard", cancelLabel: "Keep editing", destructive: true }))) return;
    setPanelOpen(false);
    setEditingId("");
    setFormError("");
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
      setFormError(errorMessage(error));
      toast.error(errorMessage(error));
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

  const removeCoupon = async (coupon) => {
    if (!coupon || deletingId) return;
    setDeletingId(coupon._id);
    setDeleteError("");
    try {
      const response = await couponService.deleteCoupon(coupon._id);
      toast.success(response.message);
      setCouponToDelete(null);
      await loadData();
    } catch (error) {
      setDeleteError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      setDeletingId("");
    }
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
    "mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-zinc-500";

  return (
    <div className="max-w-[1500px] space-y-6">
      <PageHeader title="Coupons" description="Discount codes clients enter at checkout." actions={<>
        <RefreshButton onClick={() => loadData(true)} busy={loading} />
        <button type="button" className="dashboard-action dashboard-action--primary" disabled={loading || sortedServices.length === 0} onClick={() => openPanel(blankForm())}>
          <Plus size={16} aria-hidden="true" />New coupon
        </button>
      </>} />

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
        onInvalid={() => setFormError("Please complete the highlighted fields before saving.")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-zinc-600">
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
              className={inputClass}
            />
          </label>
          {/* Date only: a new expiry ends at 11:59 pm that day; an edited coupon keeps its saved time. */}
          <div className="text-xs font-medium text-zinc-600">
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
            {form.expiresAt && <span className="mt-1 block font-normal text-zinc-500">Ends at {formatExpiryTime(form.expiresAt)} that day</span>}
          </div>
          <label className="text-xs font-medium text-zinc-600">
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
            />
          </label>
          <label className="text-xs font-medium text-zinc-600">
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
            />
          </label>
          <label className="text-xs font-medium text-zinc-600 sm:col-span-2">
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
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-2 self-end rounded-xl border border-zinc-200 px-3.5 py-3 text-sm text-zinc-700 sm:col-span-2">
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

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><CustomSelect label="Discount scope" value={form.scope} onChange={scope => setForm(current => ({ ...current, scope }))}
            options={[{ value: "all", label: "All services" }, { value: "service", label: "Individual service" }, { value: "options", label: "Specific service options / add-ons" }]} /></div>
          {form.scope === "all" && <>
            <CustomSelect label="Discount type" value={form.discountType} onChange={discountType => setForm(current => ({ ...current, discountType }))}
              options={[{ value: "percentage", label: "Percentage" }, { value: "fixed", label: "Fixed amount (INR)" }]} />
            <label className="text-xs font-medium text-zinc-600">Discount value
              <input type="number" min="0.01" max={form.discountType === "percentage" ? 100 : undefined} step="0.01" required className={inputClass} value={form.discountValue} onChange={e => setForm(current => ({ ...current, discountValue: e.target.value }))} />
            </label>
          </>}
        </div>
        <p className="mt-3 text-xs text-zinc-500">Fixed discounts apply once to the eligible charges, capped at their value. Ad spend is excluded. For individual services, leave unused discounts at zero.</p>
        {form.scope !== "all" && <fieldset className="mt-6">

          <legend className="text-sm font-semibold text-zinc-800">
            Service discounts
          </legend>
          <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-1.5" role="tablist" aria-label="Service discount categories">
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
                      ? "border border-zinc-200 bg-white text-zinc-900 "
                      : "border border-transparent text-zinc-500 hover:bg-white/70 hover:text-zinc-800"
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
                <div key={service._id} className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5">
                  <p className="text-sm font-medium text-zinc-800">{service.name}{service.isActive === false ? " (inactive)" : ""}</p>
                  <div className="grid grid-cols-2 gap-3">
                    <CustomSelect aria-label={`${service.name} discount type`} value={discount?.discountType || "percentage"}
                      onChange={discountType => changeDiscount(String(service._id), { discountType })}
                      options={[{ value: "percentage", label: "Percentage" }, { value: "fixed", label: "Fixed amount (INR)" }]} />
                    <input type="number" min="0" max={discount?.discountType === "fixed" ? undefined : 100} step="0.01" required
                      aria-label={`${service.name} discount value`} value={discount?.discountValue ?? discount?.discountPercent ?? "0"}
                      onChange={event => changeDiscount(String(service._id), { discountValue: event.target.value, discountPercent: event.target.value })}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm" />
                  </div>
                  {form.scope === "options" && <>
                    <CustomSelect label="Eligible options / add-ons" multiple searchable value={selectedTargets}
                      disabled={targets.length === 0 && unavailable.length === 0}
                      options={[...targets.map(t => ({ value: t.key, label: t.label })), ...unavailable.map(key => ({ value: key, label: "Unavailable option - remove before saving" }))]}
                      onChange={targets => changeDiscount(String(service._id), { targets })} />
                    {targets.length === 0 && <p className="text-xs text-zinc-500">No separately priced options are available.</p>}
                    {selectedTargets.length > 0 && <ul className="space-y-1 text-xs text-zinc-600">{selectedTargets.map(key => <li key={key} className="flex items-center justify-between gap-2">
                      <span>{targets.find(t => t.key === key)?.label || "Unavailable option"}</span>
                      <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--icon" aria-label="Remove selected coupon option" onClick={() => changeDiscount(String(service._id), { targets: selectedTargets.filter(t => t !== key) })}><X size={14} /></button>
                    </li>)}</ul>}
                  </>}
                </div>
              );
            })}
            {visibleDiscountServices.length === 0 && (
              <p className="rounded-xl border border-dashed border-zinc-200 px-4 py-6 text-center text-sm text-zinc-500">
                No services in this category.
              </p>
            )}
          </div>
        </fieldset>}

        <FormFeedback message={formError} />
      </form>
      </SidePanel>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-100 px-5 py-4 sm:px-6">
          <h2 className="font-semibold text-zinc-900">Existing coupons</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Used coupons are retained for order history and cannot be deleted.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search coupons by code</span>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search coupon codes..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm" />
            </label>
            <div className="w-full sm:w-48">
              <CustomSelect compact aria-label="Filter coupons by status" value={statusFilter} onChange={setStatusFilter}
                options={[{ value: "all", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
            </div>
          </div>
          <ActiveFilters filters={[{ label: "Search", value: search.trim() }, { label: "Status", value: statusFilter === "all" ? "" : statusFilter }]} onClear={() => { setSearch(""); setStatusFilter("all"); }} />
          {!loading && !loadError && <p role="status" className="mt-3 text-xs text-zinc-500">Showing {filteredCoupons.length} of {coupons.length} coupons</p>}
          <FormFeedback message={loadError} />
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-zinc-400">
            <Loader2 size={17} className="animate-spin" /> Loading coupons...
          </div>
        ) : loadError && coupons.length === 0 ? null : filteredCoupons.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center">
            <TicketPercent size={24} className="text-zinc-300" />
            <p className="mt-3 text-sm font-medium text-zinc-700">
              {coupons.length ? "No matching coupons" : "No coupons yet"}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {coupons.length ? "Change your search or clear the active filters." : "Use New coupon to create your first one."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {filteredCoupons.map((coupon) => {
              const expanded = expandedUsageId === coupon._id;
              const usage = usagesByCoupon[coupon._id] || [];
              return (
                <article key={coupon._id}>
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold tracking-wide text-zinc-900">
                          {coupon.code}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            coupon.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-zinc-100 text-zinc-500"
                          }`}
                        >
                          {coupon.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        {coupon.scope === "all" ? `All services: ${coupon.discountType === "fixed" ? formatRupees(coupon.discountValue) : `${coupon.discountValue}%`}` : (coupon.serviceDiscounts || [])
                          .filter((entry) => Number(entry.discountValue ?? entry.discountPercent) > 0)
                          .map(
                            (entry) =>
                              `${entry.serviceName}: ${entry.discountType === "fixed" ? formatRupees(entry.discountValue ?? entry.discountPercent) : `${entry.discountValue ?? entry.discountPercent}%`}${coupon.scope === "options" ? ` (${entry.targets?.length || 0} options)` : ""}`,
                          )
                          .join(" · ") || "No service discounts"}
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Uses: {coupon.usageCount || 0}
                        {coupon.totalUsageLimit
                          ? ` / ${coupon.totalUsageLimit}`
                          : " · Unlimited"}
                        {" · "}Minimum {formatCurrency(coupon.minimumOrderAmount)}
                        {coupon.expiresAt
                          ? ` · Expires ${formatDate(coupon.expiresAt)}`
                          : ""}
                      </p>
                    </div>
                    <div className="table-actions">
                      <button
                        type="button"
                        onClick={() => toggleUsage(coupon._id)}
                        title="View coupon usage" aria-expanded={expanded} aria-controls={`coupon-usage-${coupon._id}`}
                        className="dashboard-action dashboard-action--secondary"
                      >
                        {loadingUsageId === coupon._id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : expanded ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                        Usage ({coupon.usageCount || 0})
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
                      <button
                        type="button"
                        onClick={() => toggleCoupon(coupon)}
                        disabled={saving || loading || Boolean(togglingId)}
                        title={`${coupon.isActive ? "Deactivate" : "Activate"} coupon`} aria-label={`${coupon.isActive ? "Deactivate" : "Activate"} ${coupon.code}`}
                        className="dashboard-action dashboard-action--secondary dashboard-action--icon"
                      >
                        {togglingId === coupon._id ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Power size={16} aria-hidden="true" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setDeleteError(""); setCouponToDelete(coupon); }}
                        disabled={saving || loading || Boolean(deletingId)}
                        title="Delete coupon"
                        className="dashboard-action--icon dashboard-action dashboard-action--destructive rounded-lg border border-red-100 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                        aria-label={`Delete ${coupon.code}`}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div id={`coupon-usage-${coupon._id}`} className="border-t border-zinc-100 bg-zinc-50/60 px-5 py-4 sm:px-6">
                      {usage.length === 0 ? (
                        <p className="text-xs text-zinc-500">
                          No successful redemptions recorded.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[720px] text-left text-xs">
                            <thead className="text-xs text-zinc-500">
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
                            <tbody className="divide-y divide-zinc-200">
                              {usage.map((entry) => (
                                <tr key={entry._id}>
                                  <td className="py-2.5 pr-4 text-zinc-700">
                                    {entry.client?.name ||
                                      entry.client?.email ||
                                      "Client"}
                                  </td>
                                  <td className="py-2.5 pr-4 font-medium text-zinc-700">
                                    <span className="block">
                                      {entry.order?.orderNumber || "—"}
                                    </span>
                                    <span className="mt-0.5 block font-normal text-zinc-400">
                                      ID: {entry.order?._id || "—"}
                                    </span>
                                  </td>
                                  <td className="py-2.5 pr-4 text-zinc-700">
                                    {formatCurrency(entry.discountTotal)}
                                  </td>
                                  <td className="py-2.5 pr-4 text-zinc-700">
                                    {formatCurrency(entry.finalTotal)}
                                  </td>
                                  <td className="py-2.5 text-zinc-500">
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
                </article>
              );
            })}
          </div>
        )}
      </section>
      <ConfirmDialog open={Boolean(couponToDelete)} title="Delete this coupon?"
        description={`Delete coupon ${couponToDelete?.code || ""}? Coupons with redemptions cannot be deleted.`}
        confirmLabel="Delete coupon" destructive loading={Boolean(deletingId)} error={deleteError}
        onConfirm={() => removeCoupon(couponToDelete)} onCancel={() => { setCouponToDelete(null); setDeleteError(""); }} />
    </div>
  );
};

export default AdminCoupons;
