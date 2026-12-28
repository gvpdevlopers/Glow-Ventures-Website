import useAsyncResource from "../../hooks/useAsyncResource";
import ClientServiceAccessPanel from "../../components/ClientServiceAccessPanel";
import HubAccessPanel from "../../components/HubAccessPanel";
import OrderStatusBadge from "../../components/OrderStatusBadge";
import RoleBadge from "../../components/RoleBadge";
import { useCallback, useMemo, useState } from "react";

import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Package,
  UserX,
  XCircle,
} from "lucide-react";

import { Link, useParams } from "react-router-dom";

import adminUserService from "../../services/adminUserService";
import { toast } from "sonner";
import { BackLink, PageHeader, Stats } from "../../components/dash";
import Pagination from "../../components/dash/Pagination";
import usePaged from "../../components/dash/usePaged";
import { showPage } from "../../components/dash/listMotion";

const AdminUserDetails = () => {
  const { id } = useParams();
  return <AdminUserDetailsContent key={id} id={id} />;
};

const AdminUserDetailsContent = ({ id }) => {




  const [updatingStatus, setUpdatingStatus] =
    useState(false);
  const [monthEndOverride, setMonthEndAllowed] = useState(null);
  const [savingPaymentPermission, setSavingPaymentPermission] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const readUser = useCallback(async () => {
    const response = await adminUserService.getUserById(id);
    return response.user;
  }, [id]);
  const resetPaymentOverride = useCallback(() => setMonthEndAllowed(null), []);
  const { data: user, setData: setUser, loading, error, setError, reload: loadUser } = useAsyncResource(readUser,
    { errorMessage: "Unable to load user details.", onSuccess: resetPaymentOverride });
  const monthEndAllowed = monthEndOverride ?? (user?.allowMonthEndPayment === true);
  const client = user?.role === "client";
  const readOrders = useCallback(async () => {
    if (!client) return [];
    const response = await adminUserService.getUserOrders(id);
    return response.orders || [];
  }, [id, client]);
  const { data: orders, loading: ordersLoading, error: ordersError, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load user orders." });
  const pagedOrders = usePaged(orders || [], { size: 10 });

  /* =====================================================
     USER STATUS
  ====================================================== */

  const handlePaymentPermissionSave = async (event) => {
    event.preventDefault();
    try {
      setSavingPaymentPermission(true);
      const response = await adminUserService.updatePaymentPermissions(id, monthEndAllowed);
      setUser(response.user);
      setMonthEndAllowed(response.user.allowMonthEndPayment === true);
      toast.success("Payment permission updated.");
    } catch (saveError) {
      toast.error(saveError.response?.data?.message || "Unable to update payment permission.");
    } finally {
      setSavingPaymentPermission(false);
    }
  };

  const toggleUserStatus = async () => {
    if (!user || user.role === "admin") {
      return;
    }

    const nextStatus = !user.isActive;

    try {
      setUpdatingStatus(true);
      setError("");

      const response =
        await adminUserService.updateUserStatus(
          user._id,
          nextStatus
        );

      if (response.user) {
        setUser((current) => ({ ...current, ...response.user }));
      } else {
        setUser((currentUser) => ({
          ...currentUser,
          isActive: nextStatus,
        }));
      }
      toast.success(nextStatus ? "User activated." : "User deactivated.");
    } catch (error) {
      console.error(
        "Update user status error:",
        error
      );

      const message =
        error.response?.data?.message || "Unable to update user status.";
      setError(message);
      toast.error(message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    if (!user || newPassword.length < 8) {
      return;
    }

    try {
      setResettingPassword(true);
      setError("");
      await adminUserService.resetUserPassword(user._id, newPassword);
      setNewPassword("");
      toast.success("Password reset successfully.");
    } catch (resetError) {
      console.error("Reset user password error:", resetError);
      const message =
        resetError.response?.data?.message ||
        "Unable to reset user password.";
      toast.error(message);
    } finally {
      setResettingPassword(false);
    }
  };

  /* =====================================================
     ORDER STATS
  ====================================================== */

  const orderStats = useMemo(() => {
    const total = orders.length;

    const completed = orders.filter(
      (order) =>
        order.orderStatus === "completed"
    ).length;

    const pending = orders.filter(
      (order) =>
        order.orderStatus === "pending"
    ).length;

    const processing = orders.filter(
      (order) =>
        order.orderStatus === "processing" ||
        order.orderStatus === "in_progress"
    ).length;

    const cancelled = orders.filter(
      (order) =>
        order.orderStatus === "cancelled"
    ).length;

    const totalSpent = orders
      .filter(
        (order) =>
          order.paymentStatus === "paid" ||
          order.paymentStatus === "collected"
      )
      .reduce(
        (total, order) =>
          total + Number(order.amount || 0),
        0
      );

    return {
      total,
      completed,
      pending,
      processing,
      cancelled,
      totalSpent,
    };
  }, [orders]);

  /* =====================================================
     LOADING
  ====================================================== */

  if (loading) {
    return (
      <div
        className="
          flex
          min-h-[60vh]
          items-center
          justify-center
        "
      >
        <div
          className="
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
              items-center justify-center
              rounded-xl
              border border-border
              bg-white
            "
          >
            <Loader2
              size={19}
              className="animate-spin text-text-subtle"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-text-secondary">
              Loading user
            </p>

            <p className="mt-1 text-xs text-text-subtle">
              Fetching account details...
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* =====================================================
     USER ERROR
  ====================================================== */

  if (error && !user) {
    return (
      <div
        className="
          mx-auto
          flex
          min-h-[60vh]
          max-w-xl
          items-center
          justify-center
          text-center
        "
      >
        <div>

          <div
            className="
              mx-auto
              flex h-14 w-14
              items-center justify-center
              rounded-xl
              border border-danger-border
              bg-danger-bg
            "
          >
            <UserX
              size={22}
              className="text-red-500"
            />
          </div>

          <h1
            className="
              mt-5
              text-xl
              font-medium
              text-text-primary
            "
          >
            Unable to load user
          </h1>

          <p
            className="
              mt-2
              text-sm
              leading-6
              text-text-muted
            "
          >
            {error || "User not found."}
          </p>

          <Link
            to="/admin/users"
            className="dashboard-action dashboard-action--secondary
              group
              mt-6
              inline-flex
              items-center
              gap-2
              rounded-xl
              border border-border
              bg-white
              px-5
              py-3
              text-sm
              font-medium
              text-text-body
              transition-all
              duration-200
              hover:border-border-strong
              hover:bg-surface-soft
              hover:text-text-primary
            "
          >
            <ArrowLeft
              size={16}
              className="
                transition-transform
                duration-200
                group-hover:-translate-x-1
              "
            />

            Back to Users
          </Link>

        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div
      className="
        mx-auto
        max-w-(--page-data)
      "
    >

      <BackLink to="/admin/users">Accounts</BackLink>
      <PageHeader
        title={user.name || "Unnamed user"}
                actions={user.role !== "admin" && <button type="button" onClick={toggleUserStatus} disabled={updatingStatus}
          className={`dashboard-action dashboard-action--secondary ${user.isActive ? "text-red-700" : "text-emerald-700"}`}>
          {updatingStatus ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : user.isActive ? <XCircle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
          {updatingStatus ? "Updating…" : user.isActive ? "Deactivate" : "Activate"}
        </button>}
      >
        <div className="dash-badges">
          <RoleBadge role={user.role} isOwner={user.isOwner} />
          <StatusBadge isActive={user.isActive} />
        </div>
      </PageHeader>

      <Stats facts items={[
        { label: "Email", value: user.email || "—" },
        { label: "Username", value: user.username ? `@${user.username}` : "—" },
        { label: "Joined", value: formatDateTime(user.createdAt) },
        { label: "Last updated", value: formatDateTime(user.updatedAt) },
      ]} />

      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-red-700">
        <span>{error}</span>
        <button type="button" onClick={loadUser} className="font-medium underline underline-offset-4">Try again</button>
      </div>}


      {user.role === "client" && (
      <Stats items={[
          { label: "Orders", value: orderStats.total },
          { label: "Completed", value: orderStats.completed },
          { label: "Pending", value: orderStats.pending },
          { label: "Total spent", value: `₹${orderStats.totalSpent.toLocaleString("en-IN")}` },
        ]} />
      )}

      {user.role === "client" && <ClientServiceAccessPanel key={user._id} user={user} onSaved={setUser} />}

      {user.role !== "client" && <HubAccessPanel key={user._id} user={user} onSaved={setUser} />}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
      {user.role === "client" && (
        <form onSubmit={handlePaymentPermissionSave} className="dash-section">
          <h2 className="text-base font-semibold text-text-primary">Payment terms</h2>
          <label className="mt-4 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={monthEndAllowed}
              onChange={(event) => setMonthEndAllowed(event.target.checked)}
              disabled={savingPaymentPermission}
              className="dash-check mt-0.5"
            />
            <span>
              <span className="block text-sm font-medium text-text-primary">Allow pay at month end</span>
              <span className="mt-1 block text-xs leading-5 text-text-muted">Applies to new orders only.</span>
            </span>
          </label>
          <button type="submit" disabled={savingPaymentPermission || monthEndAllowed === (user.allowMonthEndPayment === true)}
            className="dashboard-action dashboard-action--primary mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50">
            {savingPaymentPermission ? "Saving..." : "Save"}
          </button>
        </form>
      )}

      <form
        onSubmit={handleResetPassword}
        className="dash-section"
      >
        <h2 className="text-base font-semibold text-text-primary">Reset password</h2>
        <p className="mt-1 text-sm text-text-muted">The current password is not needed.</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <input
              type={showNewPassword ? "text" : "password"}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={8}
              required
              autoComplete="new-password"
              aria-label="New password"
              placeholder="New password (at least 8 characters)"
              className="w-full rounded-xl border border-border bg-surface-soft px-4 py-3 pr-12 text-sm outline-none transition focus:border-zinc-400 focus:bg-white focus:ring-2 focus:ring-zinc-900/5"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword((visible) => !visible)}
              aria-label={showNewPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-3 flex items-center text-text-subtle hover:text-text-secondary"
            >
              {showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <button
            type="submit"
            disabled={resettingPassword || newPassword.length < 8}
            className="dashboard-action dashboard-action--primary inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resettingPassword && <Loader2 size={16} className="animate-spin" />}
            {resettingPassword ? "Resetting..." : "Reset password"}
          </button>
        </div>
      </form>
      </div>



      {/* =====================================================
          ORDERS
      ====================================================== */}

      {user.role === "client" && (
      <section id="user-orders" className="dash-section mt-6 scroll-mt-20">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-text-primary">Orders</h2>
          <span className="text-sm text-text-muted">{orders.length}</span>
        </div>

        {/* Orders Loading */}

        {ordersLoading ? (
          <div
            className="
              flex
              min-h-[220px]
              items-center
              justify-center
            "
          >
            <div
              className="
                flex
                items-center
                gap-3
                text-sm
                text-text-subtle
              "
            >
              <Loader2
                size={18}
                className="animate-spin"
              />

              Loading orders...
            </div>
          </div>
        ) : ordersError ? (
          <div
            className="
              mt-6
              rounded-xl
              border border-danger-border
              bg-danger-bg
              p-5
            "
          >
            <p className="text-sm text-danger">
              {ordersError}
            </p>

            <button
              type="button"
              onClick={
                loadOrders
              }
              className="
                mt-3
                text-sm
                font-medium
                text-danger
                underline
                underline-offset-4
              "
            >
              Try again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <EmptyOrders />
        ) : (
          <>
          <div
            className="
              mt-6
              overflow-hidden
              rounded-xl
              border border-border
            "
          >

            {/* Desktop */}

            <div className="hidden md:block">

              <div
                className="
                  grid
                  grid-cols-[1.4fr_1.5fr_0.9fr_0.9fr_70px]
                  border-b
                  border-border
                  bg-surface-soft
                  px-5
                  py-3
                  text-xs
                  font-medium
                  text-text-muted
                "
              >
                <span>Order</span>
                <span>Service</span>
                <span>Amount</span>
                <span>Status</span>
                <span />
              </div>

              {pagedOrders.pageItems.map(
                (order) => (
                  <AdminOrderRow
                    key={order._id}
                    order={order}
                  />
                )
              )}

            </div>

            {/* Mobile */}

            <div
              className="
                divide-y
                divide-zinc-100
                md:hidden
              "
            >
              {pagedOrders.pageItems.map(
                (order) => (
                  <AdminOrderMobileCard
                    key={order._id}
                    order={order}
                  />
                )
              )}
            </div>

          </div>
          <Pagination paged={pagedOrders} label="orders" onPage={() => showPage("user-orders")} />
          </>
        )}

      </section>
      )}
    </div>
  );
};

/* =========================================================
   DESKTOP ORDER ROW
========================================================= */

const AdminOrderRow = ({
  order,
}) => {
  const serviceName =
    order.serviceSnapshot?.name ||
    order.service?.name ||
    "Service";

  return (
    <div
      className="
        group
        grid
        grid-cols-[1.4fr_1.5fr_0.9fr_0.9fr_70px]
        items-center
        border-b
        border-zinc-100
        px-5
        py-4
        last:border-b-0
        transition
        duration-200
        hover:bg-surface-soft
      "
    >

      <div>

        <p
          className="
            text-sm
            font-medium
            text-text-primary
          "
        >
          {order.orderNumber}
        </p>

        <p className="mt-1 text-xs text-text-subtle">
          {formatDate(
            order.createdAt
          )}
        </p>

      </div>

      <p
        className="
          truncate
          pr-4
          text-sm
          text-text-body
        "
      >
        {serviceName}
      </p>

      <p
        className="
          text-sm
          font-medium
          text-text-primary
        "
      >
        ₹
        {Number(
          order.amount || 0
        ).toLocaleString(
          "en-IN"
        )}
      </p>

      <div>
        <OrderStatusBadge
          status={
            order.orderStatus
          }
        />
      </div>

      <Link
        to={`/admin/orders/${order._id}`}
        className="button-action button-action--icon
          flex h-9 w-9
          items-center justify-center
          justify-self-end
          rounded-lg
          border border-border
          bg-white
          text-text-subtle
          transition-all
          duration-200
          hover:border-zinc-900
          hover:bg-zinc-900
          hover:text-white
        "
        aria-label={`View ${order.orderNumber}`}
      >
        <ChevronRight size={16} />
      </Link>

    </div>
  );
};

/* =========================================================
   MOBILE ORDER CARD
========================================================= */

const AdminOrderMobileCard = ({
  order,
}) => {
  const serviceName =
    order.serviceSnapshot?.name ||
    order.service?.name ||
    "Service";

  return (
    <div className="p-5">

      <div
        className="
          flex
          items-start
          justify-between
          gap-4
        "
      >

        <div>

          <p
            className="
              text-sm
              font-medium
              text-text-primary
            "
          >
            {order.orderNumber}
          </p>

          <p className="mt-1 text-xs text-text-subtle">
            {formatDate(
              order.createdAt
            )}
          </p>

        </div>

        <OrderStatusBadge
          status={
            order.orderStatus
          }
        />

      </div>

      <div
        className="
          mt-4
          grid
          grid-cols-2
          gap-4
          border-t
          border-zinc-100
          pt-4
        "
      >

        <div>

          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Service
          </p>

          <p
            className="
              mt-1
              truncate
              text-sm
              text-text-body
            "
          >
            {serviceName}
          </p>

        </div>

        <div>

          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Amount
          </p>

          <p
            className="
              mt-1
              text-sm
              font-medium
              text-text-primary
            "
          >
            ₹
            {Number(
              order.amount || 0
            ).toLocaleString(
              "en-IN"
            )}
          </p>

        </div>

        <div>

          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Payment
          </p>

          <p className="mt-1 text-sm text-text-body">
            {formatStatus(
              order.paymentMethod
            )}
          </p>

        </div>

        <div>

          <p
            className="
              text-xs
              font-medium
              text-text-muted
            "
          >
            Payment status
          </p>

          <p className="mt-1 text-sm text-text-body">
            {formatStatus(
              order.paymentStatus
            )}
          </p>

        </div>

      </div>

      <Link
        to={`/admin/orders/${order._id}`}
        className="dashboard-action dashboard-action--primary
          group
          mt-5
          flex
          w-full
          items-center
          justify-center
          gap-2
          rounded-xl
          border border-border
          bg-white
          py-3
          text-sm
          font-medium
          text-text-body
          transition-all
          duration-200
          hover:border-zinc-900
          hover:bg-zinc-900
          hover:text-white
        "
      >
        View order

        <ChevronRight
          size={16}
          className="
            transition-transform
            duration-200
            group-hover:translate-x-0.5
          "
        />
      </Link>

    </div>
  );
};

/* =========================================================
   ROLE BADGE
========================================================= */



/* =========================================================
   USER STATUS BADGE
========================================================= */

const StatusBadge = ({
  isActive,
}) => {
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
        ${
          isActive
            ? `
              border-emerald-200
              bg-emerald-50
              text-emerald-700
            `
            : `
              border-danger-border
              bg-danger-bg
              text-danger
            `
        }
      `}
    >
      <span
        className={`
          h-1.5
          w-1.5
          rounded-full
          ${
            isActive
              ? "bg-emerald-500"
              : "bg-red-500"
          }
        `}
      />

      {isActive
        ? "Active"
        : "Inactive"}
    </span>
  );
};

/* =========================================================
   EMPTY ORDERS
========================================================= */

const EmptyOrders = () => {
  return (
    <div
      className="
        mt-6
        flex
        min-h-[220px]
        flex-col
        items-center
        justify-center
        rounded-xl
        border border-border
        bg-surface-soft
        px-6
        text-center
      "
    >
      <div
        className="
          flex h-12 w-12
          items-center justify-center
          rounded-xl
          border border-border
          bg-white
          text-text-subtle
        "
      >
        <Package className="icon-accent-blue"
          size={22}
          strokeWidth={1.6}
        />
      </div>

      <p
        className="
          mt-4
          text-sm
          font-medium
          text-zinc-800
        "
      >
        No orders yet
      </p>

      <p
        className="
          mt-1
          text-sm
          text-text-subtle
        "
      >
        Orders placed by this user
        will appear here.
      </p>
    </div>
  );
};

/* =========================================================
   HELPERS
========================================================= */

const formatStatus = (
  status
) => {
  if (status === "month_end") return "Pay on Month-End";
  if (!status) {
    return "Unknown";
  }

  return String(status)
    .replace(
      /_/g,
      " "
    )
    .replace(
      /\b\w/g,
      (letter) =>
        letter.toUpperCase()
    );
};

const formatDate = (
  date
) => {
  if (!date) {
    return "—";
  }

  return new Date(
    date
  ).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );
};

const formatDateTime = (
  date
) => {
  if (!date) {
    return "—";
  }

  return new Date(
    date
  ).toLocaleString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );
};

export default AdminUserDetails;