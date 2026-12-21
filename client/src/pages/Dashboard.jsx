import AdCreditWallet from "../components/AdCreditWallet";
import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";
import SharedOrderStatusBadge from "../components/OrderStatusBadge";
import PaymentStatusBadge from "../components/PaymentStatusBadge";
import PaymentPinDialog from "../components/PaymentPinDialog";
import { useCallback, useMemo } from "react";
import { useState } from "react";

import { ChevronRight, Package, Plus } from "lucide-react";
import { EmptyState, PageHeader, Panel, SectionHeader, SkeletonRows, Stats } from "../components/dash";

import { useAuth } from "../context/authSessionContext";
import { Link } from "react-router-dom";
import orderService from "../services/orderService";
import { canUseOrderPaymentPin } from "../utils/paymentPin";

const Dashboard = () => {
  const { user } = useAuth();
  const [pinOrder, setPinOrder] = useState(null);


  /* =========================================================
     LOAD ORDERS
  ========================================================= */

  const readOrders = useCallback(async () => {
    const response = await orderService.getMyOrders();
    const data = response?.orders || response?.data?.orders || [];
    return Array.isArray(data) ? data : [];
  }, []);
  const { data: orders, loading, error, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load dashboard data." });
  useCollectionPaymentRefresh(orders, loadOrders);
  useOrderStatusRefresh(loadOrders);

  /* =========================================================
     ORDER STATISTICS
  ========================================================= */

  const stats = useMemo(() => {
    const total = orders.length;

    const inProgress = orders.filter((order) => {
      const status = String(order.orderStatus || "").toLowerCase();

      return ["in_progress", "processing", "confirmed"].includes(status);
    }).length;

    const completed = orders.filter((order) => {
      const status = String(order.orderStatus || "").toLowerCase();

      return ["completed", "delivered"].includes(status);
    }).length;

    const pendingPayment = orders.filter((order) => {
      const paymentStatus = String(
        order.paymentStatus || "pending",
      ).toLowerCase();

      return paymentStatus === "pending";
    }).length;

    const totalAmount = orders.reduce(
      (total, order) => total + Number(order.amount || 0),
      0,
    );

    return {
      total,
      inProgress,
      completed,
      pendingPayment,
      totalAmount,
    };
  }, [orders]);

  /* =========================================================
     RECENT ORDERS
  ========================================================= */

  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);
  }, [orders]);

  const firstName = user?.name?.split(" ")[0] || "there";
  const supportPhone = "+91 70452 15444";

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader title={`Hello, ${firstName}`}
        actions={<Link to="/dashboard/new-order" className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />New order</Link>} />

      {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={() => loadOrders()} className="text-sm font-medium text-red-700 underline underline-offset-4">Try again</button>
      </div>}

      <Stats loading={loading} items={[
        { label: "Orders", value: stats.total, to: "/dashboard/orders" },
        { label: "In progress", value: stats.inProgress, to: "/dashboard/orders" },
        { label: "Completed", value: stats.completed, to: "/dashboard/orders" },
        { label: "Awaiting payment", value: stats.pendingPayment, to: "/dashboard/orders", tone: stats.pendingPayment ? "warning" : undefined, hint: stats.pendingPayment ? "Open the order to pay" : undefined },
        { label: "Total spent", value: `₹${stats.totalAmount.toLocaleString("en-IN")}` },
      ]} />

      <AdCreditWallet />

      <SectionHeader title="Recent orders" to="/dashboard/orders" />
      {loading ? <SkeletonRows rows={3} label="Loading your orders" />
        : recentOrders.length === 0 ? <EmptyState icon={Package} title="No orders yet"
          action={<Link to="/dashboard/new-order" className="dashboard-action dashboard-action--secondary"><Plus size={16} aria-hidden="true" />Place your first order</Link>} />
        : <Panel className="divide-y divide-zinc-100">
          {recentOrders.map((order) => <RecentOrder key={order._id || order.id} order={order}
            onEnterPin={canUseOrderPaymentPin(order, user) ? setPinOrder : undefined} />)}
        </Panel>}

      <p className="mt-8 text-sm text-zinc-500">
        Need help with an order? Call <a href={`tel:${supportPhone.replace(/\s/g, "")}`} className="font-medium text-zinc-900 underline-offset-4 hover:underline">{supportPhone}</a>
      </p>

      {pinOrder && canUseOrderPaymentPin(pinOrder, user) && (
        <PaymentPinDialog
          key={`${pinOrder._id || pinOrder.id}:${pinOrder.codPinGeneratedAt}`}
          order={pinOrder}
          onClose={() => setPinOrder(null)}
          onVerified={() => {
            setPinOrder(null);
            loadOrders(true);
          }}
        />
      )}
    </div>
  );
};

const RecentOrder = ({ order, onEnterPin }) => {
  // The service name comes from the snapshot first, so old orders keep the name they were placed under.
  const serviceName = order.serviceSnapshot?.name || order.service?.name || "Content service";
  const status = String(order.orderStatus || "pending").toLowerCase();
  const paymentStatus = String(order.paymentStatus || "pending").toLowerCase();
  const isCodPaymentDone = ["paid", "collected"].includes(paymentStatus);
  const date = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

  return (
    <Link to={`/dashboard/orders/${order._id || order.id}`}
      className="group flex flex-col gap-3 px-4 py-3 hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-zinc-900">{serviceName}</p>
        <p className="mt-0.5 text-sm text-zinc-500">{order.orderNumber} · {date} · ₹{Number(order.amount || 0).toLocaleString("en-IN")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge type={status} />
        <PaymentBadge paymentStatus={paymentStatus} isCodPaymentDone={isCodPaymentDone} />
        {onEnterPin && <button type="button"
          onClick={(event) => { event.preventDefault(); event.stopPropagation(); onEnterPin(order); }}
          className="dashboard-action dashboard-action--secondary dashboard-action--compact"
          aria-haspopup="dialog" aria-label={`Enter PIN for ${order.orderNumber || "order"}`}>Enter PIN</button>}
        <ChevronRight size={16} aria-hidden="true" className="hidden text-zinc-400 transition-transform group-hover:translate-x-0.5 sm:block" />
      </div>
    </Link>
  );
};

/* =========================================================
   PAYMENT BADGE
========================================================= */

const PaymentBadge = ({ paymentStatus, isCodPaymentDone }) => (
  <PaymentStatusBadge status={isCodPaymentDone || ["paid", "completed", "success", "successful"].includes(paymentStatus) ? "paid" : paymentStatus} />
);
/* =========================================================
   STATUS BADGE
========================================================= */

const StatusBadge = ({ type }) => <SharedOrderStatusBadge status={type} />;
export default Dashboard;
