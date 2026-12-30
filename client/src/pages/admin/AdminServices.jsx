import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Edit3,
  Plus,
  Power,
  Settings2,
  ToggleLeft,
  ToggleRight,
  XCircle,
} from "lucide-react";

import serviceService from "../../services/serviceService";
import { withUndo } from "../../utils/undo";
import CustomSelect from "../../components/CustomSelect";
import { toast } from "sonner";
import { CompactBand, RefreshButton } from "../../components/dash";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { ListLoading, ListSearch, QuickViews, SortButton, PhoneFilters } from "../../components/dash/list";
import { columnSort, sortItems, useListParams } from "../../components/dash/listState";

const DEFAULTS = { q: "", group: "all", status: "all", sort: "name" };
const ALLOWED = { group: ["all", "content", "seo", "development"], status: ["all", "active", "inactive"], sort: ["name", "-name", "price", "-price"] };
const SORT_OPTIONS = [{ value: "name", label: "Name, A to Z" }, { value: "-name", label: "Name, Z to A" }, { value: "price", label: "Price, low to high" }, { value: "-price", label: "Price, high to low" }];
const SORT_BY = { name: (service) => service.name || "", price: (service) => Number(service.basePrice) || 0 };
const GROUP_LABEL = { content: "Content", seo: "SEO", development: "Development" };

// ============================================================
// HELPERS
// ============================================================

const getErrorMessage = (error, fallback = "Something went wrong.") => {
  return error?.response?.data?.message || error?.message || fallback;
};

const formatPrice = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "₹0";
  }

  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
};

const formatPricingType = (pricingType) => {
  switch (pricingType) {
    case "fixed":
      return "Fixed";

    case "per_unit":
      return "Per unit";

    case "starting_from":
      return "Starting from";

    case "custom":
      return "Custom";

    default:
      return pricingType || "Fixed";
  }
};

// ============================================================
// CUSTOM STATUS BADGE
// ============================================================

// A tinted label with a dot: green while clients can order it, amber while it is switched off.
const StatusBadge = ({ isActive }) => (
  <span className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-[0.8125rem] font-semibold ${isActive ? "bg-success-bg text-success" : "bg-warning-bg text-warning"}`}>
    <span className={`h-2 w-2 rounded-full ${isActive ? "bg-success" : "bg-warning"}`} aria-hidden="true" />
    {isActive ? "Active" : "Inactive"}
  </span>
);

// ============================================================
// STAT CARD
// ============================================================

const AdminServices = () => {
  const navigate = useNavigate();




  const { filters, setFilter, setFilters, clear, filterCount } = useListParams(DEFAULTS, ALLOWED);


  // ==========================================================
  // FETCH SERVICES
  // ==========================================================

  const readServices = useCallback(async () => {
    const response = await serviceService.getAdminServices();
    return Array.isArray(response?.services) ? response.services : [];
  }, []);
  const notifyLoadError = useCallback((error) => toast.error(getErrorMessage(error, "Unable to load services.")), []);
  const { data: loadedServices, setData: setServices, loading, refreshing, error, failed, setError, reload: fetchServices } = useAsyncResource(readServices,
    { initialData: [], errorMessage: "Unable to load services. Please try again.", onError: notifyLoadError });
  // A switched service shows its new state at once; the change is sent when the Undo toast closes.
  const [activeOverrides, setActiveOverrides] = useState({});
  const services = useMemo(() => loadedServices.map((service) => (service._id in activeOverrides ? { ...service, isActive: activeOverrides[service._id] } : service)),
    [loadedServices, activeOverrides]);

  // ==========================================================
  // FILTERED SERVICES
  // ==========================================================

  const matches = useCallback((service, { q, status, group }) => {
    const query = q.trim().toLowerCase();
    return (!query || [service.name, service.category, service.slug].some((value) => value?.toLowerCase().includes(query)))
      && (status === "all" || (status === "active" ? service.isActive : !service.isActive))
      && (group === "all" || (service.serviceGroup ?? "content") === group);
  }, []);
  const filteredServices = useMemo(() => sortItems(services.filter((service) => matches(service, filters)), filters.sort, SORT_BY), [services, filters, matches]);
  const paged = usePaged(filteredServices, { size: 25, resetKey: JSON.stringify({ ...filters, sort: undefined }) });
  const count = (group, status) => services.filter((service) => matches(service, { q: "", group, status })).length;
  const views = [
    { key: "all", label: "All services", group: "all", status: "all" },
    { key: "content", label: "Content", group: "content", status: "all" },
    { key: "seo", label: "SEO", group: "seo", status: "all" },
    { key: "development", label: "Development", group: "development", status: "all" },
    { key: "hidden", label: "Hidden from clients", group: "all", status: "inactive" },
  ].map((view) => ({ ...view, count: count(view.group, view.status), active: !filters.q.trim() && filters.group === view.group && filters.status === view.status,
    onSelect: () => setFilters((current) => ({ ...current, q: "", group: view.group, status: view.status })) }));
  const sortColumn = (key) => columnSort(filters.sort, key);

  // ==========================================================
  // STATISTICS
  // ==========================================================

  const totalServices = services.length;

  const activeServices = services.filter((service) => service.isActive).length;

  const inactiveServices = services.filter(
    (service) => !service.isActive,
  ).length;

  // ==========================================================
  // TOGGLE SERVICE STATUS
  // ==========================================================

  const handleToggleStatus = (service) => {
    const nextActive = !service.isActive;
    const override = (value) => setActiveOverrides((current) => {
      const next = { ...current };
      if (value === undefined) delete next[service._id]; else next[service._id] = value;
      return next;
    });
    override(nextActive);
    withUndo({
      message: nextActive ? `${service.name} is now available to clients.` : `${service.name} is hidden from clients.`,
      commit: () => serviceService.toggleServiceStatus(service._id),
      undo: () => override(undefined),
      failed: (err) => getErrorMessage(err, "Unable to update service status."),
      done: () => {
        setServices((current) => current.map((item) => (item._id === service._id ? { ...item, isActive: nextActive } : item)));
        override(undefined);
      },
    });
  };

  // ==========================================================
  // RENDER LOADING
  // ==========================================================

  // ==========================================================
  // MAIN UI
  // ==========================================================

  return (
    <>
    <CompactBand start title="Services"
      line={loading ? "Loading services…" : failed ? "Couldn't load the services."
        : `${totalServices} ${totalServices === 1 ? "service" : "services"} · ${activeServices} active · ${inactiveServices} hidden`}
      actions={<>
        <RefreshButton onClick={() => fetchServices(true)} busy={refreshing} failed={failed} />
        <button type="button" onClick={() => navigate("/admin/services/new")} className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />New service</button>
      </>} />
    <div className="w-full max-w-(--page-data) space-y-6">

      {/* ======================================================
          ERROR
      ======================================================= */}

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3.5 text-sm text-red-700">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />

          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to complete request</p>

            <p className="mt-0.5 leading-5 text-danger">{error}</p>
          </div>

          <button
            type="button"
            onClick={() => setError("")}
            className="dashboard-action--icon dashboard-action dashboard-action--destructive rounded-lg p-1 text-red-500 transition hover:bg-red-100"
            aria-label="Close error"
          >
            <XCircle size={18} />
          </button>
        </div>
      )}


      {/* ======================================================
          SEARCH + FILTERS
      ======================================================= */}

      <div>
      <QuickViews views={views} loading={loading || failed} />
      <section className="dash-filters" aria-label="Filters">
        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
          <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search services" placeholder="Search services..." /></div>
          <PhoneFilters count={filterCount}>
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter services by group" value={filters.group} onChange={(value) => setFilter("group", value)}
              options={[{ value: "all", label: "All groups" }, { value: "content", label: "Content" }, { value: "seo", label: "SEO" }, { value: "development", label: "Development" }]} />
          </div>
          <div className="min-w-0 lg:w-[176px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter services by status" value={filters.status} onChange={(value) => setFilter("status", value)}
              options={[{ value: "all", label: "All services" }, { value: "active", label: "Active" }, { value: "inactive", label: "Hidden from clients" }]} />
          </div>
          <div className="col-span-2 min-w-0 lg:hidden">
            <CustomSelect compact aria-label="Sort services" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
          </div>
          </PhoneFilters>
        </div>
        <ActiveFilters filters={[{ label: "Search", value: filters.q.trim() }, { label: "Group", value: GROUP_LABEL[filters.group] || "" },
          { label: "Status", value: filters.status === "all" ? "" : filters.status === "active" ? "Active" : "Hidden from clients" }]} onClear={clear} />
      </section>
      </div>

      {loading && <ListLoading label="Loading services" />}

      {/* ======================================================
          EMPTY STATE
      ======================================================= */}

      {/* A failed load shows the error above, not "No services found". */}
      {!loading && !failed && filteredServices.length === 0 && (
        <div className="rounded-xl border border-border bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-surface-muted text-text-muted">
            <Settings2 size={25} />
          </div>

          <h2 className="mt-5 text-lg font-bold text-text-primary">
            {services.length === 0
              ? "No services found"
              : "No matching services"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-text-muted">
            {services.length === 0
              ? "Create your first service to start taking orders."
              : "Try changing your search, group or status filter."}
          </p>

          {services.length === 0 ? (
            <button type="button" onClick={() => navigate("/admin/services/new")} className="dashboard-action dashboard-action--primary mt-5">
              <Plus size={16} aria-hidden="true" />New service
            </button>
          ) : (
            <button
              type="button"
              onClick={clear}
              className="dashboard-action dashboard-action--secondary mt-5 inline-flex items-center justify-center rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-secondary transition hover:bg-surface-soft"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ======================================================
          DESKTOP TABLE
      ======================================================= */}

      {!loading && filteredServices.length > 0 && (
        <div className="hidden overflow-hidden rounded-xl border border-border bg-white lg:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-muted">
                  <th className="px-6 py-3.5 text-left text-sm font-semibold text-text-primary" aria-sort={sortColumn("name").state || "none"}>
                    <SortButton inTable label="Service" state={sortColumn("name").state} onSort={() => setFilter("sort", sortColumn("name").next)} />
                  </th>

                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-text-primary">
                    Category
                  </th>

                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-text-primary" aria-sort={sortColumn("price").state || "none"}>
                    <SortButton inTable label="Pricing" state={sortColumn("price").state} onSort={() => setFilter("sort", sortColumn("price").next)} />
                  </th>


                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-text-primary">
                    Visibility / Status
                  </th>

                  <th className="px-6 py-3.5 text-left text-sm font-semibold text-text-primary">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100">
                {paged.pageItems.map((service) => {
                  const fieldCount = Array.isArray(service.fields)
                    ? service.fields.length
                    : 0;

                  const optionCount = Array.isArray(service.pricingOptions)
                    ? service.pricingOptions.length
                    : 0;

                  return (
                    <tr
                      key={service._id}
                      className="transition hover:bg-surface-soft/70"
                    >
                      {/* Service */}
                      <td className="px-6 py-5">
                        <div className="min-w-0">
                          <p className="truncate text-[0.9375rem] font-semibold text-text-primary">
                            {service.name}
                          </p>

                          {/* What a client fills in when ordering, in words. */}
                          <p className="mt-0.5 truncate text-[0.8125rem] text-text-secondary">
                            {fieldCount} {fieldCount === 1 ? "question" : "questions"} · {optionCount ? `${optionCount} ${optionCount === 1 ? "add-on" : "add-ons"}` : "no add-ons"}
                          </p>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-5">
                        {(() => {
                          const group = service.serviceGroup === "seo" ? "SEO" : service.serviceGroup === "development" ? "Development" : "Content";
                          const listed = service.isPublic === undefined ? service.isActive : service.isPublic;
                          const extra = [group, listed ? "Public group" : "Not listed publicly"].join(" · ");
                          return <>
                            <p className="text-[0.9375rem] font-semibold text-text-primary">{service.category || group}</p>
                            <p className="mt-0.5 text-[0.8125rem] text-text-secondary">{extra}</p>
                          </>;
                        })()}
                      </td>

                      {/* Pricing */}
                      <td className="px-4 py-5">
                        <div>
                          <p className="text-[0.9375rem] font-semibold tabular-nums text-text-primary">
                            {formatPrice(service.basePrice)}
                          </p>

                          <p className="mt-0.5 text-[0.8125rem] text-text-secondary">
                            {formatPricingType(service.pricingType)}

                            {service.unit ? ` / ${service.unit}` : ""}
                          </p>
                        </div>
                      </td>


                      {/* Status */}
                      <td className="px-4 py-5">
                        <StatusBadge isActive={service.isActive} />
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-5">
                        <div className="table-actions justify-start">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/services/${service._id}/edit`)
                            }
                            aria-label={`Edit ${service.name}`}
                            className="dashboard-action dashboard-action--secondary dashboard-action--compact"
                          >
                            <Edit3 size={15} aria-hidden="true" />Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(service)}
                            title={`${service.isActive ? "Deactivate" : "Activate"} service`}
                            aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.name}`}
                            className="dashboard-action dashboard-action--secondary dashboard-action--compact min-w-[7.5rem]"
                          >
                            <Power size={15} aria-hidden="true" />{service.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================
          MOBILE / TABLET CARDS
      ======================================================= */}

      {!loading && filteredServices.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
          {paged.pageItems.map((service) => {
            const fieldCount = Array.isArray(service.fields)
              ? service.fields.length
              : 0;

            const optionCount = Array.isArray(service.pricingOptions)
              ? service.pricingOptions.length
              : 0;

            return (
              <div
                key={service._id}
                className="rounded-xl border border-border bg-white p-5"
              >
                {/* Card header: name, what clients fill in, and status */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-medium text-text-primary">
                      {service.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-text-muted">
                      {fieldCount} {fieldCount === 1 ? "question" : "questions"} · {optionCount ? `${optionCount} ${optionCount === 1 ? "add-on" : "add-ons"}` : "no add-ons"}
                    </p>
                  </div>

                  <StatusBadge isActive={service.isActive} />
                </div>

                {/* Price and category in one quiet line each */}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-text-muted">Price</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-text-primary">
                      {formatPrice(service.basePrice)} <span className="font-normal text-text-muted">{formatPricingType(service.pricingType)}{service.unit ? ` / ${service.unit}` : ""}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-text-muted">Category</dt>
                    <dd className="mt-0.5 text-text-secondary">
                      {service.category || "—"}{(service.isPublic === undefined ? service.isActive : service.isPublic) ? "" : <span className="text-text-muted"> · Not listed publicly</span>}
                    </dd>
                  </div>
                </dl>

                {/* Actions */}
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/admin/services/${service._id}/edit`)
                    }
                    title="Edit service" aria-label={`Edit ${service.name}`}
                    className="dashboard-action dashboard-action--secondary w-full"
                  >
                    <Edit3 size={16} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleStatus(service)}
                    title={`${service.isActive ? "Deactivate" : "Activate"} service`}
                    aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.name}`}
                    className={`dashboard-action dashboard-action--secondary w-full ${
                      service.isActive
                        ? "border border-danger-border bg-danger-bg text-danger hover:bg-red-100"
                        : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {service.isActive ? (
                      <ToggleRight size={17} />
                    ) : (
                      <ToggleLeft size={17} />
                    )}

                    {service.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && <Pagination paged={paged} label="services" />}
    </div>
    </>
  );
};

export default AdminServices;
