import {
  CheckCircle2,
  ClipboardList,
  ArrowRight,
} from "lucide-react";

import { Link } from "react-router-dom";
import AdCreditBreakdown from "./AdCreditBreakdown";

// forClient: an admin placed the order for this client, so the links open the admin's order screens.
const OrderSuccess = ({ order, forClient = null }) => {
  const orderId = order?._id || order?.id;
  const root = forClient ? "/admin/orders" : "/dashboard/orders";
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
      <div
        className="
          w-full
          rounded-xl
          border border-zinc-200
          bg-white
          p-6
          text-center
          animate-fade-up
          sm:p-10
        "
      >
        <div
          className="
            mx-auto
            flex h-16 w-16
            items-center justify-center
            rounded-full
            bg-zinc-900
            text-white
          "
        >
          <CheckCircle2 size={30} />
        </div>

        <p
          className="
            mt-6
            text-xs
            text-zinc-400
          "
        >
          Order created
        </p>

        <h1 className="mt-2 text-3xl font-medium tracking-tight text-zinc-900">
          Order placed successfully
        </h1>

        <p
          className="
            mx-auto
            mt-3
            max-w-md
            text-sm
            leading-6
            text-zinc-500
          "
        >
          {forClient ? `The order is on ${forClient.name}’s account, and they can follow it from their dashboard.` : "We’ll review the details and start work. You can follow progress on the order page."}
        </p>

        {/* ORDER SUMMARY */}
        <AdCreditBreakdown order={order} />
        <div
          className="
            mt-8
            rounded-xl
            border border-zinc-200
            bg-zinc-50
            p-5
            text-left
          "
        >
          <div
            className="
              flex
              items-center
              justify-between
              gap-4
              border-b border-zinc-200
              pb-4
            "
          >
            <span className="text-sm text-zinc-500">
              Order number
            </span>

            <span className="text-sm font-medium text-zinc-900">
              {order.orderNumber}
            </span>
          </div>

          <div
            className="
              flex
              items-center
              justify-between
              gap-4
              border-b border-zinc-200
              py-4
            "
          >
            <span className="text-sm text-zinc-500">
              Service
            </span>

            <span className="text-right text-sm font-medium text-zinc-900">
              {order.service?.name}
            </span>
          </div>

          <div className="space-y-3 border-b border-zinc-200 py-4">
            <PriceRow label="Subtotal" value={order.subtotal ?? order.amount} />
            <PriceRow label={`GST (${order.gstRate ?? 0}%)`} value={order.gstAmount ?? 0} />
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-zinc-200 py-4">
            <span className="text-sm font-medium text-zinc-700">Final total</span>
            <span className="text-sm font-semibold text-zinc-900">
              ₹{Number(order.amount || 0).toLocaleString("en-IN")}
            </span>
          </div>

          <div
            className="
              flex
              items-center
              justify-between
              gap-4
              pt-4
            "
          >
            <span className="text-sm text-zinc-500">
              Payment
            </span>

            <span className="text-sm font-medium text-zinc-900">
              {order.paymentMethod === "month_end"
                ? "Pay at month end"
                : order.paymentMethod === "online"
                  ? "Online"
                  : order.paymentMethod === "cheque"
                    ? "Cheque"
                    : "Cash"}
            </span>
          </div>
          {order.paymentMethod === "month_end" && (
            <div className="pt-4 text-left text-xs leading-5 text-zinc-500">
              <p>Payment status: {order.paymentStatus === "paid" ? "Payment done" : "Pending"}</p>
              {order.paymentStatus !== "paid" && <p>Payment is due at the end of the month.</p>}
            </div>
          )}
          {order.paymentMethod === "cheque" && (
            <div className="flex items-center justify-between gap-4 pt-4">
              <span className="text-sm text-zinc-500">Cheque type</span>
              <span className="text-sm font-medium text-zinc-900">
                {order.chequeType === "with_gst"
                  ? "With GST"
                  : "Direct collection"}
              </span>
            </div>
          )}
        </div>

        {/* ACTIONS */}
        <div
          className="
            mt-7
            flex
            flex-col
            gap-3
            sm:flex-row
            sm:justify-center
          "
        >
         <Link
  to={orderId ? `${root}/${orderId}` : root}
  className="dashboard-action dashboard-action--primary
    group
    inline-flex
    items-center
    justify-center
    gap-2
    rounded-xl
    border
    border-zinc-900
    bg-zinc-900
    px-5
    py-3
    text-sm
    font-medium
    !text-white
    transition-[transform,background-color,box-shadow]
    duration-(--hub-move)
    ease-out
    hover:bg-zinc-800
    hover:!text-white
  "
>
  <span className="!text-white">
    View order
  </span>

  <ArrowRight
    size={16}
    className="
      !text-white
      transition-transform
      duration-(--hub-move)
      ease-out
      group-hover:translate-x-0.5
    "
  />
</Link>

          <Link
            to={root}
            className="dashboard-action dashboard-action--secondary
              inline-flex
              items-center
              justify-center
              gap-2
              rounded-xl
              border border-zinc-200
              bg-white
              px-5
              py-3
              text-sm
              text-zinc-600
              transition-all
              duration-200
              hover:border-zinc-300
              hover:bg-zinc-50
              hover:text-zinc-900
            "
          >
            <ClipboardList size={16} />
            All orders
          </Link>
        </div>
      </div>
    </div>
  );
};

const PriceRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4">
    <span className="text-sm text-zinc-500">{label}</span>
    <span className="text-sm font-medium text-zinc-900">
      ₹{Number(value || 0).toLocaleString("en-IN")}
    </span>
  </div>
);

export default OrderSuccess;
