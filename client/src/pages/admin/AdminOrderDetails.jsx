import OrderProgress from "../../components/dash/OrderProgress";
import OrderPaymentBreakdown from "../../components/OrderPaymentBreakdown";
import { notifyOrderStatusChange } from "../../hooks/useOrderStatusRefresh";
import ConfirmDialog from "../../components/ConfirmDialog";
import OrderArchiveAction from "../../components/OrderArchiveAction";
import useAsyncResource from "../../hooks/useAsyncResource";
import PaymentStatusBadge from "../../components/PaymentStatusBadge";
import StatusBadge from "../../components/OrderStatusBadge";
import { useCallback, useEffect, useId, useMemo, useState } from "react";

import {
  Check,
  CheckCircle2,
  Clipboard,
  CreditCard,
  FileText,
  KeyRound,
  Loader2,
  Package,
  Play,
  User,
  XCircle,
} from "lucide-react";

import { useParams } from "react-router-dom";

import adminOrderService from "../../services/adminOrderService";
import codService from "../../services/codService";
import CustomSelect from "../../components/CustomSelect";
import usePinAssignment from "../../hooks/usePinAssignment";
import PinEmployeeSelect from "../../components/PinEmployeeSelect";
import OrderPaymentPinActions from "../../components/OrderPaymentPinActions";
import { canViewOrderPaymentPin, mergeOrderPaymentRefresh } from "../../utils/paymentPin";
import { useAuth } from "../../context/authSessionContext";
import OrderItemsOverview from "../../components/OrderItemsOverview";
import OrderAdCredit from "../../components/OrderAdCredit";
import OrderActivity from "../../components/OrderActivity";
import OrderMessages from "../../components/OrderMessages";
import DateField from "../../components/dash/DateField";
import { toast } from "sonner";
import { withUndo } from "../../utils/undo";
import { BackLink, PageHeader, RecordLoading, RefreshButton, SaveBar, Stats, Tabs } from "../../components/dash";
import { useSaveStatus } from "../../components/dash/formState";
import { tabPanelProps, useTabParam } from "../../components/dash/tabs";
import { changesAsked } from "../../utils/orderReview";
import "./admin-order.css";
import useLeaveWarning from "../../hooks/useLeaveWarning";

const ORDER_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "in_progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
const ORDER_TABS = [
  { key: "overview", label: "Overview" },
  { key: "deliverables", label: "Deliverables" },
  { key: "payments", label: "Payments" },
  { key: "messages", label: "Messages" },
  { key: "activity", label: "Activity" },
];
const NEXT_STEP = {
  pending: { status: "in_progress", label: "Start order", icon: Play },
  processing: { status: "in_progress", label: "Start order", icon: Play },
  on_hold: { status: "in_progress", label: "Resume order", icon: Play },
  in_progress: { status: "completed", label: "Mark completed", icon: CheckCircle2 },
};
const ORDER_STATUS_LABEL = Object.fromEntries(ORDER_STATUS_OPTIONS.map((option) => [option.value, option.label]));

const AdminOrderDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const staffMode = user?.role === "employee";
  return <AdminOrderDetailsContent key={`${id}:${staffMode}`} id={id} staffMode={staffMode} user={user} />;
};

const AdminOrderDetailsContent = ({ id, staffMode, user }) => {
  const orderBasePath = staffMode ? "/staff/orders" : "/admin/orders";
  const pinAssignment = usePinAssignment(!staffMode);



  const [proposedStatus, setProposedStatus] = useState("");
  const [statusError, setStatusError] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [codLoading, setCodLoading] = useState(false);
  const [progressUpdatingKey, setProgressUpdatingKey] = useState("");


  const [copied, setCopied] = useState(false);
  const [adminNotes, setAdminNotes] = useState("");
  const [deliveryLink, setDeliveryLink] = useState("");
  const [invoiceUrl, setInvoiceUrl] = useState("");
  const [invoiceName, setInvoiceName] = useState("");
  const [assignee, setAssignee] = useState("");
  const [dueDate, setDueDate] = useState("");
  // Bumped after any change on this page so the activity list reloads.
  const [activityVersion, setActivityVersion] = useState(0);
  const bumpActivity = () => setActivityVersion((current) => current + 1);

  /*
  |----------------------------------------------------------------------
  | Load order
  |----------------------------------------------------------------------
  */

  const readOrder = useCallback(async () => {
    const response = await adminOrderService.getAdminOrderById(id, staffMode);
    return response.order || null;
  }, [id, staffMode]);
  const populateOrderForm = useCallback((order) => {
    setAdminNotes(order?.notes || "");
    setDeliveryLink(order?.deliveryLink || "");
    setInvoiceUrl(order?.invoice?.url || "");
    setInvoiceName(order?.invoice?.name || "");
    setAssignee(assigneeIdOf(order));
    setDueDate(dueDateOf(order));
  }, []);
  const { data: order, setData: setOrder, loading, refreshing, error, setError, reload: loadOrder } = useAsyncResource(readOrder,
    { errorMessage: "Unable to load order details.", onSuccess: populateOrderForm });

  useEffect(() => {
    if (order?.codPinStatus !== "active") return;
    let cancelled = false;
    const refreshPayment = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await adminOrderService.getAdminOrderById(id, staffMode);
        if (!cancelled && response.order) setOrder((current) => mergeOrderPaymentRefresh(current, response.order));
      } catch { /* The visible refresh action retains the existing API error feedback. */ }
    };
    const interval = setInterval(refreshPayment, 15000);
    window.addEventListener("focus", refreshPayment);
    return () => { cancelled = true; clearInterval(interval); window.removeEventListener("focus", refreshPayment); };
  }, [id, staffMode, order?.codPinStatus, setOrder]);

  /*
  |----------------------------------------------------------------------
  | Order status
  |----------------------------------------------------------------------
  */

  // The page changes at once and the change is sent when its Undo toast closes (owner decision D3).
  // Reopening a completed order still asks first.
  const handleStatusChange = (value, confirmed = false) => {
    if (!order || value === order.orderStatus) {
      return;
    }

    if (order.orderStatus === "completed" && !confirmed) {
      setProposedStatus(value); setStatusError(""); return;
    }
    const id = order._id;
    const before = order.orderStatus;
    setProposedStatus("");
    setStatusError("");
    setOrder((current) => ({ ...current, orderStatus: value }));
    withUndo({
      key: `order:${id}`,
      message: `${order.orderNumber || "Order"} moved to ${ORDER_STATUS_LABEL[value] || value}.`,
      commit: () => adminOrderService.updateOrderStatus(id, value, staffMode, { expectedStatus: before, confirmCompleted: before === "completed" }),
      undo: () => setOrder((current) => (current?._id === id ? { ...current, orderStatus: before } : current)),
      done: (data) => {
        setOrder((current) => (current?._id === id ? { ...current, ...data?.order } : current));
        notifyOrderStatusChange();
        bumpActivity();
      },
    });
  };

  // The page's sections as tabs (owner decision D5); the summary above them stays in view.
  const tabsId = useId();
  const [tab, setTab] = useTabParam(ORDER_TABS.map((entry) => entry.key));
  // The one step that moves the order on, as the header's main button.
  const nextStep = NEXT_STEP[order?.orderStatus] || null;

  const handleServiceDeliverySave = async (itemId, deliverableKey, changes) => {
    const data = await adminOrderService.updateDeliverable(order._id, itemId, deliverableKey, changes, staffMode);
    setOrder(current => ({ ...current, ...data.order }));
  };

  const handleServiceProgressUpdate = async (itemId, progressUpdate) => {
    if (!order || !itemId) {
      return;
    }

    const progressKey =
      progressUpdate.action === "set_deliverable_status"
        ? `${itemId}:${progressUpdate.deliverableKey}`
        : `${itemId}:${progressUpdate.action}`;

    try {
      setProgressUpdatingKey(progressKey);
      const data = await adminOrderService.updateServiceProgress(
        order._id,
        itemId,
        progressUpdate,
        staffMode,
      );
      setOrder((currentOrder) => ({
        ...currentOrder,
        ...data.order,
      }));
      toast.success(data.message || "Service progress updated.");
    } catch (updateError) {
      console.error("Update service progress error:", updateError);
      toast.error(
        updateError.response?.data?.message ||
          "Unable to update service progress.",
      );
    } finally {
      setProgressUpdatingKey("");
    }
  };

  /*
  |----------------------------------------------------------------------
  | Payment status
  |----------------------------------------------------------------------
  */

  const handlePaymentStatusChange = async (value) => {
    if (!order || value === order.paymentStatus) {
      return;
    }

    /*
     * COD collection must happen through
     * the COD PIN verification flow.
     */

    if (["cod", "cheque"].includes(order.paymentMethod) && ["paid", "collected"].includes(value)) {
      toast.error(
        "Only the owning client can complete cash or cheque payment through PIN verification.",
      );

      return;
    }

    try {
      setPaymentLoading(true);
      setError("");

      const data = await adminOrderService.updatePaymentStatus(
        order._id,
        value,
        staffMode,
      );

      setOrder((currentOrder) => ({
        ...currentOrder,
        ...data.order,
      }));

      bumpActivity();
      toast.success("Payment status updated successfully.");
    } catch (error) {
      console.error("Update payment status error:", error);

      toast.error(
        error.response?.data?.message || "Unable to update payment status.",
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  /*
  |----------------------------------------------------------------------
  | Handoff links and admin notes: one save for all of them
  |----------------------------------------------------------------------
  */

  const [savingEdits, setSavingEdits] = useState(false);
  const [editResult, markEdits] = useSaveStatus();
  const changed = {
    delivery: Boolean(order) && deliveryLink.trim() !== (order.deliveryLink || ""),
    invoice: Boolean(order) && (invoiceUrl.trim() !== (order.invoice?.url || "") || invoiceName.trim() !== (order.invoice?.name || "")),
    notes: Boolean(order) && !staffMode && adminNotes !== (order.notes || ""),
    assignee: Boolean(order) && !staffMode && assignee !== assigneeIdOf(order),
    dueDate: Boolean(order) && !staffMode && dueDate !== dueDateOf(order),
  };
  const dirty = Object.values(changed).some(Boolean);
  // Only admins can assign, so staff don't load the team list.
  const loadTeam = useCallback(async () => (staffMode ? [] : (await adminOrderService.getAssignableStaff()).staff || []), [staffMode]);
  const team = useAsyncResource(loadTeam, { initialData: [], errorMessage: "Unable to load the team." });
  useLeaveWarning(dirty, "You have unsaved changes to this order. Leave without saving?");

  const discardEdits = () => populateOrderForm(order);

  const handleSaveEdits = async () => {
    if (!order || !dirty || savingEdits) return;
    setSavingEdits(true);
    setError("");
    const jobs = [];
    if (changed.delivery) jobs.push(["delivery link", adminOrderService.updateDeliveryLink(order._id, deliveryLink.trim(), staffMode)]);
    if (changed.invoice) jobs.push(["invoice", adminOrderService.updateInvoice(order._id, { url: invoiceUrl.trim(), name: invoiceName.trim() }, staffMode)]);
    if (changed.notes) jobs.push(["notes", adminOrderService.updateAdminNotes(order._id, adminNotes)]);
    if (changed.assignee || changed.dueDate) jobs.push(["assignment", adminOrderService.updateAssignment(order._id, {
      ...(changed.assignee ? { assignedTo: assignee || null } : {}),
      ...(changed.dueDate ? { dueDate: dueDate || null } : {}),
    })]);
    const results = await Promise.allSettled(jobs.map(([, job]) => job));
    const failed = [];
    results.forEach((result, index) => {
      const [name] = jobs[index];
      if (result.status === "rejected") { failed.push(result.reason?.response?.data?.message || `Unable to save the ${name}.`); return; }
      const saved = result.value?.order || {};
      if (name === "notes") {
        const notes = saved.notes !== undefined ? saved.notes : adminNotes;
        setOrder((current) => ({ ...current, notes }));
        setAdminNotes(notes);
      } else if (name === "assignment") {
        setOrder((current) => ({ ...current, assignedTo: saved.assignedTo ?? null, dueDate: saved.dueDate ?? null }));
        setAssignee(assigneeIdOf(saved));
        setDueDate(dueDateOf(saved));
      } else {
        setOrder((current) => ({ ...current, ...saved }));
        if (name === "delivery link") setDeliveryLink(saved.deliveryLink ?? deliveryLink.trim());
        else { setInvoiceUrl(saved.invoice?.url ?? invoiceUrl.trim()); setInvoiceName(saved.invoice?.name ?? invoiceName.trim()); }
      }
    });
    setSavingEdits(false);
    if (failed.length < jobs.length) bumpActivity();
    // The save bar says Saved, or keeps the unsaved edits and says what failed.
    if (failed.length) markEdits("failed", failed.length === 1 ? failed[0] : `${failed.length} changes weren't saved: ${failed.join(" ")}`);
    else markEdits("saved");
  };

  /*
  |----------------------------------------------------------------------
  | COD PIN
  |----------------------------------------------------------------------
  */

  const handleGenerateCodPin = async () => {
    if (!order || codLoading || !pinAssignment.employeeId) {
      return;
    }

    try {
      setCodLoading(true);
      setError("");
      setCopied(false);

      const data = await codService.generateCodPin(order._id, pinAssignment.employeeId);

      setOrder((currentOrder) => ({
        ...currentOrder,

        /*
         * The actual PIN is intentionally only placed
         * into local admin state after generation.
         */
        codPin: data.codPin,

        codPinStatus: data.order?.codPinStatus || "active",
        codPinEmployee: data.order?.codPinEmployee,
        codPinGeneratedAt: data.order?.codPinGeneratedAt,
      }));

      toast.success(
        order.paymentMethod === "cheque"
          ? "Cheque PIN generated successfully."
          : "COD PIN generated successfully.",
      );
    } catch (error) {
      console.error("Generate COD PIN error:", error);

      toast.error(
        error.response?.data?.message ||
          `Unable to generate ${order.paymentMethod === "cheque" ? "cheque" : "COD"} PIN.`,
      );
    } finally {
      setCodLoading(false);
    }
  };

  const copyPin = async () => {
    if (!order?.codPin) {
      return;
    }

    try {
      await navigator.clipboard.writeText(order.codPin);

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch (error) {
      console.error("Copy PIN error:", error);
    }
  };

  const handleDisableCodPin = async () => {
    if (!order || codLoading) return;
    setCodLoading(true);
    try {
      const data = await codService.disableCodPin(order._id);
      setOrder((current) => ({ ...current, ...data.order, codPin: null }));
      setCopied(false);
      toast.success(data.message);
    } catch (failure) {
      toast.error(failure.response?.data?.message || "Unable to disable payment PIN.");
    } finally { setCodLoading(false); }
  };

  /*
  |----------------------------------------------------------------------
  | Derived values
  |----------------------------------------------------------------------
  */

  const clientName =
    order?.client?.name ||
    order?.client?.username ||
    order?.client?.email ||
    "Unknown client";

  const serviceSnapshot = order?.serviceSnapshot || {};

  const formDataEntries = useMemo(() => {
    if (!order?.formData) {
      return [];
    }

    let entries = [];

    if (order.formData instanceof Map) {
      entries = Array.from(order.formData.entries());
    } else if (typeof order.formData === "object") {
      entries = Object.entries(order.formData);
    }

    return entries.filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    );
  }, [order]);

  const hasAdditionalRequirements = Boolean(
    order?.additionalRequirements?.trim(),
  );

  const hasCodPin = Boolean(order?.codPin);

  /*
  |----------------------------------------------------------------------
  | Loading
  |----------------------------------------------------------------------
  */

  if (loading) {
    return <RecordLoading back={orderBasePath} backLabel="Orders" />;
  }

  /*
  |----------------------------------------------------------------------
  | Main render
  |----------------------------------------------------------------------
  */

  return (
    <div className="mx-auto w-full min-w-0 max-w-(--page-data) overflow-x-clip">
      <ConfirmDialog open={Boolean(proposedStatus)} title="Change completed order status?"
        description={`Order ${order.orderNumber || order._id}: Completed to ${proposedStatus.replace(/_/g, " ")}. Payment status, existing deliveries and order information will be retained.`}
        confirmLabel="Change status" error={statusError}
        onCancel={() => { setProposedStatus(""); setStatusError(""); }}
        onConfirm={() => handleStatusChange(proposedStatus, true)} />
      <BackLink to={orderBasePath}>Orders</BackLink>
      <PageHeader record
        title={order?.orderNumber || "Order"}
        actions={<>
          {nextStep && <button type="button" className="dashboard-action dashboard-action--primary" onClick={() => handleStatusChange(nextStep.status)}>
            <nextStep.icon size={15} aria-hidden="true" />{nextStep.label}
          </button>}
          <RefreshButton auto={false} onClick={() => { loadOrder(true); bumpActivity(); }} busy={refreshing || paymentLoading || savingEdits || codLoading} />
          {user?.role === "admin" && <OrderArchiveAction order={order} user={user} onUpdated={() => loadOrder()} iconOnly />}
        </>}
      >
        <div className="dash-badges">
          <StatusBadge status={order?.orderStatus} />
          <PaymentStatusBadge labelled status={order?.paymentStatus} />
          <span className="dash-chip">{formatPaymentMethod(order?.paymentMethod)}</span>
          {order?.archivedAt && <span className="dash-chip">Archived</span>}
        </div>
      </PageHeader>

      {order && <OrderProgress status={order.orderStatus} />}

      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-red-700">
        <span className="flex min-w-0 items-center gap-2"><XCircle size={16} className="shrink-0" aria-hidden="true" />{error}</span>
        <button type="button" onClick={() => loadOrder()} className="font-medium underline underline-offset-4">Try again</button>
      </div>}

      <Stats facts items={[
        { label: "Client", value: clientName },
        { label: "Service", value: serviceSnapshot.name || order?.service?.name || "Service" },
        { label: "Amount", value: formatCurrency(order?.amount) },
        { label: "Due", value: order?.dueDate ? formatDueDate(order.dueDate) : "No due date" },
        { label: "Assigned to", value: order?.assignedTo ? order.assignedTo.name || `@${order.assignedTo.username}` : "Not assigned" },
        { label: "Placed", value: formatDateTime(order?.createdAt) },
      ]} />

      <Tabs id={tabsId} label="Order sections" tabs={ORDER_TABS.map((entry) => entry.key === "deliverables" ? { ...entry, count: changesAsked(order) } : entry)} value={tab} onChange={setTab} />

      <div {...tabPanelProps(tabsId, "overview", tab)} className="min-w-0 space-y-6">
        <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="min-w-0">
          <InfoCard icon={User} eyebrow="Client" title="Client">
            <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-1">
              <DetailItem label="Name" value={clientName} />

              <DetailItem label="Email" value={order?.client?.email} />

              <DetailItem label="Username" value={order?.client?.username} />

              <DetailItem label="Client ID" value={order?.client?._id} mono />
            </div>
          </InfoCard>
        </div>

        {/* Where the order stands, who is on it and when it is due. Payment has its own tab. */}
        <div className="min-w-0">
          <InfoCard title="Status and team" allowOverflow>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <CustomSelect label="Order status"
                  value={order?.orderStatus || "pending"}
                  onChange={handleStatusChange}
                  options={ORDER_STATUS_OPTIONS}
                />
              </div>
            </div>
            {/* Who is on the order and when it is due. Admins set them; staff see them. */}
            <div className="mt-5 grid min-w-0 gap-4 border-t border-zinc-100 pt-5 sm:grid-cols-2">
              {staffMode ? <>
                <DetailItem label="Assigned to" value={order?.assignedTo ? order.assignedTo.name || `@${order.assignedTo.username}` : "Not assigned"} />
                <DetailItem label="Due date" value={order?.dueDate ? formatDueDate(order.dueDate) : "No due date"} />
              </> : <>
                <div className="min-w-0">
                  <CustomSelect label="Assigned to" value={assignee} onChange={setAssignee} disabled={team.loading || Boolean(team.error)}
                    placeholder={team.loading ? "Loading team…" : "Not assigned"}
                    options={[{ value: "", label: "Not assigned" }, ...team.data.map((person) => ({ value: String(person._id), label: person.name || `@${person.username}` })),
                      // Keep a past assignee visible even if they no longer qualify for the list.
                      ...(order?.assignedTo && !team.data.some((person) => String(person._id) === assigneeIdOf(order))
                        ? [{ value: assigneeIdOf(order), label: `${order.assignedTo.name || `@${order.assignedTo.username}`} (no longer on the team list)` }] : [])]} />
                  {team.error && <p role="alert" className="mt-1.5 text-xs text-red-700">{team.error}</p>}
                  {!team.loading && !team.error && !team.data.length && <p className="mt-1.5 text-xs text-text-muted">Staff with Content access appear here.</p>}
                </div>
                <div className="min-w-0">
                  <label htmlFor="order-due-date" className="mb-2 block text-sm font-medium text-text-secondary">Due date</label>
                  <DateField id="order-due-date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} placeholder="No due date"
                    className="h-11 w-full rounded-xl border border-border bg-white px-3.5 text-sm text-text-primary" />
                </div>
              </>}
            </div>
          </InfoCard>
        </div>
        </div>
        {/* =================================================
            ORDER CONFIGURATION
        ================================================== */}

        {!order?.items?.length && (
          <InfoCard
            icon={Package}
            eyebrow="Service"
            title="Order configuration"
          >
            <div
              className="
                grid
                min-w-0
                gap-x-8
                gap-y-5
                sm:grid-cols-2
                lg:grid-cols-3
              "
            >
              <DetailItem
                label="Service"
                value={serviceSnapshot.name || order?.service?.name}
              />

              <DetailItem
                label="Category"
                value={serviceSnapshot.category || order?.service?.category}
              />

              <DetailItem
                label="Pricing type"
                value={formatStatus(serviceSnapshot.pricingType)}
              />

              <DetailItem label="Quantity" value={order?.quantity} />

              <DetailItem label="Unit" value={serviceSnapshot.unit} />

              <DetailItem
                label="Base price"
                value={
                  serviceSnapshot.basePrice !== undefined
                    ? formatCurrency(serviceSnapshot.basePrice)
                    : "—"
                }
              />
            </div>


            {serviceSnapshot.selectedOption && (
              <div
                className="
                  mt-6
                  min-w-0
                  rounded-xl
                  border
                  border-border
                  bg-surface-soft
                  p-5
                "
              >
                <div
                  className="
                    flex
                    min-w-0
                    flex-col
                    gap-3
                    sm:flex-row
                    sm:items-start
                    sm:justify-between
                  "
                >
                  <div className="min-w-0">
                    <p
                      className="
                        text-xs
                        font-medium
                        text-text-muted
                      "
                    >
                      Selected Service Option
                    </p>

                    <p
                      className="
                        mt-1
                        break-words
                        text-sm
                        font-medium
                        text-text-primary
                      "
                    >
                      {serviceSnapshot.selectedOption.name}
                    </p>
                  </div>

                  <p
                    className="
                      shrink-0
                      text-sm
                      font-semibold
                      text-text-primary
                    "
                  >
                    {formatCurrency(serviceSnapshot.selectedOption.price)}
                  </p>
                </div>

                {serviceSnapshot.selectedOption.description && (
                  <p
                    className="
                      mt-3
                      break-words
                      text-xs
                      leading-5
                      text-text-muted
                    "
                  >
                    {serviceSnapshot.selectedOption.description}
                  </p>
                )}
              </div>
            )}
            <OrderAdCredit order={order} staffMode={staffMode} onUpdated={() => loadOrder(true)} />
          </InfoCard>
        )}

        {/* =================================================
            CLIENT SUBMISSION
        ================================================== */}

        {!order?.items?.length && (
          <InfoCard
            icon={Clipboard}
            eyebrow="Client submission"
            title="Submitted information"
          >
            {formDataEntries.length > 0 ? (
              <div
                className="
                  min-w-0
                  divide-y
                  divide-zinc-100
                  overflow-hidden
                  rounded-xl
                  border
                  border-border
                  bg-surface-soft
                "
              >
                {formDataEntries.map(([key, value]) => (
                  <SubmittedField key={key} name={key} value={value} />
                ))}
              </div>
            ) : (
              <EmptySubmittedData />
            )}
          </InfoCard>
        )}

        {order?.items?.length > 0 && (
          <OrderItemsOverview order={order} part="brief" title="What the client ordered" />
        )}

        {/* =================================================
            ADDITIONAL REQUIREMENTS
        ================================================== */}

        {hasAdditionalRequirements && (
          <InfoCard
            icon={FileText}
            eyebrow="Client submission"
            title="Additional requirements"
          >
            <div
              className="
                min-w-0
                rounded-xl
                border
                border-border
                bg-surface-soft
                p-5
              "
            >
              <p
                className="
                  whitespace-pre-wrap
                  break-words
                  text-sm
                  leading-7
                  text-text-body
                "
              >
                {order.additionalRequirements}
              </p>
            </div>
          </InfoCard>
        )}

        {/* =================================================
            ADMIN NOTES
        ================================================== */}

        {!staffMode && (
          <InfoCard icon={FileText} eyebrow="Internal" title="Admin notes">
            <p
              className="
                mb-4
                text-xs
                leading-5
                text-text-subtle
              "
            >
              Not visible to the client.
            </p>

            <textarea
              value={adminNotes}
              onChange={(event) => setAdminNotes(event.target.value)}
              rows={7}
              placeholder="Add internal notes about this order..."
              className="
                block
                w-full
                min-w-0
                resize-y
                rounded-xl
                border
                border-border
                bg-surface-soft
                px-4
                py-3
                text-sm
                leading-6
                text-text-primary
                outline-none
                placeholder:text-text-subtle
                transition
                duration-200
                hover:border-border-strong
                hover:bg-white
                focus:border-zinc-400
                focus:bg-white
                focus:ring-2
                focus:ring-zinc-900/5
              "
            />

            <div
              className="
                mt-4
                flex
                min-w-0
                flex-col
                gap-3
                sm:flex-row
                sm:items-center
                sm:justify-between
              "
            >
              <p className="text-xs text-text-subtle">
                {adminNotes.length} characters
              </p>

            </div>
          </InfoCard>
        )}

      </div>

      <div {...tabPanelProps(tabsId, "deliverables", tab)} className="aod-work min-w-0">
        <div className="aod-work__main min-w-0">
          {(order?.items?.length > 0 || order?.serviceProgress) && (
            <OrderItemsOverview
              order={order}
              part="delivery"
              title="Work by service"
              canManageProgress
              onDeliverySave={handleServiceDeliverySave}
              updatingProgressKey={progressUpdatingKey}
              onProgressUpdate={handleServiceProgressUpdate}
              renderServiceExtras={(item) => order.items?.length > 0 && item.serviceSnapshot?.slug === "ads"
                ? <OrderAdCredit order={order} staffMode={staffMode} onUpdated={() => loadOrder(true)} /> : null}
            />
          )}
        </div>

        <aside className="aod-work__side min-w-0 space-y-4" aria-label="Delivery summary">
          <WorkSummary order={order} />
          <InfoCard
            icon={Package}
            eyebrow="Client handoff"
            title="Delivery and invoice"
          >
            <p className="-mt-2 mb-4 text-xs leading-5 text-text-secondary">Google Drive or another https:// link the client can open.</p>
            <div className="grid min-w-0 gap-5">
              {/* Delivery */}

              <section className="min-w-0">

                <label
                  htmlFor="delivery-link"
                  className="
                    mb-2
                    block
                    text-xs
                    font-medium
                    text-text-body
                  "
                >
                  Delivery link
                </label>

                <input
                  id="delivery-link"
                  type="url"
                  value={deliveryLink}
                  onChange={(event) => setDeliveryLink(event.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="
                    block
                    w-full
                    min-w-0
                    rounded-xl
                    border
                    border-border
                    bg-surface
                    px-4
                    py-3
                    text-sm
                    outline-none
                    focus:border-zinc-400
                  "
                />


                {order?.orderStatus === "completed" && !deliveryLink && (
                  <p className="mt-3 break-words text-xs text-amber-700">
                    Delivery is marked completed, but no link is available yet.
                  </p>
                )}
              </section>

              {/* Invoice */}

              <section
                className="
                  min-w-0
                  border-t
                  border-zinc-100
                  pt-5
                "
              >

                <label
                  htmlFor="invoice-name"
                  className="
                    mb-2
                    block
                    text-xs
                    font-medium
                    text-text-body
                  "
                >
                  Invoice name
                </label>

                <input
                  id="invoice-name"
                  type="text"
                  maxLength={200}
                  value={invoiceName}
                  onChange={(event) => setInvoiceName(event.target.value)}
                  placeholder="Invoice"
                  className="
                    mb-3
                    block
                    w-full
                    min-w-0
                    rounded-xl
                    border
                    border-border
                    bg-surface
                    px-4
                    py-3
                    text-sm
                    outline-none
                    focus:border-zinc-400
                  "
                />

                <label
                  htmlFor="invoice-url"
                  className="
                    mb-2
                    block
                    text-xs
                    font-medium
                    text-text-body
                  "
                >
                  Invoice link
                </label>

                <input
                  id="invoice-url"
                  type="url"
                  value={invoiceUrl}
                  onChange={(event) => setInvoiceUrl(event.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="
                    block
                    w-full
                    min-w-0
                    rounded-xl
                    border
                    border-border
                    bg-surface
                    px-4
                    py-3
                    text-sm
                    outline-none
                    focus:border-zinc-400
                  "
                />


                {order?.orderStatus === "completed" && !invoiceUrl && (
                  <p className="mt-3 break-words text-xs text-amber-700">
                    Invoice is not available yet.
                  </p>
                )}
              </section>
            </div>
          </InfoCard>
        </aside>
      </div>

      <div {...tabPanelProps(tabsId, "payments", tab)} className="min-w-0 space-y-6">
          <InfoCard icon={CreditCard} eyebrow="Payment" title="Payment" allowOverflow>
            <div className="max-w-sm">
              <div className="min-w-0">
                <CustomSelect label="Payment status" disabled={paymentLoading || (["cod", "cheque"].includes(order?.paymentMethod) && ["paid", "collected"].includes(order.paymentStatus))}
                  value={order?.paymentStatus || "pending"}
                  onChange={handlePaymentStatusChange}
                  options={[
                    {
                      value: "pending",
                      label: "Pending",
                    },
                    {
                      value: "processing",
                      label: "Processing",
                    },
                    {
                      value: "paid",
                      label: "Paid",
                    },
                    {
                      value: "failed",
                      label: "Failed",
                    },
                    {
                      value: "collected",
                      label: "Collected",
                    },
                  ].filter((option) => order?.paymentMethod !== "month_end" || option.value !== "collected").map((option) => ({ ...option,
                    disabled: ["cod", "cheque"].includes(order?.paymentMethod) && ["paid", "collected"].includes(option.value),
                  }))}
                />
                {paymentLoading && <LoadingMessage text="Updating payment status..." />}
              </div>
            </div>
            {(order?.paymentMethod === "month_end" || ["cod", "cheque"].includes(order?.paymentMethod)) && <p className="mt-2 text-xs leading-5 text-text-body">
              {order?.paymentMethod === "month_end"
                ? "Due at month end. Mark Paid only after the money arrives."
                : ["paid", "collected"].includes(order?.paymentStatus)
                  ? "Locked: the client confirmed this payment with the PIN, so it can't be changed here."
                  : "Paid and Collected are locked: only the client can verify the PIN, which marks the payment Paid."}
            </p>}
            <div className="mt-5 border-t border-zinc-100 pt-5">
              <OrderPaymentBreakdown order={order} formatCurrency={formatCurrency} />
            </div>
          </InfoCard>
          {staffMode && canViewOrderPaymentPin(order, user) && <InfoCard icon={KeyRound} eyebrow="Payment collection" title="Payment PIN">
            <p className="text-sm text-text-muted">View your assigned PIN and share it with the client after collecting payment. Only the client can verify it.</p>
            <OrderPaymentPinActions order={order} user={user} onUpdated={(update) => setOrder((current) => ({ ...current, ...update, codPin: null }))} />
          </InfoCard>}
          {!staffMode &&
            ["cod", "cheque"].includes(order?.paymentMethod) && (
            <InfoCard
              icon={KeyRound}
              eyebrow={
                order?.paymentMethod === "cheque"
                  ? "Cheque"
                  : "Cash payment"
              }
              title={
                order?.paymentMethod === "cheque"
                  ? "Cheque PIN"
                  : "Payment PIN"
              }
            >
              <div
                className="
                  min-w-0
                  rounded-xl
                  border
                  border-border
                  bg-surface-soft
                  p-4
                "
              >
                <div
                  className="
                    flex
                    min-w-0
                    items-start
                    justify-between
                    gap-4
                  "
                >
                  <div className="min-w-0">
                    <p
                      className="
                        text-xs
                        font-medium
                        text-text-muted
                      "
                    >
                      PIN status
                    </p>

                    <p className="mt-1 break-words text-sm text-text-secondary">
                      {formatCodPinStatus(order?.codPinStatus)}
                    </p>
                  </div>

                  <CodPinStatusBadge status={order?.codPinStatus} />
                </div>
              </div>

              <OrderPaymentPinActions order={order} user={user} onUpdated={(update) => setOrder((current) => ({ ...current, ...update, codPin: null }))} />
              {!["active", "used", "verified"].includes(order?.codPinStatus) && !["paid", "collected"].includes(order?.paymentStatus) && <PinEmployeeSelect assignment={pinAssignment} disabled={codLoading} />}
              {order?.codPinEmployee && <p className="mt-3 text-xs text-text-muted">Assigned employee: {pinAssignment.data.find((employee) => String(employee._id) === String(order.codPinEmployee))?.name || "Previously assigned employee"}</p>}
              {["active", "locked"].includes(order?.codPinStatus) && !["paid", "collected"].includes(order?.paymentStatus) && <div className="mt-4 space-y-2">
                <p className="text-xs text-text-muted">No automatic expiry. This PIN remains available until used or disabled; the wrong-attempt limit still applies.</p>
                <button type="button" className="dashboard-action dashboard-action--destructive" disabled={codLoading} onClick={handleDisableCodPin}><XCircle size={16} />Disable PIN</button>
              </div>}
              {hasCodPin ? (
                <div className="mt-5 min-w-0">
                  <p
                    className="
                      mb-2
                      text-xs
                      font-medium
                      text-text-muted
                    "
                  >
                    {order?.paymentMethod === "cheque" ? "Cheque PIN" : "COD PIN"}
                  </p>

                  <div className="flex min-w-0 gap-2">
                    <div
                      className="
                        flex
                        min-w-0
                        flex-1
                        items-center
                        overflow-hidden
                        rounded-xl
                        border
                        border-border
                        bg-surface-soft
                        px-5
                        py-3.5
                      "
                    >
                      <span
                        className="
                          min-w-0
                          truncate
                          font-mono
                          text-xl
                          tracking-[0.3em]
                          text-text-primary
                        "
                      >
                        {order.codPin}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={copyPin}
                      className="
                        flex
                        h-[52px]
                        w-[52px]
                        shrink-0
                        items-center
                        justify-center
                        rounded-xl
                        border
                        border-border
                        bg-white
                        text-text-subtle
                        transition-all
                        duration-200
                        hover:border-border-strong
                        hover:bg-surface-soft
                        hover:text-text-primary
                      "
                      title="Copy PIN"
                    >
                      {copied ? <Check size={18} /> : <Clipboard size={18} />}
                    </button>
                  </div>

                  <p
                    className="
                      mt-3
                      break-words
                      text-xs
                      leading-5
                      text-text-subtle
                    "
                  >
                    The assigned employee can view this PIN in their workspace. The client uses
                    the PIN to verify{" "}
                    {order?.paymentMethod === "cheque"
                      ? "the cheque collection."
                      : "the COD payment."}
                  </p>
                </div>
              ) : (
                <div className="mt-5 min-w-0">
                  <button
                    type="button"
                    onClick={handleGenerateCodPin}
                    disabled={
                      codLoading ||
                      pinAssignment.loading || Boolean(pinAssignment.error) || !pinAssignment.employeeId ||
                      order?.orderStatus === "cancelled" ||
                      order?.paymentStatus === "collected" ||
                      order?.paymentStatus === "paid" ||
                      order?.codPinStatus === "active" ||
                      ["verified", "used"].includes(order?.codPinStatus)
                    }
                    className="dashboard-action dashboard-action--primary
                      group
                      inline-flex
                      w-full
                      items-center
                      justify-center
                      gap-2
                      rounded-xl
                      bg-zinc-900
                      px-4
                      py-3
                      text-sm
                      font-medium
                      text-white
                      transition-all
                      duration-200
                      hover:bg-zinc-800
                      disabled:cursor-not-allowed
                      disabled:opacity-50
                    "
                  >
                    {codLoading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Generating PIN...
                      </>
                    ) : (
                      <>
                        <KeyRound size={16} />
                        {order?.paymentMethod === "cheque"
                          ? "Generate Cheque PIN"
                          : "Generate COD PIN"}
                      </>
                    )}
                  </button>

                  <p
                    className="
                      mt-3
                      break-words
                      text-xs
                      leading-5
                      text-text-subtle
                    "
                  >
                    Generate a PIN when the{" "}
                    {order?.paymentMethod === "cheque"
                      ? "cheque collection"
                      : "COD payment"}{" "}
                    needs to be verified.
                  </p>
                </div>
              )}

              {["paid", "collected"].includes(order?.paymentStatus) && (
                <div
                  className="
                    mt-4
                    flex
                    min-w-0
                    items-center
                    gap-2
                    rounded-xl
                    border
                    border-emerald-200
                    bg-emerald-50
                    px-4
                    py-3
                    text-sm
                    text-emerald-700
                  "
                >
                  <Check size={16} className="shrink-0" />

                  <span className="break-words">
                    {order?.paymentMethod === "cheque"
                      ? "Cheque payment has been confirmed."
                      : "COD payment has been collected."}
                  </span>
                </div>
              )}
            </InfoCard>
          )}
      </div>

      <div {...tabPanelProps(tabsId, "messages", tab)} className="min-w-0">
        {order && <OrderMessages orderId={order._id} audience="team"
          load={(orderId) => adminOrderService.getOrderMessages(orderId, staffMode)}
          send={(orderId, message) => adminOrderService.sendOrderMessage(orderId, message, staffMode)} />}
      </div>

      <div {...tabPanelProps(tabsId, "activity", tab)} className="min-w-0">
        {order && <OrderActivity orderId={order._id} staffMode={staffMode} version={activityVersion} />}
      </div>
      <SaveBar dirty={dirty} saving={savingEdits} onDiscard={discardEdits} onSave={handleSaveEdits} result={editResult} />
    </div>
  );
};

/* =========================================================
   SUMMARY CARD
========================================================= */

// eslint-disable-next-line no-unused-vars
const SummaryCard = ({ icon, label, value }) => (
  <div className="min-w-0 rounded-lg border border-border px-3.5 py-2.5">
    <p className="text-xs text-text-muted">{label}</p>
    <p className="mt-0.5 truncate text-sm font-medium text-text-primary" title={typeof value === "string" ? value : undefined}>{value || "—"}</p>
  </div>
);

/* =========================================================
   INFO CARD
========================================================= */

/* One line per service: where its work stands, so the long list beside it needn't be read to know. */
const WorkSummary = ({ order }) => {
  const items = order?.items?.length ? order.items : order?.serviceProgress ? [{ _id: "order", serviceSnapshot: { name: order.service?.name || "Service" }, serviceProgress: order.serviceProgress }] : [];
  if (!items.length) return null;
  return (
    <section className="dash-section">
      <h2 className="mb-3 text-base font-semibold text-text-primary">Progress</h2>
      <ul className="aod-sum">
        {items.map((item) => {
          const progress = item.serviceProgress;
          const counts = progress?.type === "time_based" ? progress.deliverySummary : progress;
          const total = Number(counts?.totalCount || 0);
          const done = Number(counts?.completedCount || 0);
          const status = progress?.displayStatus || progress?.status;
          return (
            <li key={String(item._id)} className="aod-sum__row">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <p className="min-w-0 break-words text-sm font-medium text-text-primary">{item.serviceSnapshot?.name || item.service?.name || "Service"}</p>
                {status && <StatusBadge status={status} />}
              </div>
              {total > 0 ? <>
                <p className="mt-1 text-xs text-text-secondary">{done} of {total} {total === 1 ? "deliverable" : "deliverables"} completed</p>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-soft" aria-hidden="true">
                  <div className={`h-full rounded-full ${done === total ? "bg-emerald-500" : "bg-blue-500"}`} style={{ width: `${Math.round((done / total) * 100)}%` }} />
                </div>
              </> : <p className="mt-1 text-xs text-text-secondary">No deliverables set up.</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
};

// A titled block. Icon and eyebrow props are accepted for older call sites but not shown:
// the heading alone names the block.
// eslint-disable-next-line no-unused-vars
const InfoCard = ({ icon, eyebrow, title, children, allowOverflow = false }) => (
  <section className={`dash-section h-full max-w-full ${allowOverflow ? "overflow-visible" : "overflow-hidden"}`}>
    {title && <h2 className="mb-4 text-base font-semibold text-text-primary">{title}</h2>}
    <div className="relative min-w-0">{children}</div>
  </section>
);

/* =========================================================
   DETAIL ITEM
========================================================= */

const DetailItem = ({ label, value, mono = false }) => {
  return (
    <div className="min-w-0">
      <p
        className="
          text-xs
          font-medium
          text-text-muted
        "
      >
        {label}
      </p>

      <p
        className={`
          mt-1.5
          break-words
          text-sm
          text-text-secondary
          ${mono ? "font-mono text-xs" : ""}
        `}
      >
        {value === undefined || value === null || value === "" ? "—" : value}
      </p>
    </div>
  );
};

/* =========================================================
   SUBMITTED FIELD
========================================================= */

const SubmittedField = ({ name, value }) => {
  return (
    <div className="p-5 first:pt-5 last:pb-5">
      <p
        className="
          text-xs
          font-medium
          text-text-muted
        "
      >
        {formatLabel(name)}
      </p>

      <div
        className="
          mt-2
          rounded-xl
          border
          border-border
          bg-white
          px-4
          py-3
        "
      >
        <FormattedValue value={value} />
      </div>
    </div>
  );
};

/* =========================================================
   FORMATTED VALUE
========================================================= */

const FormattedValue = ({ value }) => {
  if (value === null || value === undefined || value === "") {
    return <span className="text-sm text-text-subtle">—</span>;
  }

  if (Array.isArray(value)) {
    return (
      <div className="space-y-1.5">
        {value.map((item, index) => (
          <p
            key={index}
            className="
                break-words
                text-sm
                leading-6
                text-text-secondary
              "
          >
            {formatValue(item)}
          </p>
        ))}
      </div>
    );
  }

  if (typeof value === "object") {
    return (
      <pre
        className="
          overflow-x-auto
          whitespace-pre-wrap
          break-words
          text-xs
          leading-6
          text-text-body
        "
      >
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  }

  const stringValue = String(value);

  const looksLikeUrl = /^https?:\/\//i.test(stringValue);

  if (looksLikeUrl) {
    return (
      <a
        href={stringValue}
        target="_blank"
        rel="noreferrer"
        className="
          break-all
          text-sm
          text-blue-600
          underline
          underline-offset-4
          hover:text-blue-800
        "
      >
        {stringValue}
      </a>
    );
  }

  return (
    <p
      className="
        whitespace-pre-wrap
        break-words
        text-sm
        leading-6
        text-text-secondary
      "
    >
      {stringValue}
    </p>
  );
};

/* =========================================================
   EMPTY SUBMITTED DATA
========================================================= */

const EmptySubmittedData = () => {
  return (
    <div
      className="
        rounded-xl
        border
        border-dashed
        border-border
        bg-surface-soft
        px-5
        py-10
        text-center
      "
    >
      <div
        className="
          mx-auto
          flex h-12 w-12
          items-center
          justify-center
          rounded-xl
          border
          border-border
          bg-white
        "
      >
        <Clipboard size={19} className="text-text-subtle" />
      </div>

      <p
        className="
          mt-4
          text-sm
          font-medium
          text-text-secondary
        "
      >
        No additional information
      </p>

      <p
        className="
          mt-1
          text-xs
          leading-5
          text-text-subtle
        "
      >
        This service has no extra fields.
      </p>
    </div>
  );
};

/* =========================================================
   COD PIN STATUS BADGE
========================================================= */

const CodPinStatusBadge = ({ status }) => {
  const config = {
    not_generated: {
      label: "Not generated",
      className: "border-border bg-surface-soft text-text-muted",
    },

    active: {
      label: "Active",
      className: "border-blue-200 bg-blue-50 text-blue-700",
    },

    verified: {
      label: "Verified",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },

    used: {
      label: "Used",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    },

    disabled: { label: "PIN Disabled", className: "border-border bg-surface-soft text-text-body", icon: XCircle },
    locked: { label: "PIN Locked", className: "border-danger-border bg-danger-bg text-danger", icon: XCircle },
    expired: {
      label: "Expired",
      className: "border-danger-border bg-danger-bg text-red-700",
    },
  };

  const current = config[status] || {
    label: formatCodPinStatus(status),
    className: "border-border bg-surface-soft text-text-muted",
  };

  return (
    <span
      className={`
        inline-flex
        whitespace-nowrap
        rounded-full
        border
        px-2.5
        py-1
        text-xs
        font-medium
        ${current.className}
      `}
    >
      {current.label}
    </span>
  );
};

/* =========================================================
   LOADING MESSAGE
========================================================= */

const LoadingMessage = ({ text }) => {
  return (
    <div
      className="
        mt-4
        flex
        items-center
        gap-2
        text-xs
        text-text-subtle
      "
    >
      <Loader2 size={14} className="animate-spin" />

      {text}
    </div>
  );
};

/* =========================================================
   HELPERS
========================================================= */

const formatLabel = (value) => {
  if (!value) {
    return "Unknown";
  }

  return String(value)
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/^\s*\w/, (letter) => letter.toUpperCase())
    .trim();
};

const formatValue = (value) => {
  if (value === null || value === undefined) {
    return "—";
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
};

const formatStatus = (status) => {
  if (!status) {
    return "Unknown";
  }

  return String(status)
    .replace(/_/g, " ")
    .replace(/^\s*\w/, (letter) => letter.toUpperCase());
};

const formatPaymentMethod = (method) => {
  if (method === "month_end") return "Pay on Month-End";
  if (method === "cod") {
    return "Cash on Delivery";
  }

  if (method === "online") {
    return "Online payment";
  }

  return formatStatus(method);
};

const formatCodPinStatus = (status) => {
  if (!status) {
    return "Not generated";
  }

  const labels = {
    not_generated: "Not generated",

    active: "Active",

    verified: "Verified",

    used: "Used",

    expired: "Expired",
    disabled: "Disabled",
    locked: "Locked",
  };

  return labels[status] || formatStatus(status);
};

const assigneeIdOf = (order) => (order?.assignedTo ? String(order.assignedTo._id || order.assignedTo) : "");
// Due dates are stored as a calendar day (noon UTC), so the UTC date is the day that was chosen.
const dueDateOf = (order) => (order?.dueDate ? new Date(order.dueDate).toISOString().slice(0, 10) : "");
const formatDueDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const formatCurrency = (amount) => {
  if (amount === null || amount === undefined || amount === "") {
    return "₹0";
  }

  return `₹${Number(amount).toLocaleString("en-IN")}`;
};

const formatDateTime = (date) => {
  if (!date) {
    return "—";
  }

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "—";
  }

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default AdminOrderDetails;
