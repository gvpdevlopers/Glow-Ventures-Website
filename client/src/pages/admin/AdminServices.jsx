import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Power,
  RefreshCw,
  Search,
  Settings2,
  ToggleLeft,
  ToggleRight,
  XCircle,
} from "lucide-react";

import serviceService from "../../services/serviceService";
import { withUndo } from "../../utils/undo";
import CustomSelect from "../../components/CustomSelect";
import { toast } from "sonner";
import { PageHeader, RefreshButton } from "../../components/dash";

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

const StatusBadge = ({ isActive }) => {
  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="icon-accent-green" size={13} />
        Active
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-text-body">
      <XCircle size={13} />
      Inactive
    </span>
  );
};

// ============================================================
// STAT CARD
// ============================================================

const AdminServices = () => {
  const navigate = useNavigate();




  const [searchTerm, setSearchTerm] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");


  // ==========================================================
  // FETCH SERVICES
  // ==========================================================

  const readServices = useCallback(async () => {
    const response = await serviceService.getAdminServices();
    return Array.isArray(response?.services) ? response.services : [];
  }, []);
  const notifyLoadError = useCallback((error) => toast.error(getErrorMessage(error, "Unable to load services.")), []);
  const { data: loadedServices, setData: setServices, loading, refreshing, error, setError, reload: fetchServices } = useAsyncResource(readServices,
    { initialData: [], errorMessage: "Unable to load services. Please try again.", onError: notifyLoadError });
  // A switched service shows its new state at once; the change is sent when the Undo toast closes.
  const [activeOverrides, setActiveOverrides] = useState({});
  const services = useMemo(() => loadedServices.map((service) => (service._id in activeOverrides ? { ...service, isActive: activeOverrides[service._id] } : service)),
    [loadedServices, activeOverrides]);

  // ==========================================================
  // FILTERED SERVICES
  // ==========================================================

  const filteredServices = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return services.filter((service) => {
      const matchesSearch =
        !normalizedSearch ||
        service.name?.toLowerCase().includes(normalizedSearch) ||
        service.category?.toLowerCase().includes(normalizedSearch) ||
        service.slug?.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && service.isActive) ||
        (statusFilter === "inactive" && !service.isActive);

      const matchesGroup = groupFilter === "all" || (service.serviceGroup ?? "content") === groupFilter;
      return matchesSearch && matchesStatus && matchesGroup;
    });
  }, [services, searchTerm, statusFilter, groupFilter]);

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

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-(--page-data)">
        <div className="rounded-xl border border-border bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted">
              <RefreshCw size={20} className="animate-spin text-text-muted" />
            </div>

            <div>
              <p className="font-semibold text-text-primary">Loading services</p>

              <p className="mt-0.5 text-sm text-text-muted">
                Fetching service configuration...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // MAIN UI
  // ==========================================================

  return (
    <div className="mx-auto w-full max-w-(--page-data) space-y-6">
      {/* Creating services is switched off for now, so the page says so instead of showing a dead button.
          The working button is kept commented out below. */}
      <PageHeader title="Services"
        description={loading ? "What clients can order, with prices and the questions they answer."
          : `${totalServices} ${totalServices === 1 ? "service" : "services"}, ${inactiveServices ? `${activeServices} active and ${inactiveServices} hidden from clients` : "all active"}.`}
        actions={<>
          <RefreshButton onClick={() => fetchServices(true)} busy={refreshing} />
          <button type="button" onClick={() => navigate("/admin/services/new")} className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />New service</button>
        </>} />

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

      <div className="dash-filters mb-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search */}
          <div className="relative w-full lg:max-w-md">
            <Search
              size={18}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-subtle"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search services..."
              className="h-10 w-full rounded-xl border border-border bg-surface-soft pl-10 pr-10 text-sm text-text-primary outline-none transition placeholder:text-text-subtle hover:border-border-strong hover:bg-white focus:border-zinc-400 focus:bg-white focus:ring-2 focus:ring-zinc-900/5"
            />

            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-subtle transition hover:bg-zinc-200 hover:text-text-secondary"
                aria-label="Clear search"
              >
                <XCircle size={17} />
              </button>
            )}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="w-full sm:min-w-[170px] sm:max-w-[190px]">
              <CustomSelect compact aria-label="Filter services by group" value={groupFilter} onChange={setGroupFilter}
                options={[{ value: "all", label: "All groups" }, { value: "content", label: "Content" }, { value: "seo", label: "SEO" }, { value: "development", label: "Development" }]} />
            </div>
            {/* Status Filter */}
            <div className="w-full sm:min-w-[170px] sm:max-w-[190px]">
              <CustomSelect compact aria-label="Filter services by status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  {
                    value: "all",
                    label: "All services",
                  },
                  {
                    value: "active",
                    label: "Active",
                  },
                  {
                    value: "inactive",
                    label: "Inactive",
                  },
                ]}
              />
            </div>

          </div>
        </div>

        {/* Result count */}
        {filteredServices.length !== totalServices && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-text-muted">
            Showing{" "}
            <span className="font-semibold text-zinc-800">
              {filteredServices.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-zinc-800">{totalServices}</span>{" "}
            services
          </p>
        </div>}
        <ActiveFilters filters={[{ label: "Group", value: groupFilter === "all" ? "" : groupFilter === "seo" ? "SEO" : groupFilter === "development" ? "Development" : "Content" }, { label: "Search", value: searchTerm.trim() }, { label: "Status", value: statusFilter === "all" ? "" : statusFilter }]} onClear={() => { setSearchTerm(""); setStatusFilter("all"); setGroupFilter("all"); }} />
      </div>

      {/* ======================================================
          EMPTY STATE
      ======================================================= */}

      {filteredServices.length === 0 && (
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
              onClick={() => {
                setSearchTerm("");
                setStatusFilter("all");
              }}
              className="dashboard-action dashboard-action--secondary mt-5 inline-flex items-center justify-center rounded-xl border border-border bg-white px-4 text-sm font-semibold text-text-secondary transition hover:bg-surface-soft"
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* ======================================================
          DESKTOP TABLE
      ======================================================= */}

      {filteredServices.length > 0 && (
        <div className="hidden overflow-hidden rounded-xl border border-border bg-white lg:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr className="border-b border-border bg-surface-soft/80">
                  <th className="px-6 py-4 text-left text-xs font-medium text-text-muted">
                    Service
                  </th>

                  <th className="px-4 py-4 text-left text-xs font-medium text-text-muted">
                    Category
                  </th>

                  <th className="px-4 py-4 text-left text-xs font-medium text-text-muted">
                    Pricing
                  </th>


                  <th className="px-4 py-4 text-center text-xs font-medium text-text-muted">
                    Status
                  </th>

                  <th className="px-6 py-4 text-right text-xs font-medium text-text-muted">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-100">
                {filteredServices.map((service) => {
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
                          <p className="truncate text-sm font-medium text-text-primary">
                            {service.name}
                          </p>

                          {/* What a client fills in when ordering, in words. */}
                          <p className="mt-0.5 truncate text-xs text-text-muted">
                            {fieldCount} {fieldCount === 1 ? "question" : "questions"} · {optionCount ? `${optionCount} ${optionCount === 1 ? "add-on" : "add-ons"}` : "no add-ons"}
                          </p>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-5">
                        {(() => {
                          const group = service.serviceGroup === "seo" ? "SEO" : service.serviceGroup === "development" ? "Development" : "Content";
                          const listed = service.isPublic === undefined ? service.isActive : service.isPublic;
                          const extra = [String(service.category || "").toLowerCase() !== group.toLowerCase() ? group : "", listed ? "" : "Not listed publicly"].filter(Boolean).join(" · ");
                          return <>
                            <p className="text-sm text-text-secondary">{service.category || group}</p>
                            {extra && <p className="mt-0.5 text-xs text-text-muted">{extra}</p>}
                          </>;
                        })()}
                      </td>

                      {/* Pricing */}
                      <td className="px-4 py-5">
                        <div>
                          <p className="text-sm font-medium tabular-nums text-text-primary">
                            {formatPrice(service.basePrice)}
                          </p>

                          <p className="mt-0.5 text-xs text-text-muted">
                            {formatPricingType(service.pricingType)}

                            {service.unit ? ` / ${service.unit}` : ""}
                          </p>
                        </div>
                      </td>


                      {/* Status */}
                      <td className="px-4 py-5 text-center">
                        <StatusBadge isActive={service.isActive} />
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-5">
                        <div className="table-actions">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/services/${service._id}/edit`)
                            }
                            title="Edit service" aria-label={`Edit ${service.name}`}
                            className="dashboard-action dashboard-action--secondary dashboard-action--icon"
                          >
                            <Edit3 size={16} aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(service)}
                            title={`${service.isActive ? "Deactivate" : "Activate"} service`}
                            aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.name}`}
                            className="dashboard-action dashboard-action--secondary dashboard-action--icon"
                          >
                            <Power size={16} aria-hidden="true" />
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

      {filteredServices.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:hidden">
          {filteredServices.map((service) => {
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

    </div>
  );
};

export default AdminServices;
