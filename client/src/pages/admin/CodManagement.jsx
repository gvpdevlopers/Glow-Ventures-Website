import useAsyncResource from "../../hooks/useAsyncResource";
import PaymentStatusBadge from "../../components/PaymentStatusBadge";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Check, ChevronDown, Copy, KeyRound, XCircle } from "lucide-react";

import codService from "../../services/codService";
import CustomSelect from "../../components/CustomSelect";
import usePinAssignment from "../../hooks/usePinAssignment";
import PinEmployeeSelect from "../../components/PinEmployeeSelect";
import OrderPaymentPinActions from "../../components/OrderPaymentPinActions";
import { getCurrentGeneratedPin } from "../../utils/paymentPin";
import { useAuth } from "../../context/authSessionContext";
import { CompactBand, EmptyState, RefreshButton } from "../../components/dash";
import ActiveFilters from "../../components/ActiveFilters";
import { ListLoading, ListSearch, QuickViews, PhoneFilters } from "../../components/dash/list";
import { sortItems, useListParams } from "../../components/dash/listState";
import Pagination from "../../components/dash/Pagination";
import { showPage } from "../../components/dash/listMotion";
import usePaged from "../../components/dash/usePaged";
import { Link } from "react-router-dom";

// "filter" keeps its old name: the overview and the hub link here with ?filter=pending.
const DEFAULTS = { q: "", filter: "all", sort: "-placed" };
const ALLOWED = { filter: ["all", "pending", "active", "collected"], sort: ["-placed", "placed", "-amount"] };
const SORT_OPTIONS = [{ value: "-placed", label: "Newest first" }, { value: "placed", label: "Oldest first" }, { value: "-amount", label: "Amount, high to low" }];
const SORT_BY = { placed: (order) => new Date(order.createdAt || 0).getTime(), amount: (order) => Number(order.amount) || 0 };
const isDone = (order) => ["paid", "collected"].includes(order.paymentStatus);
const FILTER_TEST = { all: () => true, pending: (order) => !isDone(order), active: (order) => order.codPinStatus === "active", collected: isDone };
const FILTER_LABEL = { pending: "Payment due", active: "PIN active", collected: "Payment done" };

const CodManagement = () => {
  const { user } = useAuth();
  const pinAssignment = usePinAssignment();

  const { filters, setFilter, setFilters, clear, filterCount, active: hasFilters } = useListParams(DEFAULTS, ALLOWED);

  const readOrders = useCallback(async () => {
    const response = await codService.getAdminCodOrders();
    return response.orders || [];
  }, []);
  const { data: orders, loading, refreshing, error, failed, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load COD and cheque orders." });
  const hasActivePins = orders.some((order) => order.codPinStatus === "active");
  useEffect(() => {
    if (!hasActivePins) return;
    const refresh = () => { if (document.visibilityState === "visible") loadOrders(true); };
    const interval = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, [hasActivePins, loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    const matches = (order) => !query || [order.orderNumber, order.client?.name, order.client?.email, order.client?.username].some((value) => value?.toLowerCase().includes(query));
    return sortItems(orders.filter((order) => matches(order) && FILTER_TEST[filters.filter](order)), filters.sort, SORT_BY);
  }, [orders, filters]);
  const paged = usePaged(filteredOrders, { size: 20, resetKey: JSON.stringify({ ...filters, sort: undefined }) });
  const views = [{ key: "all", label: "All orders" }, ...Object.entries(FILTER_LABEL).map(([key, label]) => ({ key, label }))]
    .map((view) => ({ ...view, count: orders.filter(FILTER_TEST[view.key]).length, active: !filters.q.trim() && filters.filter === view.key,
      onSelect: () => setFilters((current) => ({ ...current, q: "", filter: view.key })) }));
  const due = orders.filter(FILTER_TEST.pending).length;
  const outstanding = orders.filter(FILTER_TEST.pending).reduce((sum, order) => sum + (Number(order.amount) || 0), 0);
  const pinActive = orders.filter(FILTER_TEST.active).length;
  const done = orders.filter(FILTER_TEST.collected).length;
  const count = (value, one, many) => `${value.toLocaleString("en-IN")} ${value === 1 ? one : many}`;

  return (
    <>
    <CompactBand start eyebrow="Glow Hub Content" title="COD and cheque payments" loading={loading} placeholders={4}
      line={loading ? "Loading payments…" : failed ? "Couldn't load the payments." : due ? `${count(due, "payment", "payments")} to collect · Generate a PIN when the team collects` : "Every cash and cheque payment is collected"}
      actions={<RefreshButton onClick={() => loadOrders(true)} busy={refreshing} failed={failed} />}
      figures={[
        // A failed first load shows "—", never ₹0 or 0.
        { key: "out", value: failed ? "—" : formatCurrency(outstanding), label: "Outstanding" },
        { key: "due", value: failed ? "—" : due.toLocaleString("en-IN"), label: due === 1 ? "Payment due" : "Payments due", to: "/admin/cod?filter=pending" },
        { key: "pin", value: failed ? "—" : pinActive.toLocaleString("en-IN"), label: "PIN active", to: "/admin/cod?filter=active" },
        { key: "done", value: failed ? "—" : done.toLocaleString("en-IN"), label: done === 1 ? "Payment done" : "Payments done", to: "/admin/cod?filter=collected" },
      ]} />
    <div className="w-full max-w-(--page-data)">

      {error && (
        <div role="alert" className="mb-6 flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => loadOrders(true)} className="self-start text-sm font-medium text-red-700 underline underline-offset-4 hover:text-red-800 sm:self-auto">Try again</button>
        </div>
      )}

      <p className="mb-2 text-sm font-medium text-text-secondary" aria-hidden="true">Quick views</p>
      <QuickViews views={views} loading={loading || failed} />
      <section className="dash-filters mb-4" aria-label="Filters">
        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-row lg:items-center">
          <div className="col-span-2 flex min-w-0 flex-1"><ListSearch value={filters.q} onChange={(value) => setFilter("q", value)} label="Search payments" placeholder="Search order, name, email or username" /></div>
          <PhoneFilters count={filterCount}>
          <div className="min-w-0 lg:w-[180px] lg:shrink-0">
            <CustomSelect compact aria-label="Filter payment collections" value={filters.filter} onChange={(value) => setFilter("filter", value)}
              options={[{ value: "all", label: "All orders" }, ...Object.entries(FILTER_LABEL).map(([value, label]) => ({ value, label }))]} />
          </div>
          <div className="min-w-0 lg:w-[180px] lg:shrink-0">
            <CustomSelect compact aria-label="Sort payments" value={filters.sort} onChange={(value) => setFilter("sort", value)} options={SORT_OPTIONS} />
          </div>
          </PhoneFilters>
        </div>
        <ActiveFilters filters={[{ label: "Search", value: filters.q.trim() }, { label: "Showing", value: FILTER_LABEL[filters.filter] || "" }]} onClear={clear} />
      </section>

      <section aria-label="Collecting employee" className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-white px-5 py-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h2 className="text-[0.9375rem] font-semibold text-text-primary">Collecting employee</h2>
          <p className="mt-0.5 text-[0.8125rem] text-text-secondary">They see each PIN you generate and share it after collecting. Only the client can verify it.</p>
        </div>
        <div className="min-w-0 md:w-[320px] md:shrink-0"><PinEmployeeSelect assignment={pinAssignment} compact /></div>
      </section>

      {loading ? <ListLoading label="Loading COD and cheque orders" />
        : failed ? null
        : filteredOrders.length === 0 ? (
          <EmptyState icon={KeyRound} title={hasFilters ? "No orders match" : "No COD or cheque orders yet"}
            description={hasFilters ? "Try another search or filter." : "Orders paid by cash or cheque show up here."}
            action={hasFilters ? <button type="button" className="dashboard-action dashboard-action--secondary rounded-xl border border-border px-4 py-2 text-sm font-medium" onClick={clear}>Clear filters</button> : null} />
        ) : (
          <div id="cod-list" className="scroll-mt-20">
            <div className="overflow-hidden rounded-xl border border-border bg-white">
              <div className={`${COD_GRID} hidden border-b border-border bg-surface-muted px-5 py-3.5 text-sm font-semibold text-text-primary lg:grid`} aria-hidden="true">
                <span>Order</span><span>Client</span><span>Amount</span><span>Payment</span><span>PIN status</span><span>Action</span>
              </div>
              <ul className="divide-y divide-zinc-100" aria-label="COD and cheque orders">
                {paged.pageItems.map((order) => (
                  <CodOrderRow key={order._id || order.id} order={order} pinAssignment={pinAssignment} onGenerated={loadOrders} user={user} />
                ))}
              </ul>
            </div>
            <Pagination paged={paged} label="orders" onPage={() => showPage("cod-list")} />
          </div>
        )}
    </div>
    </>
  );
};

const COD_GRID = "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_100px_130px_130px_minmax(210px,auto)] lg:gap-4";

/* =========================================================
   COD / CHEQUE ORDER ROW: a table row on desktop, a card on phones,
   with the payment audit opening underneath.
========================================================= */

const CodOrderRow = ({ order, pinAssignment, onGenerated, user }) => {
  const [generatedPin, setGeneratedPin] = useState(() => ({ value: order.codPin || "", generatedAt: order.codPinGeneratedAt }));
  const pin = getCurrentGeneratedPin(generatedPin, order);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  const [copied, setCopied] = useState(false);

  const [open, setOpen] = useState(false);

  const isPaymentDone = ["paid", "collected"].includes(order.paymentStatus);

  const isPinActive = order.codPinStatus === "active";

  const isPinVerified = ["verified", "used"].includes(order.codPinStatus);

  const isChequeOrder = order.paymentMethod === "cheque";

  const canGenerate = !isPaymentDone && !isPinActive && !isPinVerified;

  const generatePin = async () => {
    if (loading || !pinAssignment.employeeId) return;
    try {
      setLoading(true);
      setError("");
      setMessage("");

      const response = await codService.generateCodPin(order._id || order.id, pinAssignment.employeeId);

      if (!response?.codPin) {
        throw new Error("PIN was not returned by the server.");
      }

      setGeneratedPin({ value: String(response.codPin), generatedAt: response.order?.codPinGeneratedAt });
      await onGenerated(true);

      setMessage(
        `PIN generated. The assigned employee can see it in their workspace.`,
      );
    } catch (error) {
      console.error("Generate payment PIN error:", error);

      setError(
        error.response?.data?.message ||
          error.message ||
          "Unable to generate PIN.",
      );
    } finally {
      setLoading(false);
    }
  };

  const copyPin = async () => {
    if (!pin) {
      return;
    }

    try {
      await navigator.clipboard.writeText(pin);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch (error) {
      console.error("Copy PIN error:", error);
    }
  };

  const disablePin = async () => {
    if (loading) return;
    setLoading(true); setError(""); setMessage("");
    try {
      const response = await codService.disableCodPin(order._id || order.id);
      setGeneratedPin(null); setMessage(response.message);
      await onGenerated(true);
    } catch (failure) {
      setError(failure.response?.data?.message || "Unable to disable payment PIN.");
    } finally { setLoading(false); }
  };

  const orderId = order._id || order.id;
  const generated = order.codPinStatus && order.codPinStatus !== "not_generated" ? (order.codPinGeneratedAt || order.updatedAt) : null;
  // A step with no recorded time says what is known: done, skipped (paid without a PIN) or still to come.
  const steps = [["Generated", generated, "PIN made for the collecting employee"], ["Verified", order.codPinVerifiedAt, "The client confirmed the PIN"], ["Collected", order.codCollectedAt, "Payment received", isPaymentDone]];
  const clientName = order.client?.name || order.client?.username || "Unknown client";
  const auditId = `cod-audit-${orderId}`;

  return (
    <li className="transition-colors hover:bg-surface-soft/60">
      <div className={`${COD_GRID} grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4 lg:items-center`}>
        <div className="col-span-2 flex min-w-0 items-start gap-2 lg:col-span-1">
          <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls={auditId}
            aria-label={`${open ? "Hide" : "Show"} payment audit for ${order.orderNumber}`}
            className="-ml-1.5 mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-muted hover:text-text-primary">
            <ChevronDown size={16} aria-hidden="true" className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
          </button>
          <div className="min-w-0">
            <Link to={`/admin/orders/${orderId}`} className="text-[0.9375rem] font-semibold text-text-primary underline-offset-4 hover:underline">{order.orderNumber}</Link>
            <p className="mt-0.5 text-[0.8125rem] text-text-secondary">
              {isChequeOrder ? `Cheque · ${order.chequeType === "with_gst" ? "With GST" : "Direct collection"}` : "Cash on delivery"} · {formatDate(order.createdAt)}
            </p>
          </div>
        </div>

        <div className="min-w-0">
          <p className="truncate text-[0.9375rem] text-text-primary">{clientName}</p>
          {order.client?.email && <p className="mt-0.5 truncate text-[0.8125rem] text-text-secondary">{order.client.email}</p>}
        </div>

        <p className="text-right text-[0.9375rem] font-semibold tabular-nums text-text-primary lg:text-left">{formatCurrency(order.amount)}</p>

        <div className="col-span-2 flex flex-wrap gap-2 lg:contents">
          <div><PaymentBadge status={order.paymentStatus} /></div>
          <div><PinStatusBadge status={order.codPinStatus} /></div>
        </div>

        <div className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1">
          <OrderPaymentPinActions order={order} user={user} onUpdated={() => onGenerated(true)} className="!mt-0" />
          {pin && isPinActive && !isPaymentDone && (
            <PinDisplay pin={pin} copied={copied} onCopy={copyPin} paymentMethod={order.paymentMethod} />
          )}
          {["active", "locked"].includes(order.codPinStatus) && !isPaymentDone && (
            <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact"
              disabled={loading} onClick={disablePin}>
              <XCircle size={15} aria-hidden="true" />
              Disable PIN
            </button>
          )}
          {canGenerate && (
            <button type="button" onClick={generatePin}
              disabled={loading || pinAssignment.loading || Boolean(pinAssignment.error) || !pinAssignment.employeeId || order.orderStatus === "cancelled"}
              title={!pinAssignment.employeeId ? "Choose the collecting employee above first" : order.orderStatus === "cancelled" ? "This order is cancelled" : undefined}
              className="dashboard-action dashboard-action--primary dashboard-action--compact">
              <KeyRound size={15} aria-hidden="true" />
              {loading ? "Generating…" : "Generate PIN"}
            </button>
          )}
          {isPaymentDone && <Link to={`/admin/orders/${orderId}`} className="dashboard-action dashboard-action--secondary dashboard-action--compact">View order</Link>}
        </div>

        {(message || error) && (
          <p role={error ? "alert" : "status"} className={`col-span-2 text-sm lg:col-span-6 ${error ? "text-red-700" : "text-emerald-700"}`}>{error || message}</p>
        )}
      </div>

      {open && (
        <div id={auditId} className="border-t border-zinc-100 bg-surface-soft/60 px-5 py-4 lg:pl-14">
          <h3 className="text-sm font-semibold text-text-primary">Payment audit</h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3">
            {steps.map(([label, at, help, reached = Boolean(at)]) => (
              <li key={label} className="flex items-start gap-2.5">
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${reached ? "bg-success" : "border border-border-strong bg-white"}`} aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text-primary">{label}</p>
                  <p className="text-[0.8125rem] text-text-secondary">{at ? formatDateTime(at) : reached ? "Done" : isPaymentDone ? "Not used" : "Not yet"}</p>
                  <p className="text-xs text-text-muted">{help}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </li>
  );
};

/* =========================================================
   PIN DISPLAY
========================================================= */

const PinDisplay = ({ pin, copied, onCopy, paymentMethod }) => (
  <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-soft py-1 pl-3 pr-1">
    <span className="sr-only">{paymentMethod === "cheque" ? "Cheque PIN" : "COD PIN"}</span>
    <span className="text-base font-semibold tabular-nums tracking-[0.2em] text-text-primary">{pin}</span>
    <button type="button" onClick={onCopy} data-copied={copied || undefined}
      className="dash-copy inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-white hover:text-text-primary"
      aria-label={copied ? "PIN copied" : `Copy ${paymentMethod === "cheque" ? "cheque" : "COD"} PIN`}>
      <span className="dash-copy__icons" aria-hidden="true"><Copy size={15} className="dash-copy__copy" /><Check size={15} className="dash-copy__check" /></span>
    </button>
  </span>
);

/* =========================================================
   PAYMENT BADGE
========================================================= */

const PaymentBadge = ({ status }) => <PaymentStatusBadge status={status} />;
/* =========================================================
   PIN STATUS BADGE
========================================================= */

// Tinted like the payment labels: amber while a PIN waits, green once it is verified or used, red when it can't be used.
const PIN_STATES = {
  not_generated: ["Not generated", "bg-surface-muted text-text-secondary"],
  active: ["PIN active", "bg-warning-bg text-warning"],
  verified: ["PIN verified", "bg-success-bg text-success"],
  used: ["PIN used", "bg-success-bg text-success"],
  disabled: ["PIN disabled", "bg-surface-muted text-text-secondary"],
  locked: ["PIN locked", "bg-danger-bg text-danger"],
  expired: ["PIN expired", "bg-danger-bg text-danger"],
};

const PinStatusBadge = ({ status }) => {
  const [label, style] = PIN_STATES[status] || PIN_STATES.not_generated;
  return <span aria-label={`PIN: ${label}`} className={`inline-flex items-center rounded-md px-2.5 py-1 text-[0.8125rem] font-medium leading-tight ${style}`}>{label}</span>;
};

const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

const formatDate = (date) => {
  const parsed = new Date(date || "");
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const formatDateTime = (date) => {
  if (!date) {
    return "—";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default CodManagement;
