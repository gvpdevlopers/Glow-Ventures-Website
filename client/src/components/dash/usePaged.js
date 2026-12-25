import { useState } from "react";
import useMediaQuery from "../../hooks/useMediaQuery";

/**
 * Shows a long list a page at a time. `resetKey` is anything that changes when the filters change
 * (a search string, a status): the list then goes back to page 1.
 * On phones and tablets the list grows instead ("Show 25 more" in Pagination): `pageItems` holds
 * every page up to the current one, so nothing scrolls away under the reader's thumb.
 */
export default function usePaged(items, { size = 25, resetKey = "" } = {}) {
  const grow = useMediaQuery("(max-width: 1023px)");
  const [state, setState] = useState({ key: resetKey, page: 1 });
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / size));
  const requested = state.key === resetKey ? state.page : 1;
  const page = Math.min(Math.max(1, requested), pageCount);
  const start = grow ? 0 : (page - 1) * size;
  const end = Math.min(total, page * size);
  return {
    page, pageCount, total, size, grow,
    from: total ? start + 1 : 0,
    to: end,
    pageItems: items.slice(start, end),
    setPage: (next) => setState({ key: resetKey, page: next }),
  };
}
