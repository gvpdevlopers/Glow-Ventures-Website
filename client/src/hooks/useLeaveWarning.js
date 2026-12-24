import { useEffect } from "react";

/** Warns before leaving with unsaved changes: closing the tab, or following a link in the hub. */
export default function useLeaveWarning(active, message = "You have unsaved changes. Leave without saving?") {
  useEffect(() => {
    if (!active) return undefined;
    const beforeUnload = (event) => { event.preventDefault(); event.returnValue = ""; };
    const click = (event) => {
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (!window.confirm(message)) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", click, true); };
  }, [active, message]);
}
