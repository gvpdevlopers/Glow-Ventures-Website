import { useCallback, useEffect, useState } from "react";
import hubService from "../../services/hubService";
import { useAuth } from "../../context/authSessionContext";
import ModuleState from "./ModuleState";

// Asks the hub once whether a module is set up. While it asks, the module opens as usual (no wait);
// if it isn't set up, this one screen shows instead of every page failing on its own.
export default function ModuleGate({ moduleKey, name, children }) {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const check = useCallback(() => {
    let live = true;
    hubService.getModuleStatus(moduleKey)
      .then((data) => { if (live) setStatus(data); })
      .catch(() => { if (live) setStatus(null); }); // Unknown: let the module speak for itself.
    return () => { live = false; };
  }, [moduleKey]);
  useEffect(check, [check]);
  if (status && status.ready === false) {
    return <ModuleState kind="setup" module={name} admin={user?.role === "admin"} missing={status.missing || []} onRetry={check} />;
  }
  return children;
}
