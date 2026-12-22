import { useState } from "react";

/**
 * Shows a long list a page at a time. `resetKey` is anything that changes when the filters change
 * (a search string, a status): the list then goes back to page 1.
 */
export default function usePaged(items, { size = 25, resetKey = "" } = {}) {
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const requested = state.key === resetKey ? state.page : 1;
  const page = Math.min(Math.max(1, requested), pageCount);
  const start = (page - 1) * size;
  return {
    page, pageCount, total, size,
    from: total ? start + 1 : 0,
    to: Math.min(total, start + size),
    pageItems: items.slice(start, start + size),
    setPage: (next) => setState({ key: resetKey, page: next }),
  };
}
