import { useCallback, useState } from "react";

/**
 * Rows hidden while their delete waits on an Undo toast (see utils/undo.js).
 * Filter the list with `hidden.has(id)`; `hide(id)` hides, `hide(id, false)` shows again.
 */
export default function useHiddenIds() {
  const [hidden, setHidden] = useState(() => new Set());
  const hide = useCallback((id, on = true) => setHidden((current) => {
    if (current.has(id) === on) return current;
    const next = new Set(current);
    if (on) next.add(id); else next.delete(id);
    return next;
  }), []);
  return [hidden, hide];
}
