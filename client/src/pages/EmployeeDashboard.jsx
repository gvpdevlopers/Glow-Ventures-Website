import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import { useCallback, useMemo } from "react";

import { ChevronRight, ClipboardList } from "lucide-react";

import { Navigate } from "react-router-dom";

import adminOrderService from "../services/adminOrderService";
import AssignedPaymentPins from "../components/AssignedPaymentPins";
import PaymentStatusBadge from "../components/PaymentStatusBadge";
import StatusBadge from "../components/OrderStatusBadge";
import ModuleState from "../components/dash/ModuleState";
import { CompactBand, EmptyState, NeedsAttention, Panel, RecordLink, SectionHeader, SkeletonRows, SkeletonLine } from "../components/dash";
import { attentionGroups } from "../utils/orderAttention";
import OrderTrends from "../components/dash/OrderTrends";
import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";
import { useAuth } from "../context/authSessionContext";
import { applyOrderFilters, DEFAULT_FILTERS } from "../utils/orderListState";
import { canSeeOrderMoney } from "../utils/hubAccess";

const ManagerOverview = () => {
  const { user } = useAuth();
  const readOrders = useCallback(async () => {
    const data = await adminOrderService.getAdminOrders(true);
    return Array.isArray(data?.orders) ? data.orders : [];
  }, []);
  const { data: orders, loading, error, failed, reload } = useAsyncResource(readOrders, { initialData: [], errorMessage: "Unable to load order dashboard." });
  useCollectionPaymentRefresh(orders, reload);
  useOrderStatusRefresh(reload);

  const counts = useMemo(
    () => ({
      active: orders.filter((order) =>
        ["pending", "processing", "in_progress", "on_hold"].includes(order.orderStatus),
      ).length,

      awaitingDelivery: orders.filter(
        (order) => order.orderStatus === "completed" && !order.deliveryLink,
      ).length,

      completed: orders.filter((order) => order.orderStatus === "completed")
        .length,

      // Open orders an admin assigned to this person, and how many of them are past due.
      mine: applyOrderFilters(orders.filter((order) => !["completed", "cancelled"].includes(order.orderStatus)),
        { ...DEFAULT_FILTERS, assignee: "me" }, new Date(), { userId: user?._id || user?.id }).length,
      mineOverdue: applyOrderFilters(orders, { ...DEFAULT_FILTERS, assignee: "me", due: "overdue" }, new Date(), { userId: user?._id || user?.id }).length,
    }),
    [orders, user],
  );

  const groups = useMemo(() => attentionGroups(orders, { root: "/staff/orders", userId: user?._id || user?.id, codList: "/staff/orders?payment=pending" }), [orders, user]);
  const mineLine = counts.mine ? `${counts.mine.toLocaleString("en-IN")} ${counts.mine === 1 ? "order is" : "orders are"} yours${counts.mineOverdue ? `, ${counts.mineOverdue} overdue` : ""}.` : "Nothing is assigned to you right now.";

  const recentOrders = useMemo(() => {
    return [...orders]
      .sort(
        (a, b) =>
          new Date(b.createdAt || b.updatedAt || 0) -
          new Date(a.createdAt || a.updatedAt || 0),
      )
      .slice(0, 5);
  }, [orders]);

  return (
    <div>
      {/* The first load failed: figures say "—", never 0, and the line says why. */}
      <CompactBand title="Overview" loading={loading} placeholders={4} line={loading ? <SkeletonLine label="Checking orders" /> : failed ? "Couldn't load your orders." : mineLine}
        figures={[
          { key: "mine", label: "Assigned to you", value: failed ? "—" : counts.mine.toLocaleString("en-IN"), note: failed ? undefined : counts.mineOverdue ? `${counts.mineOverdue} overdue` : "None overdue", to: "/staff/orders?assignee=me" },
          { key: "active", label: "Active", value: failed ? "—" : counts.active.toLocaleString("en-IN"), note: "Open orders", to: "/staff/orders" },
          { key: "delivery", label: "Awaiting delivery", value: failed ? "—" : counts.awaitingDelivery.toLocaleString("en-IN"), note: failed ? undefined : counts.awaitingDelivery ? "Add the delivery link" : "All delivered", to: "/staff/orders?status=completed&delivery=missing" },
          { key: "completed", label: "Completed", value: failed ? "—" : counts.completed.toLocaleString("en-IN"), note: "All time", to: "/staff/orders?status=completed" },
        ]} />
      <div className="mx-auto w-full max-w-(--page-data)">
      <AssignedPaymentPins />

      {error && !failed && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
        <p className="text-sm text-red-700">Couldn't refresh the orders, so these are from your last load.</p>
        <button type="button" onClick={() => reload(true)} className="text-sm font-medium text-red-700 underline underline-offset-4">Try again</button>
      </div>}

      <NeedsAttention title="Your priorities" groups={groups} loading={loading} failed={failed} detail={error} onRetry={() => reload()} clear="Nothing needs you. Orders assigned to you, overdue work and missing deliveries show up here." />

      <SectionHeader title="Recent orders" to="/staff/orders" />
      {loading ? <SkeletonRows rows={5} label="Loading recent orders" />
        : failed ? <ModuleState compact what="recent orders" onRetry={() => reload()} />
        : recentOrders.length === 0 ? <EmptyState icon={ClipboardList} title="No orders yet" description="New client orders show up here." />
        : <Panel className="divide-y divide-zinc-100">
          {recentOrders.map((order) => <RecordLink key={order._id} to={`/staff/orders/${order._id}`} title={order.orderNumber}
            className="group flex flex-col gap-2 px-4 py-3 hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <p data-record-title className="truncate text-sm font-medium text-zinc-900">{order.orderNumber || "Order"}</p>
              <p className="truncate text-sm text-zinc-500">{order.client?.name || order.client?.username || order.client?.email || "Client"}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium tabular-nums text-zinc-900">₹{Number(order.amount || 0).toLocaleString("en-IN")}</span>
              <StatusBadge status={order.orderStatus || "pending"} />
              <PaymentStatusBadge status={order.paymentStatus} />
              <ChevronRight size={16} aria-hidden="true" className="hidden text-zinc-400 transition-transform group-hover:translate-x-0.5 sm:block" />
            </div>
          </RecordLink>)}
        </Panel>}

      <OrderTrends />
      </div>
    </div>
  );
};

// The Content overview shows company money, so it is for managers. Other staff get their
// own work on the hub Home, and Content opens on the order list.
const EmployeeDashboard = () => {
  const { user } = useAuth();
  return canSeeOrderMoney(user) ? <ManagerOverview /> : <Navigate to="/hub" replace />;
};

export default EmployeeDashboard;
