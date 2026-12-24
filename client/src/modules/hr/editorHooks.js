import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// The leave warning is shared with the rest of the hub.
export { default as useLeaveWarning } from "../../hooks/useLeaveWarning";

/** A "Copied" state that resets after a moment. */
export function useCopy() {
  const [copied, setCopied] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text, key = true) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 2000);
      return true;
    } catch {
      toast.error("Copy failed. Select the text and copy it by hand.");
      return false;
    }
  };
  return [copied, copy];
}
