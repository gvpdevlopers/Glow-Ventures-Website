import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";
import PaymentPinDialog from "../components/PaymentPinDialog";
import { useAuth } from "../context/authSessionContext";
import { canEnterPaymentPin, canUseOrderPaymentPin } from "../utils/paymentPin";
import { toast } from "sonner";
import PaymentStatusBadge from "../components/PaymentStatusBadge";
import StatusBadge from "../components/OrderStatusBadge";
import ClientOrderStatus from "../components/ClientOrderStatus";
import OrderItemsOverview from "../components/OrderItemsOverview";
import OrderResourceAction from "../components/OrderResourceAction";
import { hasProjectDetails, validResourceUrl } from "../utils/orderResources";
import { useCallback, useId, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, ClipboardList, Loader2, RotateCcw, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import orderService from "../services/orderService";
import { CompactBand, RefreshButton, Segmented } from "../components/dash";
import Pagination from "../components/dash/Pagination";
import { showPage } from "../components/dash/listMotion";
import usePaged from "../components/dash/usePaged";

// Status tabs for the client's own list. "Open" is anything still being worked on.
const DONE = ["completed", "delivered"];
const CLOSED = ["cancelled", "rejected"];
const STATUS_TABS = [
  { value: "all", label: "All", test: () => true },
  { value: "open", label: "Open", test: (order) => !DONE.includes(order.orderStatus) && !CLOSED.includes(order.orderStatus) },
  { value: "done", label: "Completed", test: (order) => DONE.includes(order.orderStatus) },
  { value: "closed", label: "Cancelled", test: (order) => CLOSED.includes(order.orderStatus) },
];

/** Text a client might search by: order number, service names, category and amount. */
const searchTextOf = (order) => [
  order.orderNumber, getServiceName(order), order.service?.category, order.amount, `${Number(order.amount || 0).toLocaleString("en-IN")}`,
  ...(order.items || []).map((item) => item.service?.name || item.serviceSnapshot?.name || item.serviceName),
].filter(Boolean).join(" ").toLowerCase();

const OrderHistory = () => {
  const [pinOrder, setPinOrder] = useState(null);
  const { user } = useAuth();
  const openPin = (order) => { if (canUseOrderPaymentPin(order, user)) setPinOrder(order); };

  const readOrders = useCallback(async () => {
    const response = await orderService.getMyOrders();
    return Array.isArray(response?.orders) ? response.orders : [];
  }, []);
  const reconcilePinOrder = useCallback((orders) => setPinOrder((selected) => {
    if (!selected) return null;
    const current = orders.find((order) => String(order._id || order.id) === String(selected._id || selected.id));
    return current && canEnterPaymentPin(current) ? current : null;
  }), []);
  const { data: orders, setData: setOrders, loading, error, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load your orders.", onSuccess: reconcilePinOrder });
  useCollectionPaymentRefresh(orders, loadOrders);
  useOrderStatusRefresh(loadOrders);
  const [query, setQuery] = useState("");
  // Home's figures link here with ?tab=open or ?tab=completed.
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (STATUS_TABS.some((item) => item.value === params.get("tab")) ? params.get("tab") : "all"));
  const filtered = useMemo(() => {
    const test = STATUS_TABS.find((item) => item.value === tab).test;
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return orders.filter((order) => test(order) && (!words.length || words.every((word) => searchTextOf(order).includes(word))));
  }, [orders, tab, query]);
  const paged = usePaged(filtered, { size: 20, resetKey: `${tab}|${query}` });

  // One line for the band: what is still in the works and what is left to pay (cancelled orders count in neither).
  const live = orders.filter((order) => !CLOSED.includes(order.orderStatus));
  const inWorks = live.filter((order) => !DONE.includes(order.orderStatus)).length;
  const toPay = live.filter((order) => !["paid", "collected"].includes(order.paymentStatus)).length;
  const bandLine = loading && !orders.length ? "Loading your orders…"
    : !orders.length ? "No orders yet."
      : `${inWorks.toLocaleString("en-IN")} in the works, ${toPay ? `${toPay.toLocaleString("en-IN")} to pay` : "nothing to pay"}.`;

  return (
    <>
    <CompactBand title="Orders" line={bandLine} actions={<RefreshButton auto={false} onClick={() => loadOrders(true)} busy={loading} />} />
    <div className="mx-auto max-w-(--page-data)">

      {/* =====================================================
          ERROR
      ====================================================== */}

      {error && (
        <div role="alert"
          className="
            mb-6
            flex
            flex-col
            gap-3
            rounded-xl
            border border-red-200
            bg-red-50
            p-5
            sm:flex-row
            sm:items-center
            sm:justify-between
          "
        >
          <div>
            <p className="text-sm font-medium text-red-700">
              Something went wrong
            </p>

            <p className="mt-1 text-sm text-red-600/70">{error}</p>
          </div>

          <button
            type="button"
            onClick={loadOrders}
            disabled={loading}
            className="dashboard-action dashboard-action--secondary
              self-start
              text-sm
              text-red-600
              underline
              underline-offset-4
              transition
              hover:text-red-800
            "
          >
            Try again
          </button>
        </div>
      )}

      {/* =====================================================
          LOADING
      ====================================================== */}

      {loading ? (
        <div role="status" aria-label="Loading orders"><LoadingOrders /><span className="sr-only">Loading your orders...</span></div>
      ) : error && orders.length === 0 ? null : orders.length === 0 ? (
        <EmptyOrders />
      ) : (
        <div id="order-list" className="scroll-mt-20">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0 flex-1 sm:max-w-md">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search your orders"
                placeholder="Search by order number or service"
                className="min-h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5" />
            </div>
            <div className="overflow-x-auto"><Segmented label="Show orders" value={tab} onChange={setTab}
              options={STATUS_TABS.map((item) => ({ value: item.value, label: <>{item.label}<span className="dash-segmented__count">{orders.filter(item.test).length}</span></> }))} /></div>
          </div>
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
              <p className="text-sm font-medium text-zinc-800">No orders match</p>
              <p className="mt-1 text-sm text-zinc-500">Try another search or show all orders.</p>
              <button type="button" className="dashboard-action dashboard-action--secondary mt-4" onClick={() => { setQuery(""); setTab("all"); }}>
                <X size={15} aria-hidden="true" />Clear search
              </button>
            </div>
          )}
          {/* =================================================
              DESKTOP TABLE
          ================================================== */}

          <div
            hidden={filtered.length === 0}
            className="
              hidden
              overflow-hidden
              rounded-xl
              border border-zinc-200
              bg-white
              lg:block
            "
          >
            {/* Table Header */}

            <div
              className="
                grid
                grid-cols-[minmax(0,1.25fr)_minmax(0,1.5fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)_60px]
                items-center
                gap-4
                border-b
                border-zinc-200
                bg-zinc-50
                px-6
                py-4
                text-xs
                font-medium
                text-zinc-500
              "
            >
              <span>Order</span>
              <span>Service</span>
              <span>Qty.</span>
              <span>Amount</span>
              <span>Payment</span>
              <span>Status</span>
              <span>Date</span>
              <span />
            </div>

            {/* Table Rows */}

            <div>
              {paged.pageItems.map((order) => (
                <OrderTableRow key={order._id || order.id} order={order} onEnterPin={user?.role === "client" ? openPin : undefined} />
              ))}
            </div>
          </div>

          {/* =================================================
              MOBILE CARDS
          ================================================== */}

          <div className="grid gap-3 md:grid-cols-2 lg:hidden">
            {paged.pageItems.map((order) => (
              <OrderMobileCard key={order._id || order.id} order={order} onEnterPin={user?.role === "client" ? openPin : undefined} />
            ))}
          </div>
          <Pagination paged={paged} label="orders" onPage={() => showPage("order-list")} />
        </div>
      )}
      {pinOrder && canUseOrderPaymentPin(pinOrder, user) && (
        <PaymentPinDialog key={`${pinOrder._id || pinOrder.id}:${pinOrder.codPinGeneratedAt}`} order={pinOrder} onClose={() => setPinOrder(null)}
          onVerified={(update) => {
            const orderId = pinOrder._id || pinOrder.id;
            setOrders((current) => current.map((order) =>
              (order._id || order.id) === orderId ? { ...order, ...update } : order,
            ));
            setPinOrder(null);
            toast.success("Payment marked as Paid.");
          }} />
      )}
    </div>
    </>
  );
};

/* ============================================================
   LOADING
============================================================ */

const LoadingOrders = () => {
  return (
    <div
      className="
        relative
        flex
        min-h-[400px]
        items-center
        justify-center
        overflow-hidden
        rounded-xl
        border border-zinc-200
        bg-white
      "
    >

      <div className="relative flex flex-col items-center gap-4 text-center">
        <div
          className="
            flex h-12 w-12
            items-center justify-center
            rounded-xl
            border border-zinc-200
            bg-zinc-50
          "
        >
          <Loader2 size={19} className="animate-spin text-zinc-500" />
        </div>

        <div>
          <p className="text-sm font-medium text-zinc-700">Loading orders</p>

          <p className="mt-1 text-xs text-zinc-400">
            Fetching your latest orders...
          </p>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   DESKTOP ORDER ROW
============================================================ */

const OrderTableRow = ({ order, onEnterPin }) => {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const serviceName = getServiceName(order);

  const paymentDone = isPaymentCompleted(order);

  return (
    <>
    <div
      className="
        group
        grid
        grid-cols-[minmax(0,1.25fr)_minmax(0,1.5fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1fr)_60px]
        items-center
        gap-4
        border-b
        border-zinc-100
        px-6
        py-3.5
        transition
        duration-200
        last:border-b-0
        hover:bg-zinc-50
      "
    >
      {/* Order */}

      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-zinc-900">
          {order.orderNumber || "—"}
        </p>
        {validResourceUrl(order.invoice?.url) && <div className="mt-2"><InvoiceAction order={order} /></div>}
      </div>

      {/* Service */}

      <div className="min-w-0">
        <p className="truncate text-sm text-zinc-600">{serviceName}</p>

        {order.service?.category && (
          <p className="mt-1 truncate text-xs text-zinc-400">
            {order.service.category}
          </p>
        )}
        <OrderArtifactIndicator order={order} />
      </div>

      {/* Quantity */}

      <p className="text-sm text-zinc-600">{formatQuantity(order.quantity)}</p>

      {/* Amount */}

      <p className="text-sm font-medium text-zinc-800">
        {formatCurrency(order.amount)}
      </p>

      {/* Payment */}

      <div>
        {paymentDone ? (
          <PaymentStatusBadge status="paid" />
        ) : (
          <PaymentStatusBadge status={order.paymentStatus} />
        )}
        <EnterPaymentPinAction order={order} onEnterPin={onEnterPin} />

        <p className="mt-1 text-xs text-zinc-500">{paymentMethodLabel(order)}</p>
      </div>

      {/* Order Status */}

      <div>
        <StatusBadge client status={order.orderStatus} />
      </div>

      {/* Date */}

      <p className="text-sm text-zinc-500">{formatDate(order.createdAt)}</p>

      {/* View */}

      <button type="button" aria-expanded={expanded} aria-controls={detailsId}
        aria-label={`${expanded ? "Collapse" : "Expand"} ${order.orderNumber || "order"} details`}
        onClick={() => setExpanded((current) => !current)}
        className="flex h-9 w-9 items-center justify-center justify-self-end rounded-xl border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500">
        {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
      </button>
    </div>
    <div id={detailsId} hidden={!expanded} className="min-w-0 border-b border-zinc-100 bg-zinc-50/60 p-5 sm:p-6">
      {expanded && <ExpandedOrder order={order} />}
    </div>
    </>
  );
};

/* ============================================================
   MOBILE ORDER CARD
============================================================ */

const OrderMobileCard = ({ order, onEnterPin }) => {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const serviceName = getServiceName(order);
  const paymentDone = isPaymentCompleted(order);

  // Phone card: number, status, service and money in three short lines; the rest is under "Details".
  return (
    <div className="min-w-0 rounded-xl border border-zinc-200 bg-white p-4 transition-colors duration-200 hover:border-zinc-300">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-medium text-zinc-900">
          {order.orderNumber || "—"}
          <span className="ml-2 text-xs font-normal text-zinc-500">{formatDate(order.createdAt)}</span>
        </p>
      </div>
      <p className="mt-1.5 truncate text-sm text-zinc-700">
        {serviceName}
        {order.service?.category && <span className="text-zinc-500"> · {order.service.category}</span>}
        {Number(order.quantity) > 1 && <span className="text-zinc-500"> · Qty {formatQuantity(order.quantity)}</span>}
      </p>
      <div className="mt-2"><ClientOrderStatus status={order.orderStatus} payment={order.paymentStatus} paymentDone={paymentDone} /></div>
      <OrderArtifactIndicator order={order} />
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="text-sm font-semibold tabular-nums text-zinc-900">{formatCurrency(order.amount)}</span>
          <span className="text-xs text-zinc-500">{paymentMethodLabel(order)}</span>
        </div>
        <button type="button" aria-expanded={expanded} aria-controls={detailsId}
          aria-label={`${expanded ? "Hide" : "Show"} ${order.orderNumber || "order"} details`}
          onClick={() => setExpanded((current) => !current)}
          className="dashboard-action dashboard-action--secondary dashboard-action--compact inline-flex shrink-0 items-center gap-1.5">
          {expanded ? "Hide" : "Details"}
          {expanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
        </button>
      </div>
      {order.paymentMethod === "cheque" && (
        <p className="mt-1 text-xs text-zinc-500">
          Subtotal {formatCurrency(order.subtotal)} · GST ({Number(order.gstRate || 0)}%) {formatCurrency(order.gstAmount)}
        </p>
      )}
      <EnterPaymentPinAction order={order} onEnterPin={onEnterPin} />
      {validResourceUrl(order.invoice?.url) && <div className="mt-3"><InvoiceAction order={order} /></div>}
      <div id={detailsId} hidden={!expanded} className="min-w-0">
        {expanded && <div className="mt-4 border-t border-zinc-100 pt-4"><ExpandedOrder order={order} /></div>}
      </div>
    </div>
  );
};

const EnterPaymentPinAction = ({ order, onEnterPin }) => onEnterPin && canEnterPaymentPin(order) ? (
  <button type="button" onClick={() => onEnterPin(order)} aria-haspopup="dialog"
    aria-label={`Enter PIN for ${order.orderNumber || "order"}`}
    className="dashboard-action dashboard-action--secondary dashboard-action--compact mt-2 w-full min-w-0 [overflow-wrap:anywhere] sm:w-auto">
    Enter PIN
  </button>
) : null;

const InvoiceAction = ({ order }) => (
  <OrderResourceAction url={order.invoice?.url} download label="Invoice" name={order.invoice?.name}
    ariaLabel={`Download invoice for ${order.orderNumber || "order"}`} />
);

const ExpandedOrder = ({ order }) => (
  <div className="min-w-0 space-y-4">
    <OrderItemsOverview order={order} compact />
    {hasProjectDetails(order.additionalRequirements) && (
      <section className="rounded-xl border border-zinc-200 bg-white p-4">
        <h3 className="text-xs font-semibold text-zinc-700">Additional Requirements</h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-600">{order.additionalRequirements}</p>
      </section>
    )}
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
      <OrderResourceAction url={order.deliveryLink} label="Open order delivery" />
      <Link to={`/dashboard/new-order?repeat=${order._id || order.id}`} className="dashboard-action dashboard-action--secondary w-full sm:ml-auto sm:w-auto">
        <RotateCcw size={15} aria-hidden="true" />Order again
      </Link>
      <Link to={`/dashboard/orders/${order._id || order.id}`} className="dashboard-action dashboard-action--primary w-full sm:w-auto">
        View full details <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </div>
  </div>
);

const OrderArtifactIndicator = ({ order }) => {
  const available = [
    order?.deliveryLink ? "Delivery" : null,
    order?.items?.some((item) => item.delivery?.url) ? "Service delivery" : null,
  ].filter(Boolean);

  if (!available.length) {
    return null;
  }

  return (
    <p className="mt-1 truncate text-xs font-medium text-emerald-700">
      {available.join(" · ")} available
    </p>
  );
};

/* ============================================================
   EMPTY STATE
============================================================ */

const EmptyOrders = () => {
  return (
    <div
      className="
        relative
        flex
        min-h-[430px]
        flex-col
        items-center
        justify-center
        overflow-hidden
        rounded-xl
        border
        border-zinc-200
        bg-white
        px-6
        text-center
      "
    >

      <div className="relative">
        <div
          className="
            mx-auto
            flex
            h-14
            w-14
            items-center
            justify-center
            rounded-xl
            border
            border-zinc-200
            bg-zinc-50
          "
        >
          <ClipboardList
            size={22}
            strokeWidth={1.5}
            className="icon-accent-blue text-zinc-400"
          />
        </div>

        <p
          className="
            mt-6
            text-xs
            font-medium
            text-zinc-400
          "
        >
          Nothing here yet
        </p>

        <h2 className="mt-2 text-xl font-medium text-zinc-900">
          No orders yet
        </h2>

        <p
          className="
            mx-auto
            mt-3
            max-w-sm
            text-sm
            leading-6
            text-zinc-500
          "
        >
          Once you place your first service order, it will appear here.
        </p>

        <Link
          to="/dashboard/new-order"
          className="dashboard-action dashboard-action--primary
            group
            mt-7
            inline-flex
            items-center
            gap-2
            rounded-xl
            bg-zinc-900
            px-5
            py-3
            text-sm
            font-medium
            !text-white
            transition-all
            duration-200
            hover:bg-zinc-800
            hover:!text-white
          "
        >
          <span className="!text-white">Create New Order</span>

          <ArrowRight
            size={16}
            strokeWidth={1.8}
            className="
              !text-white
              transition-transform
              duration-200
              group-hover:translate-x-1
            "
          />
        </Link>
      </div>
    </div>
  );
};

/* ============================================================
   HELPERS
============================================================ */

const getServiceName = (order) => {
  return order?.service?.name || order?.serviceSnapshot?.name || "Service";
};

const formatCurrency = (amount) => {
  const value = Number(amount || 0);

  return `₹${value.toLocaleString("en-IN")}`;
};

const formatQuantity = (quantity) => {
  const value = Number(quantity);

  if (!Number.isFinite(value) || value < 1) {
    return "—";
  }

  return value.toLocaleString("en-IN");
};

const isPaymentCompleted = (order) => {
  return (
    order?.paymentStatus === "paid" ||
    order?.paymentStatus === "collected"
  );
};

const formatDate = (date) => {
  if (!date) return "—";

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


export default OrderHistory;

function paymentMethodLabel(order) {
  if (order.paymentMethod === "month_end") return "Pay at month end";
  if (order.paymentMethod === "online") return "Online";
  if (order.paymentMethod === "cheque") return order.chequeType === "with_gst" ? "Cheque · with GST" : "Cheque · direct collection";
  return "Cash";
}
