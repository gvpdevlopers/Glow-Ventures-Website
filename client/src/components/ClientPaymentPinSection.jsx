import { KeyRound } from "lucide-react";
import PaymentPinForm from "./PaymentPinForm";
import { canUseOrderPaymentPin } from "../utils/paymentPin";

export default function ClientPaymentPinSection({ order, user, onVerified }) {
  if (user?.role !== "client" || !["cod", "cheque"].includes(order?.paymentMethod)) return null;
  // Once paid, the page header and the payment card already say so.
  if (["paid", "collected"].includes(order.paymentStatus)) return null;
  const active = canUseOrderPaymentPin(order, user);
  return <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-5 sm:p-6" aria-label="Payment collection confirmation">
    <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900"><KeyRound size={18} className="text-zinc-500" aria-hidden="true" />Payment confirmation</h2>
    {active ? <><p className="mt-2 text-sm leading-6 text-zinc-600">After our team collects your {order.paymentMethod === "cheque" ? "cheque" : "cash payment"}, enter the PIN they give you. That marks this order as paid.</p>
        <PaymentPinForm key={`${order._id}:${order.codPinGeneratedAt}`} order={order} onVerified={onVerified} /></>
        : <p className="mt-3 text-sm leading-6 text-zinc-600">{order.orderStatus === "cancelled" ? "This order was cancelled, so there is no payment to confirm." : ["disabled", "locked", "expired"].includes(order.codPinStatus) ? "This PIN no longer works. Ask the team for a new one in Messages." : ["used", "verified"].includes(order.codPinStatus) ? "This PIN has already been used. If the order still shows unpaid, tell the team in Messages." : "Our team gives you a PIN when they collect the payment. Enter it here to confirm."}</p>}
  </section>;
}
