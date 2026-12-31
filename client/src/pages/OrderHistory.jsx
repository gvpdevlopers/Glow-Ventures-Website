import { SkeletonTable } from "../components/dash/Skeleton";
import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";
import PaymentPinDialog from "../components/PaymentPinDialog";
import { useAuth } from "../context/authSessionContext";
import { canEnterPaymentPin, canUseOrderPaymentPin } from "../utils/paymentPin";
import { toast } from "sonner";
import ClientOrderStatus from "../components/ClientOrderStatus";
import OrderResourceAction from "../components/OrderResourceAction";
import { validResourceUrl } from "../utils/orderResources";
import { waitingReview } from "../utils/orderReview";
import { useCallback, useMemo, useState } from "react";
import { ChevronRight, Plus, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import orderService from "../services/orderService";
import { EmptyState, PageHeader, RecordLink, RefreshButton, Segmented, SkeletonLine } from "../components/dash";
import Pagination from "../components/dash/Pagination";
import { showPage } from "../components/dash/listMotion";
import usePaged from "../components/dash/usePaged";
import "./order-list.css";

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
  order.orderNumber, titleOf(order), getServiceName(order), order.service?.category, order.amount, `${Number(order.amount || 0).toLocaleString("en-IN")}`,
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

  // One line at the top: what is still in the works and what is left to pay (cancelled orders count in neither).
  const live = orders.filter((order) => !CLOSED.includes(order.orderStatus));
  const inWorks = live.filter((order) => !DONE.includes(order.orderStatus)).length;
  const unpaid = live.filter((order) => !isPaymentCompleted(order));
  const dueAmount = unpaid.reduce((sum, order) => sum + Number(order.amount || 0), 0);
  const headLine = loading && !orders.length ? <SkeletonLine label="Loading your orders" />
    // No orders: the empty card below says so, so the header stays quiet.
    : !orders.length ? undefined
      : `${inWorks.toLocaleString("en-IN")} in the works. ${unpaid.length ? `${formatCurrency(dueAmount)} to pay on ${unpaid.length.toLocaleString("en-IN")} ${unpaid.length === 1 ? "order" : "orders"}.` : "Nothing to pay."}`;

  return (
    <div className="ol">
    <PageHeader title="Orders" description={headLine} actions={<>
      {(loading || orders.length > 0) && <RefreshButton auto={false} onClick={() => loadOrders(true)} busy={loading} />}
      <Link to="/dashboard/new-order" className="dashboard-action dashboard-action--primary"><Plus size={15} aria-hidden="true" />New order</Link>
    </>} />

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

      <div className="ol-body">
      {loading ? (
        <LoadingOrders />
      ) : error && orders.length === 0 ? null : orders.length === 0 ? (
        <EmptyOrders />
      ) : (
        <div id="order-list" className="scroll-mt-20">
          <div className="ol-tools">
            <div className="ol-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search your orders"
                placeholder="Search by order number or service" />
            </div>
            <div className="ol-filter"><Segmented label="Show orders" value={tab} onChange={setTab}
              options={STATUS_TABS.map((item) => ({ value: item.value, label: <>{item.label}<span className="dash-segmented__count">{orders.filter(item.test).length}</span></> }))} /></div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title="No orders match" description="Try another search or show all orders."
              action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => { setQuery(""); setTab("all"); }}>
                <X size={15} aria-hidden="true" />Clear search
              </button>} />
          ) : (
            <ul className="ol-list" aria-label="Your orders">
              {paged.pageItems.map((order) => (
                <OrderRow key={order._id || order.id} order={order} onEnterPin={user?.role === "client" ? openPin : undefined} />
              ))}
            </ul>
          )}
          <Pagination paged={paged} label="orders" onPage={() => showPage("order-list")} />
        </div>
      )}
      </div>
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
  );
};

/* ============================================================
   LOADING
============================================================ */

const LoadingOrders = () => <SkeletonTable rows={6} columns={5} label="Loading your orders" />;

/* ============================================================
   ORDER ROW
   What was ordered and where it stands on the left; the money and the one thing the client
   can do on the right. The whole row opens the order; its buttons sit above that link.
============================================================ */

const NEXT_SHORT = {
  pending: "We'll confirm it soon.", processing: "Our team is working on it.", confirmed: "Confirmed. Work starts next.",
  in_progress: "Our team is working on it.", on_hold: "On hold. Check Messages.",
  completed: "Delivered.", delivered: "Delivered.", cancelled: "Cancelled.", rejected: "Declined.",
};

const OrderRow = ({ order, onEnterPin }) => {
  const id = order._id || order.id;
  const to = `/dashboard/orders/${id}`;
  const status = String(order.orderStatus || "pending").toLowerCase();
  const paid = isPaymentCompleted(order);
  const closed = CLOSED.includes(status);
  const review = closed ? 0 : waitingReview(order);
  const payOnline = !closed && !paid && order.paymentMethod === "online";
  const pin = onEnterPin && canEnterPaymentPin(order);
  const next = review ? (review === 1 ? "A delivery is ready for your review." : `${review} deliveries are ready for your review.`)
    : payOnline ? "Waiting for your payment." : NEXT_SHORT[status] || "In the works.";
  const delivered = order.deliveryLink || order.items?.some((item) => item.delivery?.url);
  return (
    <li className="ol-row grid">
      <div className="ol-row__main">
        <RecordLink to={to} title={order.orderNumber} className="ol-row__link"><span data-record-title>{titleOf(order)}</span></RecordLink>
        <p className="ol-row__meta"><span className="ol-row__num">{order.orderNumber || "—"}</span> · {formatDate(order.createdAt)}</p>
      </div>
      <div className="ol-row__state">
        <ClientOrderStatus status={status} payment={order.paymentStatus} paymentDone={paid} />
        <p className="ol-row__next">{next}{delivered && !review ? " Delivery available." : ""}</p>
      </div>
      <div className="ol-row__money">
        <span className="ol-row__amount">{formatCurrency(order.amount)}</span>
        <span className="ol-row__method">{paymentMethodLabel(order)}</span>
      </div>
      <div className="ol-row__act">
        {review > 0 && <Link to={`${to}?tab=deliverables`} className="dashboard-action dashboard-action--primary dashboard-action--compact">Review</Link>}
        {!review && payOnline && <Link to={to} className="dashboard-action dashboard-action--primary dashboard-action--compact">Pay now</Link>}
        {pin && <button type="button" onClick={() => onEnterPin(order)} aria-haspopup="dialog" aria-label={`Enter PIN for ${order.orderNumber || "order"}`}
          className="dashboard-action dashboard-action--secondary dashboard-action--compact">Enter PIN</button>}
        {validResourceUrl(order.invoice?.url) && <OrderResourceAction url={order.invoice?.url} download label="Invoice" name={order.invoice?.name}
          ariaLabel={`Download invoice for ${order.orderNumber || "order"}`} />}
        <ChevronRight size={16} aria-hidden="true" className="ol-row__go" />
      </div>
    </li>
  );
};

/* ============================================================
   EMPTY STATE
============================================================ */

const EmptyOrders = () => (
  <EmptyState title="No orders yet" description="Your orders show up here once you place one."
    action={<Link to="/dashboard/new-order" className="dashboard-action dashboard-action--primary"><Plus size={15} aria-hidden="true" />New order</Link>} />
);

/* ============================================================
   HELPERS
============================================================ */

const getServiceName = (order) => {
  return order?.service?.name || order?.serviceSnapshot?.name || "Service";
};

/** What the order is, in a few words: the package, or the first service and how many more. */
const titleOf = (order) => {
  if (order?.packageSnapshot?.name) return order.packageSnapshot.name;
  const items = order?.items || [];
  const first = items[0]?.serviceSnapshot?.name || items[0]?.service?.name || getServiceName(order);
  return items.length > 1 ? `${first} and ${items.length - 1} more` : first;
};

const formatCurrency = (amount) => {
  const value = Number(amount || 0);

  return `₹${value.toLocaleString("en-IN")}`;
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
  if (order.paymentMethod === "online") return "Pay online";
  if (order.paymentMethod === "cheque") return order.chequeType === "with_gst" ? "Cheque, with GST" : "Cheque";
  return "Cash";
}
