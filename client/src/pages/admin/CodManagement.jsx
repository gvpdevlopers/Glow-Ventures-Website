import useAsyncResource from "../../hooks/useAsyncResource";
import PaymentStatusBadge from "../../components/PaymentStatusBadge";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import codService from "../../services/codService";
import CustomSelect from "../../components/CustomSelect";
import usePinAssignment from "../../hooks/usePinAssignment";
import PinEmployeeSelect from "../../components/PinEmployeeSelect";
import OrderPaymentPinActions from "../../components/OrderPaymentPinActions";
import { getCurrentGeneratedPin } from "../../utils/paymentPin";
import { useAuth } from "../../context/authSessionContext";
import { EmptyState, PageHeader, RefreshButton, SkeletonRows, Stats } from "../../components/dash";
import Pagination from "../../components/dash/Pagination";
import { showPage } from "../../components/dash/listMotion";
import usePaged from "../../components/dash/usePaged";
import { Link, useSearchParams } from "react-router-dom";

const CodManagement = () => {
  const { user } = useAuth();
  const pinAssignment = usePinAssignment();

  const [search, setSearch] = useState("");
  const [params] = useSearchParams();
  const [filter, setFilter] = useState(() => (["pending", "active", "collected"].includes(params.get("filter")) ? params.get("filter") : "all"));

  const readOrders = useCallback(async () => {
    const response = await codService.getAdminCodOrders();
    return response.orders || [];
  }, []);
  const { data: orders, loading, refreshing, error, reload: loadOrders } = useAsyncResource(readOrders,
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
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const clientName = order.client?.name?.toLowerCase() || "";

      const clientEmail = order.client?.email?.toLowerCase() || "";

      const username = order.client?.username?.toLowerCase() || "";

      const orderNumber = order.orderNumber?.toLowerCase() || "";

      const matchesSearch =
        !query ||
        orderNumber.includes(query) ||
        clientName.includes(query) ||
        clientEmail.includes(query) ||
        username.includes(query);

      const paymentDone = ["paid", "collected"].includes(order.paymentStatus);
      const matchesFilter =
        filter === "all" ||
        (filter === "pending" && !paymentDone) ||
        (filter === "active" && order.codPinStatus === "active") ||
        (filter === "collected" && paymentDone);

      return matchesSearch && matchesFilter;
    });
  }, [orders, search, filter]);

  const stats = useMemo(() => {
    return {
      total: orders.length,

      pending: orders.filter(
        (order) => !["paid", "collected"].includes(order.paymentStatus),
      )
        .length,

      active: orders.filter((order) => order.codPinStatus === "active").length,

      collected: orders.filter((order) =>
        ["paid", "collected"].includes(order.paymentStatus),
      )
        .length,
    };
  }, [orders]);

  const hasFilters = Boolean(search.trim()) || filter !== "all";
  const paged = usePaged(filteredOrders, { size: 20, resetKey: `${search}|${filter}` });

  return (
    <div className="max-w-(--page-data)">
      <PageHeader title="COD and cheque payments" description="Generate PINs and check who collected what."
        actions={<RefreshButton onClick={() => loadOrders(true)} busy={refreshing} />} />

      {error && (
        <div role="alert" className="mb-6 flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-700">{error}</p>
          <button type="button" onClick={() => loadOrders(true)} className="self-start text-sm font-medium text-red-700 underline underline-offset-4 hover:text-red-800 sm:self-auto">Try again</button>
        </div>
      )}

      <Stats loading={loading} items={[
          { label: "COD and cheque orders", value: stats.total },
          { label: "Payment due", value: stats.pending, tone: stats.pending ? "warning" : undefined, hint: stats.pending ? "Waiting for collection" : undefined },
          { label: "PIN active", value: stats.active },
          { label: "Collected", value: stats.collected },
        ]} />

      <section className="dash-filters mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_220px_minmax(0,320px)] lg:items-start" aria-label="Filters and collection">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only"><label htmlFor="cod-search">Search</label></span>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-5 -translate-y-1/2 text-text-muted" />
          <input id="cod-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order, name, email or username"
            className="h-10 w-full rounded-xl border border-border bg-white pl-10 pr-4 text-sm text-text-primary" />
        </div>
        <CustomSelect compact aria-label="Filter payment collections" value={filter} onChange={setFilter}
          options={[
            { value: "all", label: "All orders" },
            { value: "pending", label: "Payment due" },
            { value: "active", label: "PIN active" },
            { value: "collected", label: "Payment done" },
          ]} />
        <PinEmployeeSelect assignment={pinAssignment} compact />
      </section>

      {loading ? <SkeletonRows rows={6} label="Loading COD and cheque orders" />
        : filteredOrders.length === 0 ? (
          <EmptyState icon={KeyRound} title={hasFilters ? "No orders match" : "No COD or cheque orders yet"}
            description={hasFilters ? "Try another search or filter." : "Orders paid by cash or cheque show up here."}
            action={hasFilters ? <button type="button" className="dashboard-action dashboard-action--secondary rounded-xl border border-border px-4 py-2 text-sm font-medium" onClick={() => { setSearch(""); setFilter("all"); }}>Clear filters</button> : null} />
        ) : (
          <div id="cod-list" className="scroll-mt-20">
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
              {paged.pageItems.map((order) => (
                <CodOrderCard key={order._id || order.id} order={order} pinAssignment={pinAssignment} onGenerated={loadOrders} user={user} />
              ))}
            </ul>
            <Pagination paged={paged} label="orders" onPage={() => showPage("cod-list")} />
          </div>
        )}
    </div>
  );
};

/* =========================================================
   COD / CHEQUE ORDER CARD
========================================================= */

const CodOrderCard = ({ order, pinAssignment, onGenerated, user }) => {
  const [generatedPin, setGeneratedPin] = useState(() => ({ value: order.codPin || "", generatedAt: order.codPinGeneratedAt }));
  const pin = getCurrentGeneratedPin(generatedPin, order);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState("");

  const [error, setError] = useState("");

  const [copied, setCopied] = useState(false);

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
  const events = [
    order.codPinStatus && order.codPinStatus !== "not_generated" && ["PIN generated", order.codPinGeneratedAt || order.updatedAt],
    order.codPinVerifiedAt && ["Verified", order.codPinVerifiedAt],
    order.codCollectedAt && ["Collected", order.codCollectedAt],
  ].filter(Boolean);
  const clientName = order.client?.name || order.client?.username || "Unknown client";

  return (
    <li className="cod-row grid gap-4 px-5 py-4 transition-colors hover:bg-surface-soft/60 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_260px] lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link to={`/admin/orders/${orderId}`} className="font-medium text-text-primary underline-offset-4 hover:underline">{order.orderNumber}</Link>
          <span className="text-sm tabular-nums font-medium text-text-primary">{formatCurrency(order.amount)}</span>
        </div>
        <p className="mt-1 truncate text-sm text-text-body" title={order.client?.email ? `${clientName} · ${order.client.email}` : clientName}>
          {clientName}
        </p>
        <p className="mt-0.5 text-xs text-text-muted">
          {isChequeOrder ? `Cheque · ${order.chequeType === "with_gst" ? "With GST" : "Direct collection"}` : "Cash on delivery"} · {formatDateTime(order.createdAt)}
        </p>
      </div>

      <div className="min-w-0">
        <div className="dash-badges">
          <PaymentBadge status={order.paymentStatus} />
          <PinStatusBadge status={order.codPinStatus} />
        </div>
        {events.length > 0 && (
          <p className="mt-1.5 text-xs text-text-muted">
            {events.map(([label, at]) => `${label} ${formatDateTime(at)}`).join(" · ")}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
        <OrderPaymentPinActions order={order} user={user} onUpdated={() => onGenerated(true)} className="!mt-0" />
        {pin && isPinActive && !isPaymentDone && (
          <PinDisplay pin={pin} copied={copied} onCopy={copyPin} paymentMethod={order.paymentMethod} />
        )}
        {["active", "locked"].includes(order.codPinStatus) && !isPaymentDone && (
          <button type="button" className="dashboard-action dashboard-action--destructive inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm"
            disabled={loading} onClick={disablePin}>
            <XCircle size={16} aria-hidden="true" />
            Disable PIN
          </button>
        )}
        {canGenerate && (
          <button type="button" onClick={generatePin}
            disabled={loading || pinAssignment.loading || Boolean(pinAssignment.error) || !pinAssignment.employeeId || order.orderStatus === "cancelled"}
            title={!pinAssignment.employeeId ? "Choose the collecting employee above first" : order.orderStatus === "cancelled" ? "This order is cancelled" : undefined}
            className="dashboard-action dashboard-action--primary inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">
            <KeyRound size={16} aria-hidden="true" />
            {loading ? "Generating…" : "Generate PIN"}
          </button>
        )}
      </div>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={`text-sm lg:col-span-3 ${error ? "text-red-700" : "text-emerald-700"}`}>{error || message}</p>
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

const PinStatusBadge = ({ status }) => {
  const config = {
    not_generated: {
      label: "PIN Not Generated",
      className: "border-border bg-surface-soft text-text-subtle",
      icon: XCircle,
    },

    active: {
      label: "PIN Active",
      className: "border-amber-200 bg-amber-50 text-amber-700",
      icon: KeyRound,
    },

    verified: {
      label: "PIN Verified",
      className: "border-blue-200 bg-blue-50 text-blue-700",
      icon: ShieldCheck,
    },

    used: {
      label: "PIN Used",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      icon: CheckCircle2,
    },

    disabled: { label: "PIN Disabled", className: "border-border bg-surface-soft text-text-body", icon: XCircle },
    locked: { label: "PIN Locked", className: "border-danger-border bg-danger-bg text-danger", icon: XCircle },
    expired: {
      label: "PIN Expired",
      className: "border-danger-border bg-danger-bg text-danger",
      icon: XCircle,
    },
  };

  const current = config[status] || config.not_generated;

  const Icon = current.icon;

  return (
    <span
      className={`
        inline-flex
        items-center
        gap-1.5
        rounded-full
        border
        px-2.5
        py-1
        text-xs
        font-medium
        ${current.className}
      `}
    >
      <Icon size={11} />

      {current.label}
    </span>
  );
};



const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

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
