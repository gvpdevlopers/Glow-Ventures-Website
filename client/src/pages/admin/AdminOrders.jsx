import useOrderStatusRefresh from "../../hooks/useOrderStatusRefresh";
import OrderArchiveAction from "../../components/OrderArchiveAction";
import useAsyncResource from "../../hooks/useAsyncResource";
import ActiveFilters from "../../components/ActiveFilters";
import PaymentStatusBadge from "../../components/PaymentStatusBadge";
import StatusBadge from "../../components/OrderStatusBadge";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ArrowRight,
  ClipboardList,
  Loader2,
  Search,
  X,
} from "lucide-react";

import { Link } from "react-router-dom";

import adminOrderService from "../../services/adminOrderService";
import CustomSelect from "../../components/CustomSelect";
import OrderPaymentPinActions from "../../components/OrderPaymentPinActions";
import { useAuth } from "../../context/authSessionContext";
import { PageHeader, RefreshButton, Segmented } from "../../components/dash";

const AdminOrders = () => {
  const { user } = useAuth();
  const staffMode = user?.role === "employee";
  const orderPath = staffMode ? "/staff/orders" : "/admin/orders";

  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  /* =====================================================
     LOAD ORDERS
  ====================================================== */

  const readOrders = useCallback(async () => {
    const response = await adminOrderService.getAdminOrders(staffMode, archived);
    return [...(Array.isArray(response?.orders) ? response.orders : [])].sort((a, b) =>
      new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime());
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
     FILTER ORDERS
  ====================================================== */

  const filteredOrders = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return orders.filter((order) => {
      const orderNumber = String(order?.orderNumber || "").toLowerCase();

      const clientName = String(
        order?.client?.name ||
          order?.client?.username ||
          order?.client?.fullName ||
          "",
      ).toLowerCase();

      const clientEmail = String(order?.client?.email || "").toLowerCase();

      const serviceName = String(
        order?.serviceSnapshot?.name || order?.service?.name || "",
      ).toLowerCase();

      const serviceSlug = String(
        order?.serviceSnapshot?.slug || order?.service?.slug || "",
      ).toLowerCase();

      const paymentMethod = String(order?.paymentMethod || "").toLowerCase();

      const paymentStatus = String(order?.paymentStatus || "").toLowerCase();

      const matchesSearch =
        !searchValue ||
        orderNumber.includes(searchValue) ||
        clientName.includes(searchValue) ||
        clientEmail.includes(searchValue) ||
        serviceName.includes(searchValue) ||
        serviceSlug.includes(searchValue) ||
        paymentMethod.includes(searchValue) ||
        (paymentMethod === "month_end" && "pay on month-end".includes(searchValue)) ||
        String(order?.chequeType || "").toLowerCase().includes(searchValue) ||
        paymentStatus.includes(searchValue);

      const matchesStatus =
        statusFilter === "all" || order?.orderStatus === statusFilter;

      const matchesPayment =
        paymentFilter === "all" || order?.paymentStatus === paymentFilter;

      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [orders, search, statusFilter, paymentFilter]);

  /* =====================================================
     FILTER STATE
  ====================================================== */

  const hasFilters =
    Boolean(search.trim()) || statusFilter !== "all" || paymentFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPaymentFilter("all");
  };

  return (
    <div style={{ "--orders-actions-width": user?.role === "admin" ? "104px" : "56px" }} className="mx-auto w-full min-w-0 max-w-[1500px]">
      <PageHeader title="Orders" actions={<>
        {user?.role === "admin" && <Segmented label="Order archive view" value={archived} onChange={setArchived}
          options={[{ value: false, label: "Active" }, { value: true, label: "Archived" }]} />}
        <RefreshButton onClick={() => loadOrders(true)} busy={loading || refreshing} />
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
          <p className="text-sm text-red-600">{error}</p>

          <button
            type="button"
            onClick={() => loadOrders()}
            className="
              self-start
              text-sm
              font-medium
              text-red-600
              underline
              underline-offset-4
              transition
              hover:text-red-800
              sm:self-auto
            "
          >
            Try again
          </button>
        </div>
      )}

      {/* =====================================================
          FILTERS
      ====================================================== */}

      <section
        className="
          mb-6
          rounded-xl
          border border-zinc-200
          bg-white
          p-4
        "
      >
        <div
          className="
            flex
            flex-col
            gap-3
            lg:flex-row
            lg:items-center
          "
        >
          {/* Search */}

          <div className="relative flex-1">
            <Search
              size={17}
              className="
                pointer-events-none
                absolute
                left-4
                top-1/2
                z-10
                -translate-y-1/2
                text-zinc-400
              "
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search orders, clients or services..."
              className="
                h-[50px]
                w-full
                rounded-xl
                border border-zinc-200
                bg-zinc-50
                pl-11
                pr-4
                text-sm
                text-zinc-900
                outline-none
                transition-all
                duration-200
                placeholder:text-zinc-400
                hover:border-zinc-300
                hover:bg-white
                focus:border-zinc-400
                focus:bg-white
                focus:ring-2
                focus:ring-zinc-900/5
              "
            />
          </div>

          {/* Order Status */}

          <div
            className="
              w-full
              lg:w-[210px]
              lg:shrink-0
            "
          >
            <CustomSelect aria-label="Filter orders by status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                {
                  value: "all",
                  label: "All Statuses",
                },
                {
                  value: "pending",
                  label: "Pending",
                },
                {
                  value: "processing",
                  label: "Processing",
                },
                {
                  value: "in_progress",
                  label: "In Progress",
                },
                {
                  value: "on_hold",
                  label: "On Hold",
                },
                {
                  value: "completed",
                  label: "Completed",
                },
                {
                  value: "delivered",
                  label: "Delivered",
                },
                {
                  value: "cancelled",
                  label: "Cancelled",
                },
                {
                  value: "rejected",
                  label: "Rejected",
                },
              ]}
            />
          </div>

          {/* Payment Status */}

          <div
            className="
              w-full
              lg:w-[210px]
              lg:shrink-0
            "
          >
            <CustomSelect aria-label="Filter orders by payment status"
              value={paymentFilter}
              onChange={setPaymentFilter}
              options={[
                {
                  value: "all",
                  label: "All Payments",
                },
                {
                  value: "pending",
                  label: "Payment Pending",
                },
                {
                  value: "paid",
                  label: "Paid",
                },
                {
                  value: "collected",
                  label: "Collected",
                },
                {
                  value: "failed",
                  label: "Failed",
                },
                {
                  value: "refunded",
                  label: "Refunded",
                },
              ]}
            />
          </div>

          {/* Clear */}


        </div>
        <ActiveFilters filters={[{ label: "Search", value: search.trim() }, { label: "Order status", value: statusFilter === "all" ? "" : statusFilter.replace(/_/g, " ") }, { label: "Payment", value: paymentFilter === "all" ? "" : paymentFilter }]} onClear={clearFilters} />
      </section>

      {/* =====================================================
          RESULT COUNT
      ====================================================== */}

      {!loading && !error && (
        <div
          className="
            mb-4
            flex
            items-center
            justify-between
          "
        >
          <p className="text-sm text-zinc-400">
            Showing{" "}
            <span className="font-medium text-zinc-700">
              {filteredOrders.length}
            </span>{" "}
            of{" "}
            <span className="font-medium text-zinc-700">{orders.length}</span>{" "}
            {orders.length === 1 ? "order" : "orders"}
          </p>
        </div>
      )}

      {/* =====================================================
          LOADING
      ====================================================== */}

      {loading ? (
        <div role="status" aria-label="Loading orders"
          className="
            relative
            flex
            min-h-[350px]
            items-center
            justify-center
            overflow-hidden
            rounded-xl
            border border-zinc-200
            bg-white
          "
        >

          <div
            className="
              relative
              flex
              flex-col
              items-center
              gap-4
              text-center
            "
          >
            <div
              className="
                flex h-12 w-12
                items-center
                justify-center
                rounded-xl
                border border-zinc-200
                bg-zinc-50
              "
            >
              <Loader2 size={19} className="animate-spin text-zinc-400" />
            </div>

            <div>
              <p className="text-sm font-medium text-zinc-700">
                Loading orders
              </p>

              <p className="mt-1 text-xs text-zinc-400">
                Fetching the latest order data...
              </p>
            </div>
          </div>
        </div>
      ) : error && filteredOrders.length === 0 ? null : filteredOrders.length === 0 ? (
        <EmptyOrders hasFilters={hasFilters} onClear={clearFilters} />
      ) : (
        <>
          {/* =================================================
              DESKTOP
          ================================================== */}

          <div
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
                grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_var(--orders-actions-width,56px)]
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
              <span>Client</span>
              <span>Service</span>
              <span>Amount</span>
              <span>Payment</span>
              <span>Status</span>
              <span />
            </div>

            <div>
              {filteredOrders.map((order) => (
                <AdminOrderRow
                  key={order._id}
                  order={order}
                  orderPath={orderPath}
                  user={user}
                  onArchiveChanged={() => loadOrders(true)}
                  onUpdated={(update) => setOrders((current) => current.map((item) => item._id === order._id ? { ...item, ...update } : item))}
                />
              ))}
            </div>
          </div>

          {/* =================================================
              MOBILE
          ================================================== */}

          <div className="space-y-3 lg:hidden">
            {filteredOrders.map((order) => (
              <AdminOrderMobileCard
                key={order._id}
                order={order}
                orderPath={orderPath}
                user={user}
                onArchiveChanged={() => loadOrders(true)}
                onUpdated={(update) => setOrders((current) => current.map((item) => item._id === order._id ? { ...item, ...update } : item))}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* =========================================================
   DESKTOP ORDER ROW
========================================================= */

const AdminOrderRow = ({ order, orderPath, user, onUpdated, onArchiveChanged }) => {
  const serviceName =
    order?.serviceSnapshot?.name || order?.service?.name || "Service";

  const clientName =
    order?.client?.name ||
    order?.client?.username ||
    order?.client?.fullName ||
    order?.client?.email ||
    "Unknown Client";

  const amount =
    order?.amount ?? order?.totalAmount ?? order?.pricing?.total ?? 0;

  return (
    <div
      className="relative isolate
        group
        grid
        grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_var(--orders-actions-width,56px)]
        items-center
        border-b
        border-zinc-100
        px-6
        py-5
        last:border-b-0
        transition
        duration-300
        hover:bg-zinc-50
      "
    >
      <Link to={`${orderPath}/${order._id}`} title="View order details" aria-label={`View order ${order.orderNumber || order._id}`} className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500" />
      {/* Order */}

      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-zinc-900">
          {order?.orderNumber || "—"}
        </p>

        <p className="mt-1 text-xs text-zinc-400">
          {formatDate(order?.createdAt)}
        </p>
      </div>

      {/* Client */}

      <div className="min-w-0">
        <p className="truncate text-sm text-zinc-700">{clientName}</p>

        <p className="mt-1 truncate text-xs text-zinc-400">
          {order?.client?.email || "—"}
        </p>
      </div>

      {/* Service */}

      <div className="min-w-0 pr-4">
        <p className="truncate text-sm text-zinc-600">{serviceName}</p>
        <OrderArtifactBadges order={order} />
      </div>

      {/* Amount */}

      <p className="text-sm font-medium text-zinc-900">
        ₹{Number(amount).toLocaleString("en-IN")}
      </p>

      {/* Payment */}

      <div>
        <PaymentBadge
          method={order?.paymentMethod}
          status={order?.paymentStatus}
        />
        {order?.paymentMethod === "cheque" && (
          <p className="mt-1 text-xs text-zinc-500">
            {order.chequeType === "with_gst" ? "With GST" : "Direct Collection"}
          </p>
        )}
        <OrderPaymentPinActions order={order} user={user} onUpdated={onUpdated} />
      </div>

      {/* Status */}

      <div>
        <StatusBadge status={order?.orderStatus} />

      </div>

      {/* Arrow */}

      <div className="table-actions flex-nowrap">
        <OrderArchiveAction iconOnly order={order} user={user} onUpdated={onArchiveChanged} />
        <span
          title="View order details" aria-hidden="true"
          className="table-action-indicator transition-colors group-hover:bg-zinc-50"
        >
          <ArrowRight
            size={16}
            className="
              transition-transform
              duration-300
              group-hover:translate-x-0.5
            "
          />
        </span>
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

const AdminOrderMobileCard = ({ order, orderPath, user, onUpdated, onArchiveChanged }) => {
  const serviceName =
    order?.serviceSnapshot?.name || order?.service?.name || "Service";

  const clientName =
    order?.client?.name ||
    order?.client?.username ||
    order?.client?.fullName ||
    order?.client?.email ||
    "Unknown Client";

  const amount =
    order?.amount ?? order?.totalAmount ?? order?.pricing?.total ?? 0;

  return (
    <div
      className="relative isolate
        group
        block
        w-full
        min-w-0
        text-left
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-slate-500
        rounded-xl
        border border-zinc-200
        bg-white
        p-5
        transition-all
        duration-300
        hover:border-zinc-300
        hover:bg-zinc-50
      "
    >
      <Link to={`${orderPath}/${order._id}`} title="View order details" aria-label={`View order ${order.orderNumber || order._id}`} className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500" />
      {/* Header */}

      <div
        className="
          flex
          items-start
          justify-between
          gap-4
        "
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-zinc-900">
            {order?.orderNumber || "—"}
          </p>

          <p className="mt-1 text-xs text-zinc-400">
            {formatDate(order?.createdAt)}
          </p>
        </div>

        <StatusBadge status={order?.orderStatus} />
      </div>

      {/* Information */}

      <div
        className="
          mt-5
          space-y-4
          border-t
          border-zinc-100
          pt-4
        "
      >
        {/* Client */}

        <div>
          <p
            className="
              text-xs
              font-medium
              text-zinc-500
            "
          >
            Client
          </p>

          <p className="mt-1 text-sm text-zinc-700">{clientName}</p>

          {order?.client?.email && (
            <p className="mt-1 truncate text-xs text-zinc-400">
              {order.client.email}
            </p>
          )}
        </div>

        {/* Service */}

        <div>
          <p
            className="
              text-xs
              font-medium
              text-zinc-500
            "
          >
            Service
          </p>

          <p className="mt-1 text-sm text-zinc-700">{serviceName}</p>
          <OrderArtifactBadges order={order} />
        </div>

        {/* Amount + Payment */}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p
              className="
                text-xs
                font-medium
                text-zinc-500
              "
            >
              Amount
            </p>

            <p className="mt-1 text-sm font-medium text-zinc-900">
              ₹{Number(amount).toLocaleString("en-IN")}
            </p>
          </div>

          <div>
            <p
              className="
                text-xs
                font-medium
                text-zinc-500
              "
            >
              Payment
            </p>

            <div className="mt-1">
              <PaymentBadge
                method={order?.paymentMethod}
                status={order?.paymentStatus}
              />
            </div>
            {order?.paymentMethod === "cheque" && (
              <p className="mt-1 text-xs text-zinc-500">
                {order.chequeType === "with_gst"
                  ? "With GST"
                  : "Direct Collection"}
              </p>
            )}
          </div>
        </div>
      </div>

      <OrderPaymentPinActions order={order} user={user} onUpdated={onUpdated} />

      {/* View Details */}

      <div
        className="
          mt-5
          flex
          items-center
          justify-between
          border-t
          border-zinc-100
          pt-4
        "
      >
        <span
          className="
            text-xs
            text-zinc-400
            transition
            group-hover:text-zinc-700
          "
        >
          View order details
        </span>

        <div className="table-actions">
          <OrderArchiveAction iconOnly order={order} user={user} onUpdated={onArchiveChanged} />
        <span
          className="
            table-action-indicator
            items-center
            justify-center
            rounded-lg
            border border-zinc-200
            bg-white
            text-zinc-400
            transition-all
            duration-300
            group-hover:border-zinc-900
            group-hover:bg-zinc-900
            group-hover:text-white
          "
        >
          <ArrowRight
            size={16}
            className="
              transition-transform
              duration-300
              group-hover:translate-x-0.5
            "
          />
        </span>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   PAYMENT BADGE
========================================================= */

const PaymentBadge = ({ method, status }) => {
  const methodLabel =
    method === "month_end"
      ? "Pay on Month-End"
      : method === "cod"
        ? "COD"
        : method === "online"
          ? "Online"
          : method === "cheque"
            ? "Cheque"
            : method
              ? formatStatus(method)
              : "—";

  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-xs text-zinc-600">{methodLabel}</p>
      <PaymentStatusBadge status={status} />
    </div>
  );
};
/* =========================================================
   EMPTY STATE
========================================================= */

const EmptyOrders = ({ hasFilters, onClear }) => {
  return (
    <div
      className="
        relative
        flex
        min-h-[400px]
        flex-col
        items-center
        justify-center
        overflow-hidden
        rounded-xl
        border border-zinc-200
        bg-white
        px-6
        text-center
      "
    >

      <div className="relative">
        <div
          className="
            mx-auto
            flex h-14 w-14
            items-center
            justify-center
            rounded-xl
            border border-zinc-200
            bg-zinc-50
            text-zinc-400
          "
        >
          <ClipboardList className="icon-accent-blue" size={22} strokeWidth={1.6} />
        </div>

        <h2
          className="
            mt-5
            text-lg
            font-medium
            text-zinc-900
          "
        >
          {hasFilters ? "No matching orders" : "No orders yet"}
        </h2>

        <p
          className="
            mt-2
            max-w-sm
            text-sm
            leading-6
            text-zinc-500
          "
        >
          {hasFilters
            ? "Try changing your search or filters."
            : "Orders placed by clients will appear here."}
        </p>

        {hasFilters && (
          <button
            type="button"
            onClick={onClear}
            className="dashboard-action dashboard-action--primary
              mt-5
              inline-flex
              items-center
              gap-2
              rounded-xl
              border border-zinc-200
              bg-white
              px-4
              py-2.5
              text-sm
              font-medium
              text-zinc-600
              transition-all
              duration-200
              hover:border-zinc-900
              hover:bg-zinc-900
              hover:text-white
            "
          >
            <X size={15} />
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
};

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

const formatStatus = (status) => {
  if (!status) {
    return "Unknown";
  }

  return String(status)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

export default AdminOrders;
