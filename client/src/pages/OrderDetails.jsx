import OrderProgress from "../components/dash/OrderProgress";
import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import PaymentStatusBadge from "../components/PaymentStatusBadge";
import ClientPaymentPinSection from "../components/ClientPaymentPinSection";
import { useAuth } from "../context/authSessionContext";
import StatusBadge from "../components/OrderStatusBadge";
import ClientOrderStatus from "../components/ClientOrderStatus";
import { hasProjectDetails } from "../utils/orderResources";
import { useCallback, useId } from "react";

import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";

import {
  ArrowLeft,
  ExternalLink,
  MessageSquare,
  Package,
  Phone,
  RotateCcw,
} from "lucide-react";
import { SUPPORT_PHONE, supportTel } from "../utils/support";

import { Link, useParams } from "react-router-dom";

import orderService from "../services/orderService";

import OrderItemsOverview from "../components/OrderItemsOverview";
import OrderMessages from "../components/OrderMessages";
import "./order-details.css";
import "./client-home.css";
import RetryOnlinePayment from "../components/RetryOnlinePayment";
import AdCreditBreakdown from "../components/AdCreditBreakdown";
import { toast } from "sonner";
import { BackLink, RecordLoading, Section, Tabs } from "../components/dash";
import { tabPanelProps, useTabParam } from "../components/dash/tabs";
import { waitingReview as countWaitingReview } from "../utils/orderReview";

const ORDER_TAB_KEYS = ["overview", "deliverables", "messages", "billing"];
const PAYMENT_METHOD_LABEL = { month_end: "Pay at month end", online: "Pay online", cheque: "Cheque", cod: "Cash on delivery" };



const OrderDetails = () => {
  const { id } = useParams();
  return <OrderDetailsContent key={id} id={id} />;
};

const OrderDetailsContent = ({ id }) => {
  const { user } = useAuth();



  const readOrder = useCallback(async () => (await orderService.getOrderById(id)).order || null, [id]);
  const { data: order, setData: setOrder, loading, error, reload } = useAsyncResource(readOrder, { errorMessage: "Unable to load order details." });
  useCollectionPaymentRefresh(order ? [order] : [], reload);
  useOrderStatusRefresh(reload);
  const tabsId = useId();
  const [tab, setTab] = useTabParam(ORDER_TAB_KEYS);

  // ---------------------------------------------------------
  // Loading
  // ---------------------------------------------------------

  if (loading) {
    return <RecordLoading back="/dashboard/orders" backLabel="Orders" width="read" />;
  }

  // ---------------------------------------------------------
  // Error
  // ---------------------------------------------------------

  if (error || !order) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4 text-center">
        <div>
          <div
            className="
              mx-auto
              flex h-14 w-14
              items-center
              justify-center
              rounded-xl
              border border-danger-border
              bg-danger-bg
            "
          >
            <Package size={22} className="text-red-500" />
          </div>

          <p
            className="
              mt-6
              text-xs
              font-medium
              text-red-400
            "
          >
            Order unavailable
          </p>

          <h1 className="mt-2 text-xl font-medium text-text-primary">
            Unable to load order
          </h1>

          <p className="mt-2 text-sm leading-6 text-text-muted">
            {error || "Order not found."}
          </p>

          <Link
            to="/dashboard/orders"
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
            Back to Orders
          </Link>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // Order Data
  // ---------------------------------------------------------

  /*
   * IMPORTANT:
   * Historical order information should come from
   * serviceSnapshot rather than the current Service document.
   */
  const service = order.serviceSnapshot || {};

  const serviceName = service.name || "Service";
  const serviceCategory = service.category || "";

  const formData =
    order.formData instanceof Map
      ? Object.fromEntries(order.formData)
      : order.formData || {};

  const selectedOption = service.selectedOption || null;

  const quantity = Number(order.quantity || 1);

  const quantityUnit = selectedOption?.unit || service.unit || "";

  // ---------------------------------------------------------
  // Dynamic form fields
  // ---------------------------------------------------------

  const dynamicFields = order.items?.length
    ? []
    : Object.entries(formData).filter(
        ([key, value]) =>
          value !== null &&
          value !== undefined &&
          !(typeof value === "string" && !value.trim()) &&
          !(Array.isArray(value) && value.length === 0) &&
          !service.repeatableGroups?.some((group) => group.name === key),
      );

  // ---------------------------------------------------------
  // COD State
  // ---------------------------------------------------------

  const isCodOrder = order.paymentMethod === "cod";
  const isChequeOrder = order.paymentMethod === "cheque";
  const hasPinVerification = isCodOrder || isChequeOrder;
  const closedOrder = ["cancelled", "rejected", "failed"].includes(order.orderStatus);
  const waitingReview = user?.role === "client" && !closedOrder ? countWaitingReview(order) : 0;

  const items = order.items || [];
  const title = order.packageSnapshot?.name
    || (items.length > 1 ? `${items[0]?.serviceSnapshot?.name || "Service"} and ${items.length - 1} more` : items[0]?.serviceSnapshot?.name || serviceName);
  const hasBrief = dynamicFields.length > 0 || hasProjectDetails(order.additionalRequirements) ||
    (!items.length && (service.repeatableGroups || []).some((group) => (formData[group.name] || group.items || []).length > 0));
  const hasWork = items.length > 0 || order.serviceProgress;
  const hasHandover = order.orderStatus === "completed" || order.deliveryLink || order.invoice?.url;
  const isClient = user?.role === "client";

  return (
    <div className="od">
      <BackLink to="/dashboard/orders">Orders</BackLink>

      {/* One panel says what the order is, where it stands and the client's next step. */}
      <header className="od-hero">
        <div className="od-hero__top">
          <div className="od-hero__intro">
            <h1 className="od-hero__number"><span data-record-target>{order.orderNumber}</span></h1>
            <p className="od-hero__title">{title}</p>
            <p className="od-hero__meta">Placed {formatDateTime(order.createdAt)}</p>
            <div className="dash-badges od-hero__badges">
              {isClient ? <ClientOrderStatus status={order.orderStatus} payment={order.paymentStatus} />
                : <><StatusBadge status={order.orderStatus} /><PaymentStatusBadge labelled status={order.paymentStatus} /></>}
            </div>
          </div>
          {isClient && <div className="od-hero__actions">
            <Link to={`/dashboard/new-order?repeat=${order._id || order.id}`} className="dashboard-action dashboard-action--secondary">
              <RotateCcw size={15} aria-hidden="true" />Order again
            </Link>
          </div>}
        </div>
        <NextStep order={order} user={user} onPaid={setOrder} />
        <div className="od-hero__track"><OrderProgress status={order.orderStatus} /></div>
      </header>

      <div className="od-grid">
      <div className="od-layout">
      <ClientPaymentPinSection order={order} user={user} onVerified={(update) => { setOrder((current) => ({ ...current, ...update })); toast.success("Payment marked as Paid."); }} />
      {waitingReview > 0 && tab !== "deliverables" && (
        <div className="od-waiting" role="status">
          <p>{waitingReview === 1 ? "One delivery is waiting for your review." : `${waitingReview} deliveries are waiting for your review.`}</p>
          <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => setTab("deliverables")}>Review {waitingReview === 1 ? "it" : "them"}</button>
        </div>
      )}
      <Tabs id={tabsId} label="Order sections" tabs={[
        { key: "overview", label: "Overview" },
        { key: "deliverables", label: "Deliverables", count: waitingReview || undefined },
        { key: "messages", label: "Messages" },
        { key: "billing", label: "Billing" },
      ]} value={tab} onChange={setTab} />

      <div {...tabPanelProps(tabsId, "overview", tab)} className="od-panel">
      {order.packageSnapshot && (
        <Section title={order.packageSnapshot.name} note="Package">
          <div className="divide-y divide-zinc-100">
            {(order.packageSnapshot.services || []).map((entry) => (
              <div key={String(entry.serviceId)} className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="text-text-secondary">{entry.serviceSnapshot?.name || "Included service"}</span>
                <span className="text-text-muted">×{entry.quantity}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {items.length > 0 && <OrderItemsOverview order={order} part="brief" />}

      {!items.length && (
        <Section title={serviceName} note={[serviceCategory, `${quantity}${quantityUnit ? ` ${quantityUnit}` : ""}`, selectedOption?.name].filter(Boolean).join(" · ")}>
          {selectedOption?.description && <p className="text-sm text-text-body">{selectedOption.description}</p>}
        </Section>
      )}

      {hasBrief && (
        <Section title="Your brief" note="What you told us when you placed the order">
          {dynamicFields.length > 0 && (
            <dl className="od-fields">
              {dynamicFields.map(([key, value]) => <DetailField key={key} label={formatLabel(key)} value={formatDynamicValue(value)} />)}
            </dl>
          )}
          {!items.length && (service.repeatableGroups || []).map((group) => {
            const entries = formData[group.name] || group.items || [];
            if (!Array.isArray(entries) || entries.length === 0) return null;
            return <RepeatableConfigurationDetails key={group.name} group={group} entries={entries} />;
          })}
          {hasProjectDetails(order.additionalRequirements) && (
            <dl className="od-fields"><DetailField label="Additional requirements" value={order.additionalRequirements} fullWidth /></dl>
          )}
        </Section>
      )}
      </div>

      <div {...tabPanelProps(tabsId, "deliverables", tab)} className="od-panel">
      {hasWork && (
        <OrderItemsOverview order={order} part="delivery" onDeliverableReview={async (itemId, key, review) => {
          const data = await orderService.reviewDeliverable(order._id, itemId, key, review);
          setOrder(data.order);
          toast.success(data.message);
        }} />
      )}

      {/* An order reopened for changes keeps the delivery and invoice it already had. */}
      {hasHandover && (
        <Section title="Delivery and invoice" note={order.orderStatus === "completed" ? "Completed order" : "Reopened for changes"}>
          <div className="od-handover">
            <ClientOrderResource title="Delivery" name="Open delivery" url={order.deliveryLink} />
            <ClientOrderResource title="Invoice" name={order.invoice?.name || "Open invoice"} url={order.invoice?.url} />
          </div>
        </Section>
      )}

      {!hasWork && !hasHandover && (
        <p className="od-empty">Nothing is delivered yet. Deliveries show up here as the team finishes them.</p>
      )}
      </div>

      <div {...tabPanelProps(tabsId, "messages", tab)} className="od-panel">
        <OrderMessages orderId={order._id} load={orderService.getMessages} send={orderService.sendMessage} audience="client" />
      </div>

      <div {...tabPanelProps(tabsId, "billing", tab)} className="od-panel">
        <Section title="Payment">
          <div className="od-total">
            <span className="od-total__label">Total</span>
            <span className="od-total__value hub-figure-m">{formatCurrency(order.amount)}</span>
          </div>
          <AdCreditBreakdown order={order} />
          {order.paymentMethod === "month_end" && !["paid", "collected"].includes(order.paymentStatus) && (
            <p className="mb-4 text-xs leading-5 text-text-muted">Payment is due at the end of the month and remains pending until receipt is confirmed.</p>
          )}
          <InfoRow label="Method" value={PAYMENT_METHOD_LABEL[order.paymentMethod] || "Cash on delivery"} />
          {isChequeOrder && <InfoRow label="Cheque type" value={order.chequeType === "with_gst" ? "With GST" : "Direct collection"} />}
          {order.couponSnapshot && (
            <>
              <InfoRow label="Original subtotal" value={formatCurrency(order.originalSubtotal)} />
              <InfoRow label={`Coupon (${order.couponSnapshot.code})`} value={`−${formatCurrency(order.discountTotal)}`} />
              {order.couponSnapshots?.length > 1 && order.couponSnapshots.map(coupon => <InfoRow key={coupon.code} label={`${coupon.code}: ${coupon.serviceBreakdown.filter(line => line.discountAmount > 0).map(line => line.optionBreakdown?.length ? `${line.serviceName} (${line.optionBreakdown.map(option => option.label).join(", ")})` : line.serviceName).join("; ")}`} value={`-${formatCurrency(coupon.discountTotal)}`} />)}
            </>
          )}
          <InfoRow label={order.couponSnapshot ? "Taxable subtotal" : "Subtotal"} value={formatCurrency(order.subtotal)} />
          <InfoRow label={`GST (${Number(order.gstRate || 0)}%)`} value={formatCurrency(order.gstAmount)} />
          <InfoRow label="Payment status" value={<PaymentStatus status={order.paymentStatus} codPinStatus={order.codPinStatus} paymentMethod={order.paymentMethod} />} />
          {hasPinVerification && order.codCollectedAt && <InfoRow label="Collected on" value={formatDateTime(order.codCollectedAt)} />}
        </Section>
      </div>
      </div>

      <OrderSide order={order} onTab={setTab} />
      </div>
    </div>
  );
};

/* =========================================================
   BESIDE THE TABS
   The bill in short, and who to ask. The Billing tab keeps the full breakdown.
========================================================= */

const OrderSide = ({ order, onTab }) => {
  const items = order.items || [];
  const lines = order.packageSnapshot
    ? [{ key: "package", name: order.packageSnapshot.name, amount: order.originalSubtotal || order.subtotalBeforeAdCredit || order.subtotal }]
    : items.length
      ? items.map((item, index) => ({ key: item._id || index, name: item.serviceSnapshot?.name || "Service", amount: item.amount }))
      : [{ key: "service", name: order.serviceSnapshot?.name || "Service", amount: order.originalSubtotal || order.subtotal }];
  const paid = ["paid", "collected"].includes(order.paymentStatus);
  const closed = ["cancelled", "rejected"].includes(order.orderStatus);
  return (
    <aside className="od-side" aria-label="Order summary">
      <section className="od-sum" aria-labelledby="od-sum-title">
        <h2 id="od-sum-title" className="od-sum__title">Order summary</h2>
        <ul className="od-sum__lines">
          {lines.map((line) => <li key={line.key}><span>{line.name}</span><span>{formatCurrency(line.amount)}</span></li>)}
        </ul>
        <dl className="od-sum__rows">
          {Number(order.discountTotal) > 0 && <div><dt>Coupon{order.couponSnapshot?.code ? ` ${order.couponSnapshot.code}` : ""}</dt><dd>−{formatCurrency(order.discountTotal)}</dd></div>}
          {Number(order.adCreditTotal) > 0 && <div><dt>Ad credit</dt><dd>−{formatCurrency(order.adCreditTotal)}</dd></div>}
          <div><dt>Subtotal</dt><dd>{formatCurrency(order.subtotal)}</dd></div>
          <div><dt>GST ({Number(order.gstRate || 0)}%)</dt><dd>{formatCurrency(order.gstAmount)}</dd></div>
          <div className="od-sum__total"><dt>Total</dt><dd>{formatCurrency(order.amount)}</dd></div>
        </dl>
        <p className="od-sum__pay">
          <span>{PAYMENT_METHOD_LABEL[order.paymentMethod] || "Cash on delivery"}</span>
          <span data-tone={paid ? "done" : closed ? undefined : "due"}>{paid ? "Paid" : closed ? "Not charged" : "Not paid yet"}</span>
        </p>
        <button type="button" className="od-sum__more" onClick={() => onTab("billing")}>See the full bill</button>
      </section>

      <section className="ch-help" aria-labelledby="od-help-title">
        <h2 id="od-help-title" className="ch-help__title">Questions about this order?</h2>
        <p className="ch-help__text">Send the team a message here, or call us.</p>
        <div className="od-help__actions">
          <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => onTab("messages")}><MessageSquare size={15} aria-hidden="true" />Send a message</button>
          <a href={supportTel} className="dashboard-action dashboard-action--secondary ch-help__call"><Phone size={15} aria-hidden="true" />{SUPPORT_PHONE}</a>
        </div>
      </section>
    </aside>
  );
};

/* =========================================================
   WHAT HAPPENS NEXT
   One plain sentence for where the order is, and the client's one step if there is one.
========================================================= */

const NEXT = {
  pending: "We have your order. Our team will confirm it and get started.",
  processing: "Our team is working on it. The delivery shows up here when it's ready.",
  confirmed: "Your order is confirmed. Our team starts work on it next.",
  in_progress: "Our team is working on it. The delivery shows up here when it's ready.",
  on_hold: "Your order is on hold. The team may need something from you: check Messages.",
  completed: "Your order is delivered.",
  delivered: "Your order is delivered.",
  cancelled: "This order was cancelled.",
  rejected: "This order was declined. Messages says why, if the team added a note.",
};

const NextStep = ({ order, user, onPaid }) => {
  const status = String(order.orderStatus || "pending").toLowerCase();
  const closed = ["cancelled", "rejected"].includes(status);
  const paid = ["paid", "collected"].includes(order.paymentStatus);
  const amount = formatCurrency(order.amount);
  const isClient = user?.role === "client";
  const payOnline = isClient && !closed && !paid && order.paymentMethod === "online";
  const payment = closed || paid ? null
    : order.paymentMethod === "online" ? `${amount} is still to pay online.`
      : order.paymentMethod === "month_end" ? `${amount} is due at the end of the month.`
        : `${amount} is collected by our team ${order.paymentMethod === "cheque" ? "by cheque" : "in cash"}. They give you a PIN to confirm it here.`;
  const delivered = ["completed", "delivered"].includes(status) && order.deliveryLink;
  return <section aria-labelledby="next-step-title" className="od-next-step">
    <h2 id="next-step-title" className="od-next-step__label">What happens next</h2>
    <p className="od-next-step__line">{NEXT[status] || NEXT.pending}</p>
    {payment && <p className="od-next-step__pay">{payment}</p>}
    {(payOnline || delivered) && <div className="od-next-step__actions">
      {payOnline && <RetryOnlinePayment order={order} onPaid={onPaid} label={`Pay ${amount} now`} className="" />}
      {delivered && <a href={order.deliveryLink} target="_blank" rel="noopener noreferrer" className="dashboard-action dashboard-action--primary">
        Open delivery<ExternalLink size={15} aria-hidden="true" /></a>}
    </div>}
    <p className="od-next-step__time">Last updated {formatDateTime(order.updatedAt)}</p>
  </section>;
};


const ClientOrderResource = ({ title, name, url }) => (
  <div className="od-resource">
    <p className="od-resource__title">{title}</p>
    {url ? (
      <a href={url} target="_blank" rel="noopener noreferrer" className="dashboard-action dashboard-action--secondary">
        {name}<ExternalLink size={14} aria-hidden="true" />
      </a>
    ) : (
      <p className="od-resource__none">{title === "Delivery" ? "Not shared yet." : "Not ready yet."}</p>
    )}
  </div>
);

const RepeatableConfigurationDetails = ({ group, entries }) => (
  <section className="mt-7 space-y-4">
    <h3 className="text-sm font-semibold text-text-primary">
      {group.label || group.name} configurations
    </h3>
    {entries.map((entry, index) => {
      const snapshotItem = group.items?.[index] || {};
      const pricingSnapshots =
        snapshotItem.pricingSnapshots instanceof Map
          ? Object.fromEntries(snapshotItem.pricingSnapshots)
          : snapshotItem.pricingSnapshots || {};
      const fields =
        entry?.fields && typeof entry.fields === "object"
          ? entry.fields
          : entry || {};
      const displayFields = Object.entries(fields)
        .map(([fieldName, value]) => ({
          label: formatLabel(fieldName),
          value,
        }))
        .filter(
          ({ value }) =>
            value !== undefined &&
            value !== null &&
            value !== "" &&
            !(Array.isArray(value) && value.length === 0),
        );

      return (
        <article
          key={`${group.name}-${index}`}
          className="rounded-xl border border-border bg-surface-soft p-4"
        >
          <h4 className="text-sm font-medium text-zinc-800">
            {group.label || "Item"} {index + 1}
          </h4>
          {Object.entries(pricingSnapshots).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(pricingSnapshots).map(([name, option]) => (
                <span
                  key={name}
                  className="rounded-lg border border-border bg-white px-3 py-1.5 text-xs text-text-body"
                >
                  {formatLabel(name)}: {option?.name || "Selected"}
                </span>
              ))}
            </div>
          )}
          {displayFields.length > 0 && (
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {displayFields.map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-text-muted">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-sm text-text-secondary">
                    {formatDynamicValue(value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </article>
      );
    })}
  </section>
);

/* =========================================================
   INFORMATION CARD
========================================================= */



/* =========================================================
   INFORMATION ROW
========================================================= */

const InfoRow = ({ label, value }) => {
  return (
    <div
      className="
        group/row
        flex
        flex-col
        gap-2
        border-b
        border-zinc-100
        py-3.5
        sm:flex-row
        sm:items-center
        sm:justify-between
        sm:gap-5
        last:border-b-0
      "
    >
      <span
        className="
          text-sm
          text-text-muted
          transition
          duration-200
          group-hover/row:text-text-secondary
        "
      >
        {label}
      </span>

      <span className="text-left text-sm text-text-secondary sm:text-right">
        {value}
      </span>
    </div>
  );
};

/* =========================================================
   DETAIL FIELD
========================================================= */

const DetailField = ({ label, value, fullWidth = false }) => (
  <div className={fullWidth ? "od-field od-field--wide" : "od-field"}>
    <dt>{label}</dt>
    <dd>{value || "—"}</dd>
  </div>
);

/* =========================================================
   STATUS BADGE
========================================================= */

/* =========================================================
   PAYMENT STATUS
========================================================= */

const PaymentStatus = ({ status }) => {
  const normalizedStatus = status || "unknown";

  const successful =
    ["paid", "collected", "completed", "success", "successful"].includes(
      normalizedStatus,
    );

  return <PaymentStatusBadge status={successful ? "paid" : normalizedStatus} />;
};

/* =========================================================
   DYNAMIC VALUE FORMATTER
========================================================= */

const formatDynamicValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  // Arrays
  if (Array.isArray(value)) {
    return value.map((item) => formatDynamicValue(item)).join(", ");
  }

  // Objects
  if (typeof value === "object") {
    return (
      <pre className="whitespace-pre-wrap font-sans text-sm leading-6 text-text-body">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  const stringValue = String(value);

  // URL
  if (/^https?:\/\//i.test(stringValue)) {
    return (
      <a
        href={stringValue}
        target="_blank"
        rel="noopener noreferrer"
        className="
          inline-flex
          max-w-full
          items-start
          gap-1.5
          break-all
          text-text-secondary
          underline
          decoration-zinc-300
          underline-offset-4
          transition
          hover:text-text-primary
          hover:decoration-zinc-500
        "
      >
        <span>{stringValue}</span>

        <ExternalLink size={13} className="mt-1 shrink-0" />
      </a>
    );
  }

  return formatDisplayValue(stringValue);
};

/* =========================================================
   DISPLAY VALUE
========================================================= */

const formatDisplayValue = (value) => {
  if (!value) return "—";

  return value
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/^\s*\w/, (letter) => letter.toUpperCase());
};

/* =========================================================
   LABEL FORMATTER
========================================================= */

const formatLabel = (value) => {
  if (!value) return "";

  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .toLowerCase()
    .replace(/^\s*\w/, (letter) => letter.toUpperCase())
    .trim();
};

/* =========================================================
   DATE
========================================================= */

/* =========================================================
   DATE + TIME
========================================================= */

const formatDateTime = (date) => {
  if (!date) {
    return "—";
  }

  return new Date(date).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatCurrency = (amount) => {
  return `₹${Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
};

export default OrderDetails;
