import useOrderStatusRefresh from "../../hooks/useOrderStatusRefresh";
import useAsyncResource from "../../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../../hooks/useCollectionPaymentRefresh";
import StatusBadge from "../../components/OrderStatusBadge";
import { useCallback, useEffect, useMemo } from "react";

import { ClipboardList } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState, PageHeader, Panel, RefreshButton, SectionHeader, SkeletonRows, Stats } from "../../components/dash";
import StatusBar from "../../components/dash/StatusBar";
import OrderTrends from "../../components/dash/OrderTrends";

import adminOrderService from "../../services/adminOrderService";
import adminUserService from "../../services/adminUserService";

const AdminDashboard = () => {


  const readDashboard = useCallback(async () => {
    const [orderResponse, userResponse] = await Promise.all([
      adminOrderService.getAdminOrders(), adminUserService.getUsers(),
    ]);
    const orders = orderResponse?.orders || orderResponse?.data?.orders || [];
    const users = userResponse?.users || userResponse?.data?.users || [];
    return { orders: Array.isArray(orders) ? orders : [], users: Array.isArray(users) ? users : [] };
  }, []);
  const { data: { orders, users }, loading, error, reload: loadDashboard } = useAsyncResource(readDashboard,
    { initialData: { orders: [], users: [] }, errorMessage: "Unable to load dashboard data." });
  useCollectionPaymentRefresh(orders, loadDashboard);
  useOrderStatusRefresh(loadDashboard);
  useEffect(() => {
    const refresh = () => loadDashboard(true);
    window.addEventListener("orders:archive-changed", refresh);
    return () => { window.removeEventListener("orders:archive-changed", refresh); };
  }, [loadDashboard]);

  /* =========================================================
     NORMALIZED ORDERS
  ========================================================= */

  const normalizedOrders = useMemo(() => {
    return orders.map((order) => ({
      ...order,
      normalizedOrderStatus: String(
        order.orderStatus || "pending",
      ).toLowerCase(),

      normalizedPaymentStatus: String(
        order.paymentStatus || "pending",
      ).toLowerCase(),

      normalizedPaymentMethod: String(order.paymentMethod || "").toLowerCase(),

      normalizedCodPinStatus: String(order.codPinStatus || "").toLowerCase(),
    }));
  }, [orders]);

  /* =========================================================
     STATISTICS
  ========================================================= */

  const totalClients = useMemo(() => {
    return users.filter(
      (user) => String(user.role || "").toLowerCase() === "client",
    ).length;
  }, [users]);

  const totalOrders = normalizedOrders.length;

  const inProgressOrders = useMemo(() => {
    return normalizedOrders.filter((order) =>
      ["in_progress"].includes(
        order.normalizedOrderStatus,
      ),
    ).length;
  }, [normalizedOrders]);

  const pendingCodOrders = useMemo(() => {
    return normalizedOrders.filter((order) => {
      if (order.normalizedPaymentMethod !== "cod" || order.normalizedOrderStatus === "cancelled") {
        return false;
      }

      const paymentCompleted =
        order.normalizedPaymentStatus === "paid" ||
        order.normalizedPaymentStatus === "collected";

      return !paymentCompleted;
    }).length;
  }, [normalizedOrders]);

  const statusSegments = useMemo(() => {
    const count = (statuses) => normalizedOrders.filter((order) => statuses.includes(order.normalizedOrderStatus)).length;
    return [
      { key: "pending", label: "Pending", value: count(["pending"]), tone: "warning", to: "/admin/orders?status=pending" },
      { key: "processing", label: "Processing", value: count(["processing", "confirmed"]), tone: "info", to: "/admin/orders?status=processing" },
      { key: "in_progress", label: "In progress", value: count(["in_progress"]), tone: "progress", to: "/admin/orders?status=in_progress" },
      { key: "on_hold", label: "On hold", value: count(["on_hold"]), tone: "neutral", to: "/admin/orders?status=on_hold" },
      { key: "completed", label: "Completed", value: count(["completed", "delivered"]), tone: "success", to: "/admin/orders?status=completed" },
      { key: "cancelled", label: "Cancelled", value: count(["cancelled", "rejected"]), tone: "muted", to: "/admin/orders?status=cancelled" },
    ];
  }, [normalizedOrders]);

  /* =========================================================
     RECENT ORDERS
  ========================================================= */

  const recentOrders = useMemo(() => {
    return [...normalizedOrders]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
  }, [normalizedOrders]);

  return (
    <div className="mx-auto max-w-[1500px]">
      <PageHeader
        title="Overview"
        actions={<RefreshButton onClick={() => loadDashboard()} busy={loading} />}
      />

      {error && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={() => loadDashboard()} className="text-sm font-medium text-red-700 underline underline-offset-4">Try again</button>
      </div>}

      <Stats loading={loading} items={[
        { label: "Clients", value: totalClients, to: "/admin/users" },
        { label: "Orders", value: totalOrders, to: "/admin/orders" },
        { label: "In progress", value: inProgressOrders, to: "/admin/orders?status=in_progress" },
        { label: "COD pending", value: pendingCodOrders, to: "/admin/cod?filter=pending", tone: pendingCodOrders ? "warning" : undefined, hint: pendingCodOrders ? "Needs collecting" : undefined },
      ]} />

      <OrderTrends />

      {(loading || totalOrders > 0) && <>
        <SectionHeader title="Orders by status" />
        <div className="dash-panel px-5 py-4">
          <StatusBar label="Orders by status" loading={loading} segments={statusSegments} />
        </div>
      </>}

      <SectionHeader title="Recent orders" to="/admin/orders" />
      {loading ? <SkeletonRows rows={5} label="Loading recent orders" />
        : recentOrders.length === 0 ? <EmptyState icon={ClipboardList} title="No orders yet" description="New client orders show up here." />
        : <>
          <Panel className="hidden md:block">
            <table className="dash-table">
              <thead><tr><th>Order</th><th>Client</th><th>Service</th><th className="text-right">Amount</th><th>Status</th></tr></thead>
              <tbody>{recentOrders.map((order) => <RecentOrderRow key={order._id || order.id} order={order} />)}</tbody>
            </table>
          </Panel>
          <Panel className="divide-y divide-zinc-100 md:hidden">
            {recentOrders.map((order) => <RecentOrderCard key={order._id || order.id} order={order} />)}
          </Panel>
        </>}
    </div>
  );
};

const clientOf = (order) => order.client?.name || order.client?.username || order.client?.email || "Client";
const serviceOf = (order) => order.serviceSnapshot?.name || order.service?.name || "Service";
const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

// The whole row opens the order; the order number is the real link for keyboards and screen readers.
const RecentOrderRow = ({ order }) => {
  const navigate = useNavigate();
  const to = `/admin/orders/${order._id || order.id}`;
  return (
    <tr className="cursor-pointer" onClick={(event) => { if (!event.target.closest("a")) navigate(to); }}>
      <td><Link to={to} className="font-medium text-zinc-900 hover:underline">{order.orderNumber || "—"}</Link><div className="text-xs text-zinc-500">{formatDate(order.createdAt)}</div></td>
      <td className="max-w-[16rem] truncate">{clientOf(order)}</td>
      <td className="max-w-[16rem] truncate text-zinc-600">{serviceOf(order)}</td>
      <td className="text-right font-medium tabular-nums text-zinc-900">{money(order.amount)}</td>
      <td><StatusBadge status={order.normalizedOrderStatus} /></td>
    </tr>
  );
};

const RecentOrderCard = ({ order }) => (
  <Link to={`/admin/orders/${order._id || order.id}`} className="flex items-start justify-between gap-4 p-4 hover:bg-zinc-50">
    <div className="min-w-0">
      <p className="text-sm font-medium text-zinc-900">{order.orderNumber || "—"} <span className="font-normal text-zinc-500">· {money(order.amount)}</span></p>
      <p className="mt-0.5 truncate text-sm text-zinc-600">{clientOf(order)} · {serviceOf(order)}</p>
      <p className="mt-0.5 text-xs text-zinc-500">{formatDate(order.createdAt)} · {formatStatus(order.normalizedPaymentStatus)}</p>
    </div>
    <StatusBadge status={order.normalizedOrderStatus} />
  </Link>
);

/* =========================================================
   HELPERS
========================================================= */

const formatStatus = (status) => {
  if (!status) {
    return "Unknown";
  }

  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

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

export default AdminDashboard;
