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
import ConfirmDialog from "../../components/ConfirmDialog";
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
      return "Per Unit";

    case "starting_from":
      return "Starting From";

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
    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-600">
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



  const [serviceToToggle, setServiceToToggle] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [togglingServiceId, setTogglingServiceId] = useState(null);

  // ==========================================================
  // FETCH SERVICES
  // ==========================================================

  const readServices = useCallback(async () => {
    const response = await serviceService.getAdminServices();
    return Array.isArray(response?.services) ? response.services : [];
  }, []);
  const notifyLoadError = useCallback((error) => toast.error(getErrorMessage(error, "Unable to load services.")), []);
  const { data: services, setData: setServices, loading, refreshing, error, setError, reload: fetchServices } = useAsyncResource(readServices,
    { initialData: [], errorMessage: "Unable to load services. Please try again.", onError: notifyLoadError });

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
    setServiceToToggle(service);
  };

  const confirmToggleStatus = async () => {
    if (!serviceToToggle) {
      return;
    }

    const service = serviceToToggle;
    try {
      setError("");
      setTogglingServiceId(service._id);

      const response = await serviceService.toggleServiceStatus(service._id);

      if (response?.service) {
        setServices((currentServices) =>
          currentServices.map((item) =>
            item._id === service._id ? response.service : item,
          ),
        );
      } else {
        await fetchServices();
      }
      toast.success(
        `Service ${service.isActive ? "deactivated" : "activated"} successfully.`,
      );
    } catch (err) {
      console.error("Failed to toggle service status:", err);

      const message = getErrorMessage(err, "Unable to update service status.");
      setError(message);
      toast.error(message);
    } finally {
      setTogglingServiceId(null);
      setServiceToToggle(null);
    }
  };

  // ==========================================================
  // RENDER LOADING
  // ==========================================================

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1500px]">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100">
              <RefreshCw size={20} className="animate-spin text-zinc-500" />
            </div>

            <div>
              <p className="font-semibold text-zinc-900">Loading services</p>

              <p className="mt-0.5 text-sm text-zinc-500">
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
    <div className="mx-auto w-full max-w-[1500px] space-y-6">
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
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />

          <div className="min-w-0 flex-1">
            <p className="font-semibold">Unable to complete request</p>

            <p className="mt-0.5 leading-5 text-red-600">{error}</p>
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
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search services..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-10 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 hover:border-zinc-300 hover:bg-white focus:border-zinc-400 focus:bg-white focus:ring-2 focus:ring-zinc-900/5"
            />

            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 transition hover:bg-zinc-200 hover:text-zinc-700"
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
                    label: "All Services",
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
          <p className="text-xs font-medium text-zinc-500">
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
        <div className="rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
            <Settings2 size={25} />
          </div>

          <h2 className="mt-5 text-lg font-bold text-zinc-900">
            {services.length === 0
              ? "No services found"
              : "No matching services"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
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
              className="dashboard-action dashboard-action--secondary mt-5 inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50"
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
        <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white lg:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80">
                  <th className="px-6 py-4 text-left text-xs font-medium text-zinc-500">
                    Service
                  </th>

                  <th className="px-4 py-4 text-left text-xs font-medium text-zinc-500">
                    Category
                  </th>

                  <th className="px-4 py-4 text-left text-xs font-medium text-zinc-500">
                    Pricing
                  </th>


                  <th className="px-4 py-4 text-center text-xs font-medium text-zinc-500">
                    Status
                  </th>

                  <th className="px-6 py-4 text-right text-xs font-medium text-zinc-500">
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

                  const isToggling = togglingServiceId === service._id;

                  return (
                    <tr
                      key={service._id}
                      className="transition hover:bg-zinc-50/70"
                    >
                      {/* Service */}
                      <td className="px-6 py-5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-900">
                            {service.name}
                          </p>

                          {/* What a client fills in when ordering, in words. */}
                          <p className="mt-0.5 truncate text-xs text-zinc-500">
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
                            <p className="text-sm text-zinc-700">{service.category || group}</p>
                            {extra && <p className="mt-0.5 text-xs text-zinc-500">{extra}</p>}
                          </>;
                        })()}
                      </td>

                      {/* Pricing */}
                      <td className="px-4 py-5">
                        <div>
                          <p className="text-sm font-medium tabular-nums text-zinc-900">
                            {formatPrice(service.basePrice)}
                          </p>

                          <p className="mt-0.5 text-xs text-zinc-500">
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
                            disabled={isToggling}
                            onClick={() => handleToggleStatus(service)}
                            title={`${service.isActive ? "Deactivate" : "Activate"} service`}
                            aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.name}`}
                            className="dashboard-action dashboard-action--secondary dashboard-action--icon"
                          >
                            {isToggling ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> : <Power size={16} aria-hidden="true" />}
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

            const isToggling = togglingServiceId === service._id;

            return (
              <div
                key={service._id}
                className="rounded-xl border border-zinc-200 bg-white p-5"
              >
                {/* Card header: name, what clients fill in, and status */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-medium text-zinc-900">
                      {service.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">
                      {fieldCount} {fieldCount === 1 ? "question" : "questions"} · {optionCount ? `${optionCount} ${optionCount === 1 ? "add-on" : "add-ons"}` : "no add-ons"}
                    </p>
                  </div>

                  <StatusBadge isActive={service.isActive} />
                </div>

                {/* Price and category in one quiet line each */}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-zinc-500">Price</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-zinc-900">
                      {formatPrice(service.basePrice)} <span className="font-normal text-zinc-500">{formatPricingType(service.pricingType)}{service.unit ? ` / ${service.unit}` : ""}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-zinc-500">Category</dt>
                    <dd className="mt-0.5 text-zinc-700">
                      {service.category || "—"}{(service.isPublic === undefined ? service.isActive : service.isPublic) ? "" : <span className="text-zinc-500"> · Not listed publicly</span>}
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
                    disabled={isToggling}
                    onClick={() => handleToggleStatus(service)}
                    title={`${service.isActive ? "Deactivate" : "Activate"} service`}
                    aria-label={`${service.isActive ? "Deactivate" : "Activate"} ${service.name}`}
                    className={`dashboard-action dashboard-action--secondary w-full ${
                      service.isActive
                        ? "border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                        : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                    }`}
                  >
                    {isToggling ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : service.isActive ? (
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

      <ConfirmDialog
        open={Boolean(serviceToToggle)}
        title={`${serviceToToggle?.isActive ? "Deactivate" : "Activate"} this service?`}
        description={`This will ${serviceToToggle?.isActive ? "hide" : "make"} "${serviceToToggle?.name || "this service"}" ${serviceToToggle?.isActive ? "from" : "available in"} the client service list.`}
        confirmLabel={serviceToToggle?.isActive ? "Deactivate" : "Activate"}
        loading={Boolean(togglingServiceId)}
        onConfirm={confirmToggleStatus}
        onCancel={() => setServiceToToggle(null)}
      />
    </div>
  );
};

export default AdminServices;
