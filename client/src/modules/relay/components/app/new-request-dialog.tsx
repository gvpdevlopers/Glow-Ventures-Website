import { useEffect, useMemo, useState } from "react";
import { api } from "@relay/lib/api";
import { ServicePicker } from "@relay/components/app/service-picker";
import type { Service } from "@relay/lib/services";
import { useCurrentUserState } from "@relay/lib/auth/use-current-user";
import type { Employee } from "@relay/lib/types";
import { LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@relay/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@relay/components/ui/dialog";
import { Input } from "@relay/components/ui/input";
import { Label } from "@relay/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@relay/components/ui/select";
import { Textarea } from "@relay/components/ui/textarea";
import { openDuplicates, useDesk } from "@relay/lib/store";
import {
  CHANNELS,
  CHANNEL_LABEL,
  REQUEST_TYPES,
  TYPE_LABEL,
  type Channel,
  type RequestType,
  type SmmQualityOrderSnapshot,
} from "@relay/lib/types";

export function NewRequestDialog({
  open,
  onOpenChange,
  onCreated,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (id: string) => void;
  /** What gets focus back when the dialog closes (it is opened from state, not a Radix trigger). */
  returnFocusTo?: () => HTMLElement | null;
}) {
  const { user } = useCurrentUserState();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [assigneeId, setAssigneeId] = useState("");
  const [employeeError, setEmployeeError] = useState("");
  useEffect(() => { if (!open || !user) return; let current = true; setEmployeeError(""); setAssigneeId(user.id); void api<{users: Employee[]}>("/api/requests/assignees").then(result => { if (current) setEmployees(result.users); }).catch(err => { if (current) setEmployeeError(err instanceof Error ? err.message : "Unable to load employees."); }); return () => { current = false; }; }, [open, user?.id]);
  const createRequest = useDesk((s) => s.createRequest);
  const requests = useDesk((s) => s.requests);

  const [services, setServices] = useState<Service[]>([]);
  const [serviceRef, setServiceRef] = useState("");
  const [servicesLoading, setServicesLoading] = useState(false);
  const [serviceError, setServiceError] = useState("");
  useEffect(() => {
    if (!open) return;
    let current = true;
    setServicesLoading(true); setServiceError("");
    void api<{services: Service[]}>("/api/services").then((result) => { if (current) setServices(result.services); }).catch((err) => { if (current) setServiceError(err instanceof Error ? err.message : "Unable to load services."); }).finally(() => { if (current) setServicesLoading(false); });
    return () => { current = false; };
  }, [open]);
  const [orderId, setOrderId] = useState("");
  const [type, setType] =
    useState<RequestType>("refill");
  const [channel, setChannel] =
    useState<Channel>("whatsapp");
  const [notes, setNotes] = useState("");

  const [order, setOrder] =
    useState<SmmQualityOrderSnapshot | null>(
      null,
    );

  const [loading, setLoading] =
    useState(false);
  const [error, setError] = useState("");

  const dupes = useMemo(
    () => openDuplicates(requests, orderId),
    [requests, orderId],
  );

  function reset() {
    setOrderId("");
    setServiceRef("");
    setAssigneeId("");
    setType("refill");
    setChannel("whatsapp");
    setNotes("");
    setOrder(null);
    setError("");
    setLoading(false);
  }

  async function fetchOrder() {
    const id = orderId.trim();

    if (!id) {
      setError("Enter an order ID.");
      return;
    }

    setError("");
    setOrder(null);
    setLoading(true);

    try {
      const response = await fetch(
        "/api/smmquality/order",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            orderId: id,
          }),
        },
      );

      const data = await response.json();

      if (!data.success) {
        setError(
          data.error ??
            "Unable to fetch order.",
        );
        return;
      }

      const apiOrder = data.order;

      setOrder({
        orderId: apiOrder.orderId,
        charge: apiOrder.charge,
        startCount: apiOrder.startCount,
        status: apiOrder.status,
        remains: apiOrder.remains,
        currency: apiOrder.currency,
      });
    } catch (error) {
      console.error(
        "Fetch order failed:",
        error,
      );

      setError(
        "Unable to connect to the order service.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!assigneeId || employeeError) { setError("Select an active employee."); return; }
    if (!serviceRef) { setError("Select a service first."); return; }
    if (!order) {
      setError(
        "Fetch order details first.",
      );
      return;
    }

    setLoading(true);
    try {
    const id = await createRequest({
      serviceRef,
      assigneeId,
      orderId: order.orderId,
      type,
      channel,
      notes,
      smmQualityOrder: order,
    });

    reset();
    onOpenChange(false);
    onCreated(id);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create request."); } finally { setLoading(false); }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          reset();
        }

        onOpenChange(value);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto"
        onCloseAutoFocus={(event) => {
          const target = returnFocusTo?.();
          if (target?.isConnected) { event.preventDefault(); target.focus(); }
        }}>
        <DialogTitle>
          New support request
        </DialogTitle>

        <DialogDescription>
          Fetch the live order status from
          SMMQuality, then log the customer
          request.
        </DialogDescription>

        <div className="mt-6 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="order-id">
              Order ID
            </Label>

            <div className="flex gap-2">
              <Input
                id="order-id"
                value={orderId}
                onChange={(event) => {
                  setOrderId(
                    event.target.value,
                  );
                  setError("");
                  setOrder(null);
                }}
                placeholder="e.g. 1305307"
                disabled={loading}
              />

              <Button
                type="button"
                onClick={fetchOrder}
                disabled={
                  loading ||
                  !orderId.trim()
                }
              >
                {loading ? (
                  <>
                    <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                    Fetching...
                  </>
                ) : (
                  "Fetch order"
                )}
              </Button>
            </div>
          </div>

          {dupes.length > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
              <div className="font-medium">
                Existing open request
              </div>

              <div className="mt-1 text-muted-foreground">
                This order already has an open
                support request. Check the
                existing request before creating
                another one.
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {order && (
            <div className="rounded-xl border bg-muted/30 p-4">
              <div className="mb-3 text-sm font-semibold">
                Live SMMQuality Order
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div>
                  <div className="text-xs text-muted-foreground">
                    Status
                  </div>

                  <div className="mt-1 font-medium">
                    {order.status ?? "—"}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-muted-foreground">
                    Start
                  </div>

                  <div className="mt-1 font-medium">
                    {order.startCount ?? "—"}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-muted-foreground">
                    Remains
                  </div>

                  <div className="mt-1 font-medium">
                    {order.remains ?? "—"}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-muted-foreground">
                    Charge
                  </div>

                  <div className="mt-1 font-medium">
                    {order.charge ?? "—"}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-muted-foreground">
                    Currency
                  </div>

                  <div className="mt-1 font-medium">
                    {order.currency ?? "—"}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="service-search">Service</Label>
            <ServicePicker services={services} value={serviceRef} onChange={id => { setServiceRef(id); setError(""); }} disabled={servicesLoading || Boolean(serviceError)} />
            {serviceError ? <p role="alert" className="text-sm text-danger">{serviceError}</p> : !servicesLoading && services.length === 0 ? <p className="text-sm text-muted">{user?.role === "admin" ? <>No active services yet. <Link to="/services" className="text-fg underline underline-offset-4" onClick={() => onOpenChange(false)}>Add one in Services</Link>.</> : "No active services yet. Ask an admin to add one."}</p> : null}
          </div>
          <div className="space-y-2"><Label htmlFor="assigned-employee">Assigned employee</Label><Select value={assigneeId} onValueChange={setAssigneeId} disabled={Boolean(employeeError)}><SelectTrigger id="assigned-employee"><SelectValue placeholder="Select an employee" /></SelectTrigger><SelectContent>{employees.map(employee => <SelectItem key={employee.id} value={employee.id}>{employee.name}</SelectItem>)}</SelectContent></Select>{employeeError && <p role="alert" className="text-sm text-danger">{employeeError}</p>}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="request-type">Request type</Label>

              <Select
                value={type}
                onValueChange={(value) =>
                  setType(
                    value as RequestType,
                  )
                }
              >
                <SelectTrigger id="request-type">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {REQUEST_TYPES.map(
                    (requestType) => (
                      <SelectItem
                        key={requestType}
                        value={requestType}
                      >
                        {
                          TYPE_LABEL[
                            requestType
                          ]
                        }
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="request-channel">Channel</Label>

              <Select
                value={channel}
                onValueChange={(value) =>
                  setChannel(
                    value as Channel,
                  )
                }
              >
                <SelectTrigger id="request-channel">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {CHANNELS.map(
                    (channelOption) => (
                      <SelectItem
                        key={channelOption}
                        value={channelOption}
                      >
                        {
                          CHANNEL_LABEL[
                            channelOption
                          ]
                        }
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="request-notes">
              Notes
            </Label>

            <Textarea
              id="request-notes"
              value={notes}
              onChange={(event) =>
                setNotes(
                  event.target.value,
                )
              }
              placeholder="Describe the customer's issue..."
              rows={4}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>

            <Button
              type="button"
              onClick={submit}
              disabled={!order || !serviceRef || !assigneeId || Boolean(employeeError) || !employees.some(employee => employee.id === assigneeId) || loading || servicesLoading}
            >
              Log request
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}