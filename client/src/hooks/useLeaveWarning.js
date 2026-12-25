import { useEffect } from "react";
import { useConfirm } from "../components/confirmContext";

/**
 * Warns before leaving with unsaved changes: closing the tab (the browser's own prompt), or following
 * a link in the hub (the app's dialog; leaving replays the click).
 */
export default function useLeaveWarning(active, message = "You have unsaved changes. Leave without saving?") {
  const confirm = useConfirm();
  useEffect(() => {
    if (!active) return undefined;
    let replaying = false;
    const beforeUnload = (event) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (replaying) { replaying = false; return; }
      event.preventDefault();
      event.stopPropagation();
      // The title already asks the question; older messages end with it too.
      const description = message.replace(/\s*Leave without saving\?\s*$/i, "") || "Your changes haven't been saved.";
      confirm({ title: "Leave without saving?", description, confirmLabel: "Leave", cancelLabel: "Stay", destructive: true }).then((leave) => {
        if (!leave || !link.isConnected) return;
        replaying = true;
        link.click();
      });
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", click, true); };
  }, [active, message, confirm]);
}
