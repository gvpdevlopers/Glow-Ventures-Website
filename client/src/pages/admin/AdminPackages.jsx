import { useEffect, useState } from "react";
import { X, Plus, Loader2, Settings2, Trash2, Edit3 } from "lucide-react";
import RowMenu from "../../components/RowMenu";
import { toast } from "sonner";
import packageService from "../../services/packageService";
import serviceService from "../../services/serviceService";
import CustomSelect from "../../components/CustomSelect";
import useHiddenIds from "../../hooks/useHiddenIds";
import { withUndo } from "../../utils/undo";
import { useConfirm } from "../../components/confirmContext";
import PackageServiceConfiguration from "../../components/PackageServiceConfiguration";
import { CompactBand, SidePanel } from "../../components/dash";
import ActiveFilters from "../../components/ActiveFilters";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { ListLoading, ListSearch, QuickViews, PhoneFilters } from "../../components/dash/list";
import { sortItems, useListParams } from "../../components/dash/listState";
import { FieldError, FormSection } from "../../components/dash/form";
import { matchField, useFieldErrors } from "../../components/dash/formState";

const DEFAULTS = { q: "", status: "all", sort: "name" };
const ALLOWED = { status: ["all", "active", "inactive", "selected"], sort: ["name", "-price", "price", "-created"] };
const SORT_OPTIONS = [{ value: "name", label: "Name, A to Z" }, { value: "-price", label: "Price, high to low" }, { value: "price", label: "Price, low to high" }, { value: "-created", label: "Newest first" }];
const SORT_BY = { name: (item) => item.name || "", price: (item) => Number(item.price) || 0, created: (item) => new Date(item.createdAt || 0).getTime() };
const STATUS_TEST = { all: () => true, active: (item) => item.isActive, inactive: (item) => !item.isActive, selected: (item) => item.visibility === "selected" };
const STATUS_LABEL = { active: "Active", inactive: "Inactive", selected: "For selected clients" };

const blank = () => ({ name: "", slug: "", description: "", price: "", pricingMode: "fixed", visibility: "all", clients: [], services: [], isActive: true });
const input = "mt-2 min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-100 disabled:bg-surface-soft";
const groups = [{ value: "content", label: "Content & Ads" }, { value: "seo", label: "SEO" }, { value: "development", label: "Development" }];
const groupName = (service) => groups.find((group) => group.value === (service?.serviceGroup || "content"))?.label || "Unavailable";
const currency = (value) => `\u20b9${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const serviceCount = (item) => { const count = item.services?.length || 0; return `${count} ${count === 1 ? "service" : "services"}`; };
// Names come populated from the server; the loaded service list fills in any that arrive as bare ids.
const serviceNames = (item, services) => (item.services || []).map((entry) => entry.service?.name || services.find((service) => String(service._id) === String(entry.service))?.name).filter(Boolean).join(", ") || "No services";
const eligibility = (item) => item.visibility === "selected" ? `${item.clients?.length || 0} selected ${item.clients?.length === 1 ? "client" : "clients"}` : "All eligible clients";

// Green while clients can pick it, amber while it is switched off.
function PackageStatus({ active }) {
  return <span className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-[0.8125rem] font-semibold ${active ? "bg-success-bg text-success" : "bg-warning-bg text-warning"}`}><span className={`h-2 w-2 rounded-full ${active ? "bg-success" : "bg-warning"}`} aria-hidden="true" />{active ? "Active" : "Inactive"}</span>;
}

// Edit, then the switch (primary when it would put the package back on offer), then Delete behind the More menu.
function PackageActions({ item, busy, onEdit, onToggle, onRemove }) {
  return <div className="flex items-center gap-2">
    <button type="button" disabled={busy} onClick={() => onEdit(item)} aria-label={`Edit ${item.name}`} className="dashboard-action dashboard-action--secondary dashboard-action--compact"><Edit3 size={15} aria-hidden="true" />Edit</button>
    <button type="button" disabled={busy} onClick={() => onToggle(item)} aria-label={`${item.isActive ? "Deactivate" : "Activate"} ${item.name}`} className={`dashboard-action dashboard-action--compact min-w-[6.5rem] ${item.isActive ? "dashboard-action--secondary" : "dashboard-action--primary"}`}>{item.isActive ? "Deactivate" : "Activate"}</button>
    <RowMenu label={`More actions for ${item.name}`} disabled={busy} items={[{ key: "delete", label: "Delete package", icon: Trash2, tone: "danger", onSelect: () => onRemove(item) }]} />
  </div>;
}

export default function AdminPackages() {
  const confirm = useConfirm();
  const { filters, setFilter, setFilters, clear, filterCount } = useListParams(DEFAULTS, ALLOWED);
  const [packages, setPackages] = useState([]);
  const [services, setServices] = useState([]);
  const [clients, setClients] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // Deleted packages are hidden at once and removed when the Undo toast closes.
  const [hiddenPackages, hidePackage] = useHiddenIds();
  const [errors, setErrors] = useState({});
  const { errors: fieldErrors, formRef, fieldProps, showError, clearError, clearErrors } = useFieldErrors();
  const [category, setCategory] = useState("content");
  const [serviceId, setServiceId] = useState("");
  const [expanded, setExpanded] = useState({});
  const [clientLoading, setClientLoading] = useState(false);
  const [clientError, setClientError] = useState("");
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [openedWith, setOpenedWith] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true); setErrors({});
      const results = await Promise.allSettled([packageService.listAdmin(), serviceService.getAdminServices()]);
      if (!active) return;
      const nextErrors = {};
      if (results[0].status === "fulfilled") setPackages(results[0].value.packages || []);
      else nextErrors.packages = results[0].reason.response?.data?.message || "Unable to load packages.";
      if (results[1].status === "fulfilled") setServices(results[1].value.services || []);
      else nextErrors.services = results[1].reason.response?.data?.message || "Unable to load services.";
      setErrors(nextErrors); setLoading(false);
    };
    load();
    return () => { active = false; };
  }, [retry]);
  const serviceKey = form.services.map((entry) => entry.serviceId).sort().join(",");
  useEffect(() => {
    let active = true;
    // Reset the dependent remote resource before fetching its new permissions.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClients([]); setClientError("");
    if (!serviceKey || form.visibility !== "selected") { setClientLoading(false); return; }
    setClientLoading(true);
    packageService.eligibleClients(serviceKey.split(",").map((id) => ({ serviceId: id })))
      .then((data) => { if (active) setClients(data.clients || []); })
      .catch((error) => { if (active) setClientError(error.response?.data?.message || "Unable to load eligible clients."); })
      .finally(() => { if (active) setClientLoading(false); });
    return () => { active = false; };
  }, [serviceKey, form.visibility, retry]);
  useEffect(() => {
    let active = true;
    // Debounced synchronization with the server pricing resource.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreview(null); setPreviewError("");
    if (!form.services.length) { setPreviewLoading(false); return; }
    setPreviewLoading(true);
    const timer = setTimeout(() => packageService.preview(form.services)
      .then((data) => { if (active) setPreview(data.price); })
      .catch((error) => { if (active) setPreviewError(error.response?.data?.message || "Unable to calculate price."); })
      .finally(() => { if (active) setPreviewLoading(false); }), 350);
    return () => { active = false; clearTimeout(timer); };
  }, [form.services]);
  const update = (key, value) => { clearError(key); setForm((current) => ({ ...current, [key]: value })); };
  const reset = () => { clearErrors(); setEditing(null); setForm(blank()); setExpanded({}); setServiceId(""); setPanelOpen(false); };
  /* Opens the side panel on a form, remembering it so closing with edits can ask first. */
  const openPanel = (next, id = null) => { clearErrors(); setEditing(id); setForm(next); setOpenedWith(JSON.stringify(next)); setExpanded({}); setServiceId(""); setPanelOpen(true); };
  const closePanel = async () => {
    if (saving) return;
    if (JSON.stringify(form) !== openedWith && !(await confirm({ title: "Discard your changes?", description: "Your edits to this package haven't been saved.", confirmLabel: "Discard", cancelLabel: "Keep editing", destructive: true }))) return;
    reset();
  };
  const add = () => {
    const service = services.find((item) => String(item._id) === serviceId);
    if (!service || service.isActive !== true || form.services.some((entry) => entry.serviceId === serviceId)) return;
    update("services", [...form.services, { serviceId, quantity: service.minQuantity || 1, pricingOptionId: "", formData: {} }]);
    setExpanded((current) => ({ ...current, [serviceId]: true })); setServiceId("");
  };
  const save = async (event) => {
    event.preventDefault();
    clearErrors();
    if (!form.services.length) return showError("services", "Add at least one service.");
    if (form.visibility === "selected" && !form.clients.length) return showError("clients", "Choose at least one client, or show it to all eligible clients.");
    if (form.visibility === "selected" && form.clients.some((id) => !clients.some((client) => client._id === id))) return showError("clients", "Remove the clients marked not eligible before saving.");
    setSaving(true);
    try {
      const data = editing ? await packageService.update(editing, form) : await packageService.create(form);
      toast.success(data.message); reset(); setRetry((value) => value + 1);
    } catch (error) {
      const message = error.response?.data?.message || "Unable to save package.";
      const field = matchField(message, { slug: /slug/i, price: /price/i, clients: /client/i, services: /service/i });
      if (field) showError(field, message); else toast.error(message);
    }
    finally { setSaving(false); }
  };
  const edit = (item) => {
    openPanel({ ...blank(), ...item, services: item.services.map((entry) => ({ serviceId: String(entry.service?._id || entry.service), quantity: entry.quantity, pricingOptionId: entry.pricingOptionId || "", formData: entry.formData || {} })), clients: item.clients?.map((client) => String(client._id || client)) || [] }, item._id);
  };
  const toggleActive = async (item) => {
    setSaving(true);
    try {
      const data = await packageService.update(item._id, { isActive: !item.isActive });
      toast.success(data.message);
      if (editing === item._id) update("isActive", !item.isActive);
      setRetry((value) => value + 1);
    } catch (error) { toast.error(error.response?.data?.message || "Unable to change package status."); }
    finally { setSaving(false); }
  };
  // Missing services or clients are explained beside their group on save, so they don't grey out the button.
  const canSave = !saving && !loading && !errors.services && !previewLoading && !previewError && !(form.visibility === "selected" && (clientLoading || Boolean(clientError)));
  const available = services.filter((service) => service.isActive === true && (service.serviceGroup || "content") === category && !form.services.some((entry) => entry.serviceId === String(service._id)));
  const removePackage = (item) => {
    if (editing === item._id) reset();
    hidePackage(item._id);
    withUndo({
      message: `Package ${item.name} deleted.`,
      commit: () => packageService.remove(item._id),
      undo: () => hidePackage(item._id, false),
      done: () => setPackages((current) => current.filter((entry) => entry._id !== item._id)),
    });
  };
  const shownPackages = packages.filter((item) => !hiddenPackages.has(item._id));
  const query = filters.q.trim().toLowerCase();
  const listed = sortItems(shownPackages.filter((item) => (!query || [item.name, item.slug].some((value) => value?.toLowerCase().includes(query))) && STATUS_TEST[filters.status](item)), filters.sort, SORT_BY);
  const paged = usePaged(listed, { size: 25, resetKey: JSON.stringify({ ...filters, sort: undefined }) });
  const views = [{ key: "all", label: "All packages" }, ...Object.entries(STATUS_LABEL).map(([key, label]) => ({ key, label }))]
    .map((view) => ({ ...view, count: shownPackages.filter(STATUS_TEST[view.key]).length, active: !query && filters.status === view.key,
      onSelect: () => setFilters((current) => ({ ...current, q: "", status: view.key })) }));
  const activeCount = shownPackages.filter((item) => item.isActive).length;
  return <>
    <CompactBand start title="Packages"
      line={loading ? "Loading packages…" : `${shownPackages.length} ${shownPackages.length === 1 ? "package" : "packages"} · ${activeCount} offered to clients`}
      actions={<button type="button" className="dashboard-action dashboard-action--primary" disabled={loading || Boolean(errors.services)} onClick={() => openPanel(blank())}><Plus size={16} aria-hidden="true" />New package</button>} />
    <div className="w-full max-w-(--page-data)">
    <QuickViews views={views} loading={loading} />
    <section className="dash-filters mb-5" aria-label="Filters">
      <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
        <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search packages" placeholder="Search packages..." /></div>
          <PhoneFilters count={filterCount}>
        <div className="min-w-0 lg:w-[200px] lg:shrink-0">
          <CustomSelect compact aria-label="Filter packages" value={filters.status} onChange={(value) => setFilter("status", value)}
            options={[{ value: "all", label: "All packages" }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))]} />
        </div>
        <div className="min-w-0 lg:w-[190px] lg:shrink-0">
          <CustomSelect compact aria-label="Sort packages" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
        </div>
          </PhoneFilters>
      </div>
      <ActiveFilters filters={[{ label: "Search", value: filters.q.trim() }, { label: "Showing", value: STATUS_LABEL[filters.status] || "" }]} onClear={clear} />
    </section>
    {Object.values(errors).length > 0 && <div role="alert" className="mt-5 rounded-xl border border-danger-border bg-danger-bg p-4 text-sm text-red-700">{Object.values(errors).map((message) => <p key={message}>{message}</p>)}<button type="button" className="dashboard-action dashboard-action--secondary mt-3" onClick={() => setRetry((value) => value + 1)}>Retry loading</button></div>}
    <SidePanel open={panelOpen} onClose={closePanel} busy={saving} size="lg"
      title={editing ? `Edit ${packages.find((item) => item._id === editing)?.name || "package"}` : "New package"}
      description="Pick the services, set the price and choose who can see it."
      footer={<>
        <button type="button" onClick={closePanel} disabled={saving} className="dashboard-action dashboard-action--secondary">Cancel</button>
        <button type="submit" form="package-form" disabled={!canSave} className="dashboard-action dashboard-action--primary">{saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}{saving ? "Saving…" : editing ? "Save changes" : "Create package"}</button>
      </>}>
    <form id="package-form" ref={formRef} onSubmit={save} className="[&_.custom-select-trigger]:min-h-11 [&_.custom-select-trigger]:py-2.5">
      <fieldset disabled={saving} className="min-w-0 disabled:opacity-70">
        <FormSection title="Name" description="Clients see the name and description in the package catalogue."><div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-text-secondary">Package name<input required data-modal-initial-focus maxLength={120} data-error-missing="Give the package a name." value={form.name} onChange={(event) => { const name = event.target.value; setForm((current) => ({ ...current, name, slug: !editing && (!current.slug || current.slug === slugify(current.name)) ? slugify(name) : current.slug })); }} className={input} {...fieldProps("name")} /><FieldError name="name" errors={fieldErrors} /></label>
          <label className="text-sm font-medium text-text-secondary">Slug<input required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Use lowercase letters, numbers and single hyphens, like content-starter." data-error-missing="Add a slug, like content-starter." value={form.slug} onChange={(event) => update("slug", event.target.value)} className={input} {...fieldProps("slug", fieldErrors.slug ? undefined : "package-slug-hint")} /><FieldError name="slug" errors={fieldErrors} />{!fieldErrors.slug && <span id="package-slug-hint" className="mt-1.5 block text-xs font-normal text-text-muted">Filled in from the name. Used in the package's link.</span>}</label>
          <label className="text-sm font-medium text-text-secondary sm:col-span-2">Description<textarea maxLength={1000} value={form.description} onChange={(event) => update("description", event.target.value)} className={input} rows={2} /></label>
        </div></FormSection>
        <FormSection title="Price" description="Set one price, or let it add up from the services below."><div className="grid gap-4 sm:grid-cols-2">
          <CustomSelect label="Pricing mode" value={form.pricingMode} onChange={(value) => update("pricingMode", value)} options={[{ value: "fixed", label: "Fixed package price" }, { value: "calculated", label: "Calculated from included services" }]} />
          {form.pricingMode === "fixed" && <label className="text-sm font-medium text-text-secondary">Package price (INR, before GST)<input required type="number" min="0" step="0.01" data-error-missing="Enter the package price." value={form.price} onChange={(event) => update("price", event.target.value)} className={input} {...fieldProps("price")} /><FieldError name="price" errors={fieldErrors} /></label>}
        </div><p role="status" className="mt-3 text-xs leading-5 text-text-muted">{previewLoading ? "Calculating service price..." : preview !== null ? `Configured services: ${currency(preview)} before GST and coupons. Client choices may change calculated pricing.` : "Add services to preview calculated pricing."}</p>{previewError && <p role="alert" className="mt-2 text-sm text-danger">{previewError}</p>}</FormSection>
        <FormSection title="Included services" description="Add each service and set its quantity and options." data-field="services">
          <div className="grid items-end gap-3 sm:grid-cols-[160px_1fr_auto]"><CustomSelect label="Category" value={category} onChange={(value) => { setCategory(value); setServiceId(""); }} options={groups} />
            <CustomSelect label="Service" searchable disabled={loading || Boolean(errors.services)} value={serviceId} onChange={setServiceId} placeholder={loading ? "Loading services..." : available.length ? "Search or select a service" : "No available services in this category"} options={available.map((service) => ({ value: String(service._id), label: service.name }))} />
            <button type="button" disabled={!serviceId || loading || form.services.length >= 50} onClick={add} className="dashboard-action dashboard-action--secondary"><Plus size={16} />Add service</button>
          </div>
          {!loading && !errors.services && !available.length && <p role="status" className="mt-3 text-xs text-text-muted">No additional active services in {groups.find((group) => group.value === category)?.label}. Check service status in Services or choose another category.</p>}
          <div className="mt-4 space-y-3">{form.services.map((entry) => {
            const service = services.find((item) => String(item._id) === entry.serviceId);
            return <article key={entry.serviceId} className="space-y-4 rounded-xl border border-border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-text-primary">{service?.name || "Unavailable service"}</h3><p className="mt-1 text-xs text-text-muted">{groupName(service)} &middot; Quantity {entry.quantity}</p>{(!service || !service.isActive) && <p className="mt-1 text-xs text-danger">This service is inactive or unavailable. Remove it before saving.</p>}</div><div className="flex gap-2"><button type="button" disabled={!service} aria-expanded={Boolean(expanded[entry.serviceId])} aria-controls={`configure-${entry.serviceId}`} className="dashboard-action dashboard-action--secondary dashboard-action--compact" onClick={() => setExpanded((current) => ({ ...current, [entry.serviceId]: !current[entry.serviceId] }))}><Settings2 size={14} />{expanded[entry.serviceId] ? "Done" : "Configure"}</button><button type="button" aria-label={`Remove ${service?.name || "service"}`} className="dashboard-action dashboard-action--destructive dashboard-action--compact" onClick={() => update("services", form.services.filter((item) => item.serviceId !== entry.serviceId))}><Trash2 size={14} /></button></div></div>
              {expanded[entry.serviceId] && service && <div id={`configure-${entry.serviceId}`}><PackageServiceConfiguration service={service} entry={entry} onChange={(next) => update("services", form.services.map((item) => item.serviceId === entry.serviceId ? next : item))} /></div>}
            </article>;
          })}{!form.services.length && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-text-muted">Add your first service using the selector above.</p>}</div>
          <FieldError name="services" errors={fieldErrors} />
        </FormSection>
        <FormSection title="Who can see it" description="Clients must have permission to order every included service, whichever you choose."><div role="group" aria-label="Package visibility" className="flex flex-wrap gap-2">{[{ value: "all", label: "All eligible clients" }, { value: "selected", label: "Selected clients" }].map((option) => <button key={option.value} type="button" aria-pressed={form.visibility === option.value} onClick={() => update("visibility", option.value)} className={`dashboard-action ${form.visibility === option.value ? "dashboard-action--primary" : "dashboard-action--secondary"}`}>{option.label}</button>)}</div>
          {form.visibility === "selected" && <div className="mt-4 space-y-3" data-field="clients"><CustomSelect label="Eligible clients" aria-required="true" searchable multiple value={form.clients} disabled={clientLoading || !form.services.length || Boolean(clientError)} onChange={(value) => update("clients", value)} placeholder={!form.services.length ? "Add services first" : clientLoading ? "Loading eligible clients..." : "Search clients by name or email"} options={clients.map((client) => ({ value: client._id, label: `${client.name} | ${client.email || "No email"}` }))} />
            {clientError && <p role="alert" className="text-sm text-danger">{clientError} <button type="button" className="underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}
            {!clientLoading && !clientError && form.services.length > 0 && !clients.length && <p role="status" className="text-sm text-text-muted">No active clients have access to all included services. Update client permissions in Users or revise the included services.</p>}
            <div className="flex flex-wrap gap-2">{form.clients.map((id) => { const client = clients.find((item) => item._id === id); const assigned = packages.find((item) => item._id === editing)?.clients?.find((item) => String(item._id || item) === id); return <span key={id} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1 text-xs ${!client && !clientLoading ? "border-danger-border bg-danger-bg text-red-700" : "border-border bg-surface-soft text-text-secondary"}`}>{client?.name || assigned?.name || id}{!client && !clientLoading ? " (not eligible)" : ""}<button type="button" aria-label={`Remove client ${client?.name || id}`} onClick={() => update("clients", form.clients.filter((value) => value !== id))} className="rounded p-1 hover:bg-zinc-200"><X size={14} /></button></span>; })}</div>
            {form.clients.length > 0 && <button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact" onClick={() => update("clients", [])}>Clear selection</button>}
            {!form.clients.length && !fieldErrors.clients && <p className="text-xs text-text-muted">Select at least one eligible client to save.</p>}
            <FieldError name="clients" errors={fieldErrors} />
          </div>}
          <label className="mt-4 flex items-center gap-2 text-sm text-text-secondary"><input type="checkbox" className="dash-check" checked={form.isActive} onChange={(event) => update("isActive", event.target.checked)} />Active: available in the client package catalogue</label>
        </FormSection>
      </fieldset>
    </form>
    </SidePanel>
    {loading ? <ListLoading label="Loading packages" /> : <section aria-label="Existing packages">
      {listed.length > 0 && <div className="hidden overflow-hidden rounded-xl border border-border bg-white lg:block"><div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse">
          <thead><tr className="border-b border-border bg-surface-muted">{["Package", "Included services", "Estimated value", "Eligibility", "Status", "Actions"].map((head, index) => <th key={head} scope="col" className={`${index === 0 || index === 5 ? "px-6" : "px-4"} py-3.5 text-left text-sm font-semibold text-text-primary`}>{head}</th>)}</tr></thead>
          <tbody className="divide-y divide-zinc-100">{paged.pageItems.map((item) => <tr key={item._id} className="transition hover:bg-surface-soft/70">
            <td className="px-6 py-5"><p className="text-[0.9375rem] font-semibold text-text-primary">{item.name}</p>{item.description && <p className="mt-0.5 line-clamp-1 max-w-[18rem] text-[0.8125rem] text-text-secondary">{item.description}</p>}</td>
            <td className="px-4 py-5"><p className="text-[0.9375rem] font-semibold text-text-primary">{serviceCount(item)}</p><p className="mt-0.5 max-w-[16rem] truncate text-[0.8125rem] text-text-secondary">{serviceNames(item, services)}</p></td>
            <td className="px-4 py-5"><p className="text-[0.9375rem] font-semibold tabular-nums text-text-primary">{currency(item.price)}</p><p className="mt-0.5 text-[0.8125rem] text-text-secondary">{item.pricingMode === "calculated" ? "Adds up from services" : "Fixed price"}</p></td>
            <td className="px-4 py-5 text-[0.9375rem] text-text-primary">{eligibility(item)}</td>
            <td className="px-4 py-5"><PackageStatus active={item.isActive} /></td>
            <td className="px-6 py-5"><PackageActions item={item} busy={saving || loading} onEdit={edit} onToggle={toggleActive} onRemove={removePackage} /></td>
          </tr>)}</tbody>
        </table>
      </div></div>}
      {listed.length > 0 && <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">{paged.pageItems.map((item) => <article key={item._id} className="rounded-xl border border-border bg-white p-5">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-base font-semibold text-text-primary">{item.name}</h2><p className="mt-0.5 truncate text-[0.8125rem] text-text-secondary">{serviceCount(item)} · {serviceNames(item, services)}</p></div><PackageStatus active={item.isActive} /></div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-text-muted">Estimated value</dt><dd className="mt-0.5 font-semibold tabular-nums text-text-primary">{currency(item.price)}</dd></div><div><dt className="text-xs text-text-muted">Eligibility</dt><dd className="mt-0.5 text-text-primary">{eligibility(item)}</dd></div></dl>
        <div className="mt-5"><PackageActions item={item} busy={saving || loading} onEdit={edit} onToggle={toggleActive} onRemove={removePackage} /></div>
      </article>)}</div>}
      {!errors.packages && !shownPackages.length && <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-text-muted">No packages yet. Use New package to bundle services for clients.</p>}
      {shownPackages.length > 0 && !listed.length && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-text-muted">No packages match these filters. <button type="button" onClick={clear} className="font-medium text-text-primary underline underline-offset-4">Clear filters</button></div>}
    </section>}
    {!loading && <Pagination paged={paged} label="packages" className="mt-4" />}
  </div>
  </>;
}
