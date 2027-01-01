import useOrderStatusRefresh, { notifyOrderStatusChange } from "../../hooks/useOrderStatusRefresh";
import OrderArchiveAction from "../../components/OrderArchiveAction";
import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import ConfirmDialog from "../../components/ConfirmDialog";
import PaymentStatusBadge from "../../components/PaymentStatusBadge";
import StatusBadge from "../../components/OrderStatusBadge";
import OrderPreview from "../../components/OrderPreview";
import { withUndo } from "../../utils/undo";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  ArrowDown,
  Bookmark,
  BookmarkPlus,
  ArrowUp,
  ArrowUpDown,
  ClipboardList,
  Download,
  Plus,
  X,
} from "lucide-react";

import { Link, useSearchParams } from "react-router-dom";

import adminOrderService from "../../services/adminOrderService";
import CustomSelect from "../../components/CustomSelect";
import OrderPaymentPinActions from "../../components/OrderPaymentPinActions";
import { useAuth } from "../../context/authSessionContext";
import { CompactBand, EmptyState, LoadProblem, RecordLink, RefreshButton, Segmented, SkeletonLine } from "../../components/dash";
import { ListLoading, ListSearch, PhoneFilters } from "../../components/dash/list";
import DateField from "../../components/dash/DateField";
import Pagination from "../../components/dash/Pagination";
import { showPage } from "../../components/dash/listMotion";
import usePaged from "../../components/dash/usePaged";
import { downloadCsv } from "../../utils/exportCsv";
import Modal from "../../components/Modal";
import { MAX_SAVED_VIEWS, MAX_VIEW_NAME, newViewId, readSavedViews, savedViewsKey, viewNameError, writeSavedViews } from "../../utils/savedViews";
import useEdgeFade from "../../hooks/useEdgeFade";
import {
  DEFAULT_FILTERS, ORDER_EXPORT_COLUMNS, PAYMENT_OPTIONS, QUICK_VIEWS, RANGE_OPTIONS, SORT_OPTIONS, STATUS_FILTER_OPTIONS, STATUS_OPTIONS,
  amountOf, applyOrderFilters, assigneeNameOf, clientNameOf, dueDayOf, exportFileName, filtersFromParams, filtersToParams, hasActiveFilters,
  isOverdue, isViewActive, OPEN_STATUSES, paymentMethodName, serviceNameOf, suggestViewName, viewFilters,
} from "../../utils/orderListState";

// Desktop grid: select box, order, client, service, amount, payment, status, actions.
const ROW_GRID = "grid-cols-[2rem_minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.75fr)_minmax(0,1fr)_minmax(0,1.1fr)_var(--orders-actions-width,0px)]";

const AdminOrders = () => {
  const { user } = useAuth();
  const staffMode = user?.role === "employee";
  const orderPath = staffMode ? "/staff/orders" : "/admin/orders";

  const [archived, setArchived] = useState(false);
  const viewsFade = useEdgeFade();
  // Filters live in the address bar, so a filtered list can be bookmarked or sent to a teammate,
  // and links such as /admin/orders?status=on_hold (from the overview) open already filtered.
  const [params, setParams] = useSearchParams();
  // Staff work to deadlines, so their list opens soonest-due first unless the address picks a sort.
  const [filters, setFilters] = useState(() => ({ ...filtersFromParams(params), ...(staffMode && !params.get("sort") ? { sort: "due" } : {}) }));
  const setFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    const next = filtersToParams(filters).toString();
    if (next !== params.toString()) setParams(next, { replace: true });
  }, [filters, params, setParams]);

  /* =====================================================
     LOAD ORDERS
  ====================================================== */

  const readOrders = useCallback(async () => {
    const response = await adminOrderService.getAdminOrders(staffMode, archived);
    return Array.isArray(response?.orders) ? response.orders : [];
  }, [staffMode, archived]);
  const { data: orders, setData: setOrders, loading, refreshing, error, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load orders." });
  useOrderStatusRefresh(loadOrders);
  const hasActivePins = orders.some((order) => order.codPinStatus === "active");
  useEffect(() => {
    if (!hasActivePins) return;
    const refresh = () => { if (document.visibilityState === "visible") loadOrders(true); };
    const interval = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, [hasActivePins, loadOrders]);

  /* =====================================================
     FILTER, SORT, PAGE
  ====================================================== */

  /* Changes waiting on an Undo toast: archived rows are hidden and new statuses shown until they are sent,
     so an automatic refresh in the meantime doesn't bring the old state back. */
  const [hidden, setHidden] = useState(() => new Set());
  const [statusOverrides, setStatusOverrides] = useState({});
  const setHiddenId = useCallback((id, on) => setHidden((current) => {
    const next = new Set(current);
    if (on) next.add(id); else next.delete(id);
    return next;
  }), []);
  const setOverride = useCallback((id, status) => setStatusOverrides((current) => {
    const next = { ...current };
    if (status) next[id] = status; else delete next[id];
    return next;
  }), []);
  const shownOrders = useMemo(() => orders.filter((order) => !hidden.has(order._id))
    .map((order) => (statusOverrides[order._id] ? { ...order, orderStatus: statusOverrides[order._id] } : order)), [orders, hidden, statusOverrides]);

  const context = useMemo(() => ({ userId: user?._id || user?.id }), [user]);
  const filteredOrders = useMemo(() => applyOrderFilters(shownOrders, filters, new Date(), context), [shownOrders, filters, context]);
  // "Assigned to me" only means something to staff; admins assign rather than take orders.
  const quickViews = QUICK_VIEWS.filter((view) => staffMode || !view.staffOnly);
  const hasFilters = hasActiveFilters(filters);
  const paged = usePaged(filteredOrders, { size: 25, resetKey: `${archived}|${JSON.stringify(filters)}` });
  const clearFilters = () => setFilters((current) => ({ ...DEFAULT_FILTERS, sort: current.sort }));
  const applyView = (view) => setFilters((current) => ({ ...viewFilters(view), sort: current.sort }));

  /* Saved views: the user's own named filter sets, kept in this browser and in step across tabs. */
  const userId = user?._id || user?.id;
  const [savedViews, setSavedViews] = useState(() => readSavedViews(userId));
  const [saveDialog, setSaveDialog] = useState(null);
  useEffect(() => {
    const sync = (event) => { if (event.key === savedViewsKey(userId)) setSavedViews(readSavedViews(userId)); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [userId]);
  const currentParams = filtersToParams(filters).toString();
  const matchingSaved = savedViews.find((view) => view.params === currentParams);
  const storeViews = (next) => {
    if (!writeSavedViews(userId, next)) { toast.error("This browser won't let the dashboard save views (private browsing or storage turned off)."); return false; }
    setSavedViews(next);
    return true;
  };
  const applySaved = (view) => setFilters(filtersFromParams(new URLSearchParams(view.params)));
  const openSaveDialog = () => setSaveDialog({ name: suggestViewName(filters), error: "" });
  const saveView = (event) => {
    event.preventDefault();
    const error = viewNameError(saveDialog.name, savedViews);
    if (error) { setSaveDialog((current) => ({ ...current, error })); return; }
    const view = { id: newViewId(), name: saveDialog.name.trim(), params: currentParams };
    if (storeViews([...savedViews, view])) { setSaveDialog(null); toast.success(`Saved "${view.name}".`); }
  };
  const deleteView = (view) => {
    const before = savedViews;
    if (!storeViews(savedViews.filter((item) => item.id !== view.id))) return;
    toast(`Deleted "${view.name}".`, { action: { label: "Undo", onClick: () => storeViews(before) } });
  };

  const sortBy = (column) => setFilters((current) => {
    const pairs = { date: ["newest", "oldest"], amount: ["amount_desc", "amount_asc"], client: ["client", "client"] };
    const [first, second] = pairs[column];
    return { ...current, sort: current.sort === first && first !== second ? second : first };
  });

  /* =====================================================
     SELECTION AND BULK ACTIONS
  ====================================================== */

  const [selected, setSelected] = useState(() => new Set());
  // Only orders still in the filtered list count, so a hidden order is never changed by mistake.
  const selectedOrders = useMemo(() => filteredOrders.filter((order) => selected.has(order._id)), [filteredOrders, selected]);
  const pageIds = paged.pageItems.map((order) => order._id);
  const pageSelected = pageIds.filter((id) => selected.has(id)).length;
  const toggleOne = (id) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const togglePage = () => setSelected((current) => {
    const next = new Set(current);
    if (pageSelected === pageIds.length) pageIds.forEach((id) => next.delete(id));
    else pageIds.forEach((id) => next.add(id));
    return next;
  });
  const clearSelection = () => setSelected(new Set());

  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState("");
  const bulkLabel = STATUS_OPTIONS.find((option) => option.value === bulkStatus)?.label || "";
  const bulkTargets = selectedOrders.filter((order) => order.orderStatus !== bulkStatus);
  const completedTargets = bulkTargets.filter((order) => order.orderStatus === "completed").length;

  /* Assigning: only admins can, so staff never load the team list. "none" takes orders off everyone. */
  const loadTeam = useCallback(async () => (staffMode ? [] : (await adminOrderService.getAssignableStaff()).staff || []), [staffMode]);
  const team = useAsyncResource(loadTeam, { initialData: [], errorMessage: "Unable to load the team." });
  const teamOptions = useMemo(() => [...(team.data || []).map((person) => ({ value: String(person._id), label: person.name || `@${person.username}` })),
    { value: "none", label: "Nobody (unassign)" }], [team.data]);
  const [bulkAssignee, setBulkAssignee] = useState("");
  const bulkAssigneeLabel = teamOptions.find((option) => option.value === bulkAssignee)?.label || "";
  const assigneeIdOf = (order) => (order?.assignedTo ? String(order.assignedTo._id || order.assignedTo) : "");
  const assignTargets = selectedOrders.filter((order) => assigneeIdOf(order) !== (bulkAssignee === "none" ? "" : bulkAssignee));
  const runBulkAssign = async () => {
    if (!bulkAssignee || bulkBusy) return;
    setBulkBusy(true);
    const failed = [];
    let done = 0;
    for (const order of assignTargets) {
      setBulkProgress(`Assigning ${done + 1} of ${assignTargets.length}…`);
      try {
        // The same request as the order page, one order at a time, so each keeps its activity entry
        // and a change made meanwhile by someone else is reported instead of overwritten.
        await adminOrderService.updateAssignment(order._id, { assignedTo: bulkAssignee === "none" ? null : bulkAssignee });
        done += 1;
      } catch (assignError) {
        failed.push(`${order.orderNumber || order._id}: ${assignError.response?.data?.message || "could not be assigned"}`);
      }
    }
    setBulkBusy(false);
    setBulkProgress("");
    setBulkAssignee("");
    if (done) toast.success(bulkAssignee === "none" ? `${done} ${done === 1 ? "order" : "orders"} unassigned.` : `${done} ${done === 1 ? "order" : "orders"} assigned to ${bulkAssigneeLabel}.`);
    if (failed.length) toast.error(`${failed.length} not assigned. ${failed.slice(0, 3).join(" · ")}${failed.length > 3 ? " …" : ""}`);
    clearSelection();
    loadOrders(true);
  };
  /* The preview's Assigned to: saved at once, the list refreshed after. */
  const assignOne = async (order, value) => {
    try {
      await adminOrderService.updateAssignment(order._id, { assignedTo: value === "none" ? null : value });
      toast.success(value === "none" ? `${order.orderNumber || "Order"} unassigned.` : `${order.orderNumber || "Order"} assigned to ${teamOptions.find((option) => option.value === value)?.label || "them"}.`);
    } catch (assignError) {
      toast.error(assignError.response?.data?.message || "Unable to save the assignment.");
    }
    loadOrders(true);
  };

  const runBulkStatus = async () => {
    if (!bulkStatus || bulkBusy) return;
    setBulkBusy(true);
    const failed = [];
    let done = 0;
    for (const order of bulkTargets) {
      setBulkProgress(`Updating ${done + 1} of ${bulkTargets.length}…`);
      try {
        // One at a time, each checked against the status the list showed, so a change made
        // meanwhile by someone else is reported instead of overwritten.
        await adminOrderService.updateOrderStatus(order._id, bulkStatus, staffMode,
          { expectedStatus: order.orderStatus, confirmCompleted: order.orderStatus === "completed" });
        done += 1;
      } catch (updateError) {
        failed.push(`${order.orderNumber || order._id}: ${updateError.response?.data?.message || "could not be updated"}`);
      }
    }
    setBulkBusy(false);
    setBulkProgress("");
    setBulkStatus("");
    if (done) {
      notifyOrderStatusChange();
      toast.success(`${done} ${done === 1 ? "order" : "orders"} moved to ${bulkLabel}.`);
    }
    if (failed.length) toast.error(`${failed.length} not updated. ${failed.slice(0, 3).join(" · ")}${failed.length > 3 ? " …" : ""}`);
    clearSelection();
    loadOrders(true);
  };

  /* =====================================================
     PREVIEW AND KEYBOARD
     A plain click on a row opens a preview beside the list (Ctrl/⌘-click still opens
     the order in a new tab). J and K move between orders, X ticks the focused one.
  ====================================================== */

  const [previewId, setPreviewId] = useState(null);
  const lastIndex = useRef(0);
  const previewIndex = previewId ? filteredOrders.findIndex((order) => order._id === previewId) : -1;
  useEffect(() => { if (previewIndex >= 0) lastIndex.current = previewIndex; }, [previewIndex]);
  const previewOrder = previewId ? shownOrders.find((order) => order._id === previewId) || null : null;
  const focusRow = (id) => requestAnimationFrame(() => document.querySelector(`[data-order-link="${id}"]`)?.focus({ preventScroll: false }));
  const showOrderAt = (index) => {
    const order = filteredOrders[index];
    if (!order) return false;
    const page = Math.floor(index / paged.size) + 1;
    if (page !== paged.page) paged.setPage(page);
    return order;
  };
  const stepPreview = (direction) => {
    // An order that just left the list (its status no longer matches the filter) keeps its place.
    const from = previewIndex >= 0 ? previewIndex : lastIndex.current - (direction > 0 ? 1 : 0);
    const order = showOrderAt(Math.min(Math.max(from + direction, 0), filteredOrders.length - 1));
    if (order) setPreviewId(order._id);
  };
  const closePreview = () => {
    const id = previewId;
    setPreviewId(null);
    if (id) focusRow(id);
  };
  const changeStatus = (order, status) => {
    // A change still waiting to be sent counts: the next one is sent after it, from that status.
    const before = statusOverrides[order._id] || orders.find((item) => item._id === order._id)?.orderStatus || order.orderStatus;
    const label = STATUS_OPTIONS.find((option) => option.value === status)?.label || status;
    setOverride(order._id, status);
    withUndo({
      key: `order:${order._id}`,
      message: `${order.orderNumber || "Order"} moved to ${label}.`,
      commit: () => adminOrderService.updateOrderStatus(order._id, status, staffMode, { expectedStatus: before, confirmCompleted: before === "completed" }),
      undo: () => setOverride(order._id, before),
      done: () => {
        setOrders((current) => current.map((item) => (item._id === order._id ? { ...item, orderStatus: status } : item)));
        // Keep a later change that is still waiting on screen.
        setStatusOverrides((current) => {
          if (current[order._id] !== status) return current;
          const next = { ...current };
          delete next[order._id];
          return next;
        });
        notifyOrderStatusChange();
      },
    });
  };

  // The key handler is added once; these keep it reading the current page.
  const pageItemsRef = useRef(paged.pageItems);
  const keyState = useRef({});
  useEffect(() => { pageItemsRef.current = paged.pageItems; keyState.current = { paged, toggleOne }; });
  useEffect(() => {
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) || active.isContentEditable || active.closest("[role=listbox], [aria-expanded=true]"))) return;
      const key = event.key.toLowerCase();
      if (!["j", "k", "x"].includes(key)) return;
      const items = pageItemsRef.current;
      if (!items.length || !window.matchMedia("(min-width: 1024px)").matches) return;
      const currentId = active?.getAttribute?.("data-order-link");
      const index = items.findIndex((order) => order._id === currentId);
      event.preventDefault();
      if (key === "x") { if (index >= 0) keyState.current.toggleOne(items[index]._id); return; }
      const { paged: pager } = keyState.current;
      const next = index < 0 ? 0 : index + (key === "j" ? 1 : -1);
      if (next >= items.length && pager.page < pager.pageCount) { pager.setPage(pager.page + 1); requestAnimationFrame(() => document.querySelector("[data-order-link]")?.focus()); return; }
      if (next < 0 && pager.page > 1) { pager.setPage(pager.page - 1); requestAnimationFrame(() => [...document.querySelectorAll("[data-order-link]")].pop()?.focus()); return; }
      const target = items[Math.min(Math.max(next, 0), items.length - 1)];
      document.querySelector(`[data-order-link="${target._id}"]`)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const exportOrders = (list, prefix) => {
    if (!list.length) return;
    downloadCsv(exportFileName(prefix), ORDER_EXPORT_COLUMNS, list);
    toast.success(`Exported ${list.length} ${list.length === 1 ? "order" : "orders"}.`);
  };

  const selectAllRef = useRef(null);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = pageSelected > 0 && pageSelected < pageIds.length;
  }, [pageSelected, pageIds.length]);

  const statusLabel = STATUS_FILTER_OPTIONS.find((option) => option.value === filters.status)?.label;
  const paymentLabel = PAYMENT_OPTIONS.find((option) => option.value === filters.payment)?.label;
  const rangeLabel = filters.range === "custom"
    ? [filters.from, filters.to].filter(Boolean).join(" to ") || ""
    : filters.range === "any" ? "" : RANGE_OPTIONS.find((option) => option.value === filters.range)?.label;

  // One line of counts for the band. The quick views under it filter by the same things.
  const OPEN = ["pending", "processing", "confirmed", "in_progress", "on_hold"];
  const openCount = shownOrders.filter((order) => OPEN.includes(order.orderStatus)).length;
  const overdueCount = shownOrders.filter((order) => isOverdue(order)).length;
  const unassignedCount = shownOrders.filter((order) => OPEN.includes(order.orderStatus) && !order.assignedTo).length;
  const mineCount = shownOrders.filter((order) => OPEN.includes(order.orderStatus) && String(order.assignedTo?._id || order.assignedTo || "") === String(context.userId)).length;
  const bandLine = loading && !orders.length ? <SkeletonLine label="Loading orders" />
    : archived ? `${shownOrders.length.toLocaleString("en-IN")} archived ${shownOrders.length === 1 ? "order" : "orders"}.`
      : [`${openCount.toLocaleString("en-IN")} open`, staffMode ? `${mineCount} assigned to you` : `${unassignedCount} not assigned`, `${overdueCount} overdue`].join(" · ");

  return (
    <>
    <CompactBand start title="Orders" line={bandLine} actions={<>
        {user?.role === "admin" && <Segmented label="Order archive view" value={archived} onChange={(value) => { setArchived(value); clearSelection(); }}
          options={[{ value: false, label: "Active" }, { value: true, label: "Archived" }]} />}
        <button type="button" className="dashboard-action dashboard-action--secondary" disabled={!filteredOrders.length}
          onClick={() => exportOrders(filteredOrders, archived ? "archived-orders" : "orders")}
          title={hasFilters ? "Download the orders that match your filters" : "Download every order in this list"}>
          <Download size={15} aria-hidden="true" /><span className="max-sm:sr-only">Export</span>
        </button>
        <RefreshButton auto={false} onClick={() => loadOrders(true)} busy={loading || refreshing} />
        {user?.role === "admin" && <Link to="/admin/orders/new" className="dashboard-action dashboard-action--primary">
          <Plus size={15} aria-hidden="true" />New order
        </Link>}
      </>} />
    <div style={{ "--orders-actions-width": user?.role === "admin" ? "40px" : "0px" }} className="w-full min-w-0 max-w-(--page-data)">

      {/* =====================================================
          ERROR
      ====================================================== */}

      {error && (
        <div className="mb-6"><LoadProblem title="Orders didn't load" reason={error} onRetry={() => loadOrders()} retrying={loading} /></div>
      )}

      {/* =====================================================
          QUICK VIEWS
      ====================================================== */}

      <div ref={viewsFade} className="dash-views" role="group" aria-label="Quick views">
        {quickViews.map((view) => {
          const active = isViewActive(view, filters);
          const count = view.key === "all" ? shownOrders.length : applyOrderFilters(shownOrders, { ...viewFilters(view), sort: "newest" }, new Date(), context).length;
          // An empty view has nothing to show, so it stays out of the row unless it is the one picked.
          if (!loading && !count && !active && view.key !== "all") return null;
          return <button key={view.key} type="button" aria-pressed={active} onClick={() => applyView(view)} className="dash-view">
            {view.label}<span className="dash-view__count">{loading ? "–" : count}</span>
          </button>;
        })}
        {savedViews.map((view) => {
          const active = view.params === currentParams;
          const count = applyOrderFilters(shownOrders, filtersFromParams(new URLSearchParams(view.params)), new Date(), context).length;
          return <span key={view.id} className="dash-saved">
            <button type="button" aria-pressed={active} onClick={() => applySaved(view)} className="dash-view" title="Your saved view">
              <Bookmark size={13} aria-hidden="true" />{view.name}<span className="dash-view__count">{loading ? "–" : count}</span>
            </button>
            <button type="button" className="dash-saved__remove" aria-label={`Delete saved view ${view.name}`} onClick={() => deleteView(view)}><X size={13} aria-hidden="true" /></button>
          </span>;
        })}
        {hasFilters && !matchingSaved && !quickViews.some((view) => isViewActive(view, filters)) && (
          <button type="button" className="dash-view dash-view--add" onClick={openSaveDialog} disabled={savedViews.length >= MAX_SAVED_VIEWS}
            title={savedViews.length >= MAX_SAVED_VIEWS ? `You can keep up to ${MAX_SAVED_VIEWS} views. Delete one to save another.` : "Save these filters as a view"}>
            <BookmarkPlus size={14} aria-hidden="true" />Save view
          </button>
        )}
      </div>

      <Modal open={Boolean(saveDialog)} onClose={() => setSaveDialog(null)} titleId="save-view-title" descriptionId="save-view-description" className="max-w-md">
        <form onSubmit={saveView} noValidate>
          <h2 id="save-view-title" className="text-lg font-semibold text-zinc-950">Save view</h2>
          <p id="save-view-description" className="mt-1 text-sm leading-6 text-text-body">Keeps these filters one click away, in this browser only.</p>
          <label htmlFor="save-view-name" className="mt-5 block text-sm font-medium text-zinc-800">Name</label>
          <input id="save-view-name" data-modal-initial-focus maxLength={MAX_VIEW_NAME} value={saveDialog?.name || ""} autoComplete="off"
            onChange={(event) => setSaveDialog((current) => ({ ...current, name: event.target.value, error: "" }))}
            aria-invalid={Boolean(saveDialog?.error) || undefined} aria-describedby={saveDialog?.error ? "save-view-error" : undefined}
            className="mt-2 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5" />
          {saveDialog?.error && <p id="save-view-error" className="mt-2 text-sm text-red-700">{saveDialog.error}</p>}
          <div className="modal-actions mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => setSaveDialog(null)}>Cancel</button>
            <button type="submit" className="dashboard-action dashboard-action--primary">Save view</button>
          </div>
        </form>
      </Modal>

      {/* =====================================================
          FILTERS
      ====================================================== */}

      <section className="dash-filters mb-5" aria-label="Filters">
        {/* Phones: search on its own line, then the four menus two by two. */}
        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
          <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search orders" placeholder="Search orders, clients or services" /></div>
          <PhoneFilters count={["status", "payment", "range"].filter((key) => filters[key] !== DEFAULT_FILTERS[key]).length}>
          <div className="min-w-0 lg:w-[180px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter orders by status" value={filters.status} onChange={(value) => setFilter("status", value)}
              options={[{ value: "all", label: "All statuses" }, ...STATUS_FILTER_OPTIONS]} />
          </div>
          <div className="min-w-0 lg:w-[180px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter orders by payment status" value={filters.payment} onChange={(value) => setFilter("payment", value)}
              options={[{ value: "all", label: "All payments" }, ...PAYMENT_OPTIONS]} />
          </div>
          <div className="min-w-0 lg:w-[170px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter orders by date placed" value={filters.range} onChange={(value) => setFilter("range", value)}
              options={RANGE_OPTIONS} />
          </div>
          {/* Phones and tablets have no column headers to sort by, so they get a sort menu. */}
          <div className="min-w-0 lg:hidden">
            <CustomSelect compact aria-label="Sort orders" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
          </div>
          </PhoneFilters>
        </div>
        {filters.range === "custom" && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-xl">
            <div className="min-w-0">
              <label htmlFor="orders-from" className="mb-1.5 block text-xs font-medium text-text-body">Placed from</label>
              <DateField id="orders-from" value={filters.from} max={filters.to || undefined} onChange={(event) => setFilter("from", event.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-white px-3.5 text-sm text-text-primary" />
            </div>
            <div className="min-w-0">
              <label htmlFor="orders-to" className="mb-1.5 block text-xs font-medium text-text-body">Placed to</label>
              <DateField id="orders-to" value={filters.to} min={filters.from || undefined} onChange={(event) => setFilter("to", event.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-white px-3.5 text-sm text-text-primary" />
            </div>
          </div>
        )}
        <ActiveFilters filters={[
          { label: "Search", value: filters.q.trim() },
          { label: "Order status", value: filters.status === "all" ? "" : statusLabel },
          { label: "Payment", value: filters.payment === "all" ? "" : paymentLabel },
          { label: "Placed", value: rangeLabel },
          { label: "Delivery link", value: filters.delivery === "missing" ? "missing" : "" },
          { label: "Assigned", value: filters.assignee === "me" ? "to me" : filters.assignee === "none" ? "nobody" : "" },
          { label: "Due", value: filters.due === "overdue" ? "overdue" : "" },
        ]} onClear={clearFilters} />
      </section>

      {/* =====================================================
          LIST
      ====================================================== */}

      {loading ? (
        <ListLoading label="Loading orders" />
      ) : error && filteredOrders.length === 0 ? null : filteredOrders.length === 0 ? (
        <EmptyOrders hasFilters={hasFilters} onClear={clearFilters} />
      ) : (
        <div id="orders-list" className="scroll-mt-20">
          {/* Desktop */}
          <div className="hidden overflow-hidden rounded-xl border border-border bg-white lg:block">
            <div className={`grid ${ROW_GRID} items-center border-b border-border bg-surface-soft px-5 py-2.5 text-xs font-medium text-text-secondary`}>
              <span className="flex items-center">
                <input ref={selectAllRef} type="checkbox" className="dash-check" checked={pageIds.length > 0 && pageSelected === pageIds.length}
                  onChange={togglePage} aria-label="Select every order on this page" />
              </span>
              <SortHeader label="Order" column="date" sort={filters.sort} onSort={sortBy} />
              <SortHeader label="Client" column="client" sort={filters.sort} onSort={sortBy} />
              <span>Service</span>
              <SortHeader label="Amount" column="amount" sort={filters.sort} onSort={sortBy} align="end" />
              <span>Payment</span>
              <span>Status</span>
              <span className="text-right">{user?.role === "admin" ? <span className="max-xl:sr-only">Actions</span> : null}</span>
            </div>

            <div>
              {paged.pageItems.map((order) => (
                <AdminOrderRow
                  key={order._id}
                  order={order}
                  orderPath={orderPath}
                  user={user}
                  selected={selected.has(order._id)}
                  onToggle={() => toggleOne(order._id)}
                  onPreview={() => setPreviewId(order._id)}
                  onHide={(on) => setHiddenId(order._id, on)}
                  onArchiveChanged={() => loadOrders(true)}
                  onUpdated={(update) => setOrders((current) => current.map((item) => item._id === order._id ? { ...item, ...update } : item))}
                />
              ))}
            </div>
          </div>

          {/* Phones and tablets */}
          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {paged.pageItems.map((order) => (
              <AdminOrderMobileCard
                key={order._id}
                order={order}
                orderPath={orderPath}
                user={user}
                onHide={(on) => setHiddenId(order._id, on)}
                onArchiveChanged={() => loadOrders(true)}
                onUpdated={(update) => setOrders((current) => current.map((item) => item._id === order._id ? { ...item, ...update } : item))}
              />
            ))}
          </div>
          <Pagination paged={paged} label="orders" onPage={() => showPage("orders-list")} />
        </div>
      )}

      {/* =====================================================
          BULK BAR: rises when orders are selected (desktop list)
      ====================================================== */}

      <div className="dash-savebar" data-visible={selectedOrders.length > 0 || undefined} aria-hidden={!selectedOrders.length}>
        <p className="text-sm font-medium text-text-primary" role="status">
          {selectedOrders.length ? `${selectedOrders.length} selected` : ""}
          {selectedOrders.length > pageSelected && pageSelected > 0 ? <span className="ml-1 font-normal text-text-muted">(across pages)</span> : null}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[200px]">
            <CustomSelect compact aria-label="Change status of the selected orders" value={bulkStatus} onChange={setBulkStatus}
              placeholder="Change status to…" disabled={!selectedOrders.length} options={STATUS_OPTIONS} />
          </div>
          {!staffMode && <div className="w-[200px]">
            <CustomSelect compact aria-label="Assign the selected orders" value={bulkAssignee} onChange={setBulkAssignee}
              placeholder={team.loading ? "Loading team…" : "Assign to…"} disabled={!selectedOrders.length || team.loading || Boolean(team.error)} options={teamOptions} />
          </div>}
          <button type="button" className="dashboard-action dashboard-action--secondary" tabIndex={selectedOrders.length ? undefined : -1}
            onClick={() => exportOrders(selectedOrders, "selected-orders")}>
            <Download size={15} aria-hidden="true" />Export
          </button>
          <button type="button" className="dashboard-action dashboard-action--secondary" tabIndex={selectedOrders.length ? undefined : -1} onClick={clearSelection}>
            Clear
          </button>
        </div>
      </div>

      <OrderPreview order={previewOrder} orderPath={orderPath} position={previewIndex + 1} total={filteredOrders.length}
        onStep={stepPreview} onClose={closePreview} onStatus={changeStatus}
        team={staffMode || team.error ? null : teamOptions} onAssign={staffMode ? null : assignOne} />

      <ConfirmDialog open={Boolean(bulkAssignee)}
        title={bulkAssignee === "none" ? `Unassign ${assignTargets.length} ${assignTargets.length === 1 ? "order" : "orders"}?` : `Assign ${assignTargets.length} ${assignTargets.length === 1 ? "order" : "orders"} to ${bulkAssigneeLabel}?`}
        description={bulkBusy ? bulkProgress : [
          assignTargets.length < selectedOrders.length ? `${selectedOrders.length - assignTargets.length} already ${bulkAssignee === "none" ? "unassigned" : `with ${bulkAssigneeLabel}`}, so they are skipped.` : "",
          bulkAssignee === "none" ? "" : "They see these orders under Assigned to you.",
        ].filter(Boolean).join(" ")}
        confirmLabel={bulkAssignee === "none" ? "Unassign" : "Assign"}
        loading={bulkBusy}
        onCancel={() => { if (!bulkBusy) setBulkAssignee(""); }}
        onConfirm={assignTargets.length ? runBulkAssign : () => setBulkAssignee("")} />

      <ConfirmDialog open={Boolean(bulkStatus)} title={`Move ${bulkTargets.length} ${bulkTargets.length === 1 ? "order" : "orders"} to ${bulkLabel}?`}
        description={bulkBusy ? bulkProgress : [
          bulkTargets.length < selectedOrders.length ? `${selectedOrders.length - bulkTargets.length} already ${bulkLabel}, so they are skipped.` : "",
          completedTargets ? `${completedTargets} ${completedTargets === 1 ? "is" : "are"} completed; payments, deliveries and order details are kept.` : "",
          "Each client sees the new status on their order.",
        ].filter(Boolean).join(" ")}
        confirmLabel={`Move to ${bulkLabel}`}
        loading={bulkBusy}
        onCancel={() => { if (!bulkBusy) setBulkStatus(""); }}
        onConfirm={bulkTargets.length ? runBulkStatus : () => setBulkStatus("")} />
    </div>
    </>
  );
};

/** A column heading that sorts the list; it says which way it is sorted. */
const SortHeader = ({ label, column, sort, onSort, align }) => {
  const state = { date: { newest: "descending", oldest: "ascending" }, amount: { amount_desc: "descending", amount_asc: "ascending" }, client: { client: "ascending" } }[column][sort];
  const Icon = state === "descending" ? ArrowDown : state === "ascending" ? ArrowUp : ArrowUpDown;
  // The list is a grid of links, not a table, so the sort state is spoken with the button instead of aria-sort.
  const spoken = state ? `, sorted ${column === "client" ? "A to Z" : state === "descending" ? (column === "date" ? "newest first" : "high to low") : (column === "date" ? "oldest first" : "low to high")}` : ", sort";
  return <span className={align === "end" ? "flex justify-end pr-6" : undefined}>
    <button type="button" onClick={() => onSort(column)} className="dash-sort" data-active={state ? "" : undefined}>
      {label}<span className="sr-only">{spoken}</span><Icon size={13} aria-hidden="true" />
    </button>
  </span>;
};

/* =========================================================
   DESKTOP ORDER ROW
========================================================= */

// A plain click previews; Ctrl/⌘, Shift or middle click keep the link's normal behaviour.
const previewClick = (onPreview) => (event) => {
  if (!onPreview || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onPreview();
};

const AdminOrderRow = ({ order, orderPath, user, selected, onToggle, onPreview, onHide, onUpdated, onArchiveChanged }) => {
  const serviceName = serviceNameOf(order);
  const clientName = clientNameOf(order);
  const amount = amountOf(order);

  return (
    <div data-selected={selected || undefined} data-order-row="" data-saved-key={`order:${order._id}`}
      className={`relative isolate
        group
        grid
        ${ROW_GRID}
        items-center
        border-b
        border-zinc-100
        min-h-[4.25rem]
        px-5
        py-2.5
        last:border-b-0
        transition
        duration-(--hub-move)
        hover:bg-surface-soft
        data-[selected]:bg-surface-soft
      `}
    >
      <Link to={`${orderPath}/${order._id}`} data-order-link={order._id} onClick={previewClick(onPreview)}
        aria-label={`Preview order ${order.orderNumber || order._id}`} aria-haspopup="dialog"
        className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-slate-500" />
      {/* Select: above the row link, so ticking it never opens the order */}

      {/* The label widens the click area to 34px so a near miss ticks the box instead of opening the order. */}
      <label className="relative z-[2] -m-2 flex cursor-pointer items-center p-2">
        <input type="checkbox" className="dash-check" checked={selected} onChange={onToggle}
          aria-label={`Select order ${order.orderNumber || order._id}`} />
      </label>

      {/* Order */}

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-text-primary">
          {order?.orderNumber || "—"}
        </p>

        <p className="mt-0.5 text-xs text-text-secondary">
          {formatDate(order?.createdAt)}
        </p>
      </div>

      {/* Client */}

      <div className="min-w-0">
        <p className="truncate text-sm text-text-primary" title={order?.client?.email || undefined}>{clientName}</p>
      </div>

      {/* Service */}

      <div className="min-w-0 pr-4">
        <p className="truncate text-sm text-text-primary" title={serviceName}>{serviceName}</p>
        <OrderArtifactBadges order={order} />
      </div>

      {/* Amount */}

      <div className="min-w-0 pr-6 text-right">
        <p className="text-sm font-semibold tabular-nums text-text-primary">
          ₹{Number(amount).toLocaleString("en-IN")}
        </p>
      </div>

      {/* Payment: its state, with the method (and cheque kind) beside it. */}
      <div className="min-w-0">
        <PaymentBadge order={order} />
        <OrderPaymentPinActions order={order} user={user} onUpdated={onUpdated} />
      </div>

      {/* Status: the order's stage, then its due day and who has it. */}
      <div className="min-w-0">
        <StatusBadge status={order?.orderStatus} />
        <TeamLine order={order} />
      </div>

      {/* Row actions (admins) */}

      <div className="table-actions flex-nowrap">
        <OrderArchiveAction iconOnly order={order} user={user} onHide={onHide} onUpdated={onArchiveChanged} />
      </div>
    </div>
  );
};

const OrderArtifactBadges = ({ order }) => {
  const artifacts = [
    order?.deliveryLink && "delivery",
    order?.invoice?.url && "invoice",
  ].filter(Boolean);

  if (!artifacts.length) {
    return null;
  }

  return (
    <p className="mt-1 truncate text-xs font-medium text-emerald-700">
      {artifacts.join(" + ")} available
    </p>
  );
};

/* =========================================================
   MOBILE ORDER CARD
========================================================= */

const AdminOrderMobileCard = ({ order, orderPath, user, onHide, onUpdated, onArchiveChanged }) => {
  const serviceName = serviceNameOf(order);
  const clientName = clientNameOf(order);
  const amount = amountOf(order);

  // Phone card: what an admin scans for (number, status, client, service, money) in three short lines.
  // The whole card opens the order; the menu sits above the link layer.
  return (
    <div data-record-row data-saved-key={`order:${order._id}`} className="group relative isolate min-w-0 rounded-xl border border-border bg-white p-4 transition-colors duration-200 hover:border-border-strong hover:bg-surface-soft">
      <RecordLink to={`${orderPath}/${order._id}`} title={order.orderNumber} aria-label={`View order ${order.orderNumber || order._id}`} className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500" />
      <div className="flex items-start justify-between gap-3">
        <p data-record-title className="min-w-0 truncate text-sm font-medium text-text-primary">
          {order?.orderNumber || "—"}
          <span className="ml-2 text-xs font-normal text-text-muted">{formatDate(order?.createdAt)}</span>
        </p>
        <StatusBadge status={order?.orderStatus} />
      </div>
      <p className="mt-1.5 truncate text-sm text-text-secondary">
        {clientName}<span className="text-text-subtle"> · </span><span className="text-text-body">{serviceName}</span>
      </p>
      <OrderArtifactBadges order={order} />
      <TeamLine order={order} />
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-sm font-semibold tabular-nums text-text-primary">₹{Number(amount).toLocaleString("en-IN")}</span>
          <PaymentBadge order={order} />
        </div>
        <div className="table-actions">
          <OrderArchiveAction iconOnly order={order} user={user} onHide={onHide} onUpdated={onArchiveChanged} />
        </div>
      </div>
      <OrderPaymentPinActions order={order} user={user} onUpdated={onUpdated} />
    </div>
  );
};

/* =========================================================
   PAYMENT BADGE
========================================================= */

const paymentMethodLabel = paymentMethodName;

const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
/** "Due 31 Dec · Riya" under the status: red once the day has passed and the order is still open. */
const TeamLine = ({ order }) => {
  const day = dueDayOf(order);
  const name = assigneeNameOf(order);
  // An open order nobody has is worth seeing in the list, not only in the "Not assigned" filter.
  const open = OPEN_STATUSES.includes(order?.orderStatus || "pending");
  if (!day && !name && !open) return null;
  const overdue = isOverdue(order);
  return <p className="mt-1 truncate text-xs text-text-muted" title={[day && `Due ${day}`, name ? `Assigned to ${name}` : open && "Not assigned"].filter(Boolean).join(" · ")}>
    {day && <span className={overdue ? "font-medium text-red-700" : undefined}>{overdue ? "Overdue · " : "Due "}{dueFormat.format(new Date(`${day}T12:00:00Z`))}</span>}
    {day && (name || open) && <span aria-hidden="true"> · </span>}
    {name || (open && <span className="font-medium text-text-secondary">Not assigned</span>)}
  </p>;
};

// The payment state with the method beside it, the same on the table and the phone cards.
const PaymentBadge = ({ order }) => (
  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
    <PaymentStatusBadge status={order?.paymentStatus} />
    <span className="text-xs text-text-secondary">
      {paymentMethodLabel(order?.paymentMethod)}
      {order?.paymentMethod === "cheque" && (order.chequeType === "with_gst" ? " · With GST" : " · Direct collection")}
    </span>
  </div>
);
/* =========================================================
   EMPTY STATE
========================================================= */

const EmptyOrders = ({ hasFilters, onClear }) => (
  <EmptyState
    icon={ClipboardList}
    title={hasFilters ? "No matching orders" : "No orders yet"}
    description={hasFilters ? "Try changing your search or filters." : "Orders placed by clients will appear here."}
    action={hasFilters ? <button type="button" onClick={onClear} className="dashboard-action dashboard-action--secondary"><X size={15} aria-hidden="true" />Clear filters</button> : null}
  />
);

/* =========================================================
   HELPERS
========================================================= */

const formatDate = (date) => {
  if (!date) {
    return "—";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default AdminOrders;
