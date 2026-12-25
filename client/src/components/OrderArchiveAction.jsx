import { useState } from "react";
import { ArchiveRestore, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "./ConfirmDialog";
import RowMenu from "./RowMenu";
import adminOrderService from "../services/adminOrderService";
import { withUndo } from "../utils/undo";

/**
 * Delete (archive) or restore an order. In a list that passes onHide, a plain order is
 * hidden at once with an Undo toast; an order with payments or work still gets the warning.
 */
export default function OrderArchiveAction({ order, user, onUpdated, onHide, iconOnly = false }) {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (user?.role !== "admin") return null;
  const archived = Boolean(order.archivedAt);
  const reference = order.orderNumber || order._id;
  const protectedOrder = ["paid", "collected", "processing"].includes(order.paymentStatus) ||
    ["processing", "in_progress", "completed"].includes(order.orderStatus) || order.codPinStatus === "active" ||
  ["active", "in_progress", "completed"].includes(order.serviceProgress?.status) ||
    (order.items || []).some(item => ["active", "in_progress", "completed"].includes(item.serviceProgress?.status));
  const finish = () => { window.dispatchEvent(new Event("orders:archive-changed")); onUpdated?.(); };
  const open = () => {
    if (onHide && (archived || !protectedOrder)) {
      onHide(true);
      withUndo({
        message: archived ? `${reference} restored.` : `${reference} moved to the archive.`,
        commit: () => (archived ? adminOrderService.restoreOrder(order._id) : adminOrderService.archiveOrder(order._id, reference, false)),
        undo: () => onHide(false),
        done: finish,
      });
      return;
    }
    setError(""); setStep(1);
  };
  const confirm = async () => {
    if (busy) return;
    if (!archived && protectedOrder && step === 1) { setStep(2); return; }
    setBusy(true); setError("");
    try {
      const response = archived ? await adminOrderService.restoreOrder(order._id) : await adminOrderService.archiveOrder(order._id, reference, step === 2);
      setStep(0);
      toast.success(response.message);
      finish();
    } catch (error) {
      if (error.response?.data?.requiresAdditionalConfirmation) setStep(2);
      setError(error.response?.data?.message || "Unable to update this order. Please try again.");
    } finally { setBusy(false); }
  };
  return <div className="relative z-[2]">
    {iconOnly
      // In lists the action sits behind "More", so a row never shows a delete button.
      ? <RowMenu label={`More actions for order ${reference}`} items={[archived
        ? { key: "restore", label: "Restore order", icon: ArchiveRestore, onSelect: open }
        : { key: "delete", label: "Delete order", icon: Trash2, tone: "danger", onSelect: open }]} />
      : <button type="button" title={archived ? "Restore order" : "Delete order"} className={`dashboard-action ${archived ? "dashboard-action--secondary" : "dashboard-action--destructive"}`} onClick={open} aria-label={`${archived ? "Restore" : "Delete"} order ${reference}`}>
        {archived ? <ArchiveRestore size={15} aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}
        {archived ? "Restore" : "Delete"}
      </button>}
    <ConfirmDialog open={step > 0} title={archived ? "Restore this order?" : step === 2 ? "Archive an order with payments or work?" : "Archive this order?"}
      description={archived ? `${reference} goes back to the active order list.` : step === 2 ? `${reference} has payments or work in progress. Archiving doesn't cancel work, payments or collections, and doesn't issue a refund.` : `${reference} moves to the archive, where you can restore it. Invoices, payments and client history are kept.`}
      confirmLabel={archived ? "Restore order" : step === 2 ? "Confirm and archive" : protectedOrder ? "Review additional warning" : "Move to archive"}
      destructive={!archived} loading={busy} error={error} onConfirm={confirm} onCancel={() => { if (!busy) setStep(0); }} />
  </div>;
}
