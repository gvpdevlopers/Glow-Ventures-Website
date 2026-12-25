import { useCallback, useMemo, useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog";
import { ConfirmContext } from "./confirmContext";

/**
 * In-app replacement for window.confirm. Anywhere under this provider:
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title, description, confirmLabel, destructive }))) return;
 * Resolves true on confirm, false on cancel, Escape or closing the dialog.
 */
export default function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolver = useRef(null);

  const settle = useCallback((answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setRequest(null);
  }, []);

  const confirm = useCallback((options) => {
    // A second request while one is open answers the first with "no".
    resolver.current?.(false);
    return new Promise((resolve) => {
      resolver.current = resolve;
      setRequest({ confirmLabel: "Confirm", cancelLabel: "Cancel", destructive: false, ...options });
    });
  }, []);

  const value = useMemo(() => confirm, [confirm]);
  return <ConfirmContext.Provider value={value}>
    {children}
    <ConfirmDialog open={Boolean(request)} title={request?.title || ""} description={request?.description || ""}
      confirmLabel={request?.confirmLabel} cancelLabel={request?.cancelLabel} destructive={request?.destructive}
      onConfirm={() => settle(true)} onCancel={() => settle(false)} />
  </ConfirmContext.Provider>;
}
