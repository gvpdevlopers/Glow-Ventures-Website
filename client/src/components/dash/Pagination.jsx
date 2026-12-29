import { ChevronLeft, ChevronRight } from "lucide-react";
import "./pagination.css";

const pagesToShow = (page, count) => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, count, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => set.add(p));
  if (page >= count - 2) [count - 3, count - 2, count - 1].forEach((p) => set.add(p));
  const list = [...set].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b);
  return list.flatMap((p, i) => (i && p - list[i - 1] > 1 ? ["gap" + p, p] : [p]));
};

/** Page control for a list paged with usePaged. `label` names the items, e.g. "orders". */
export default function Pagination({ paged, label = "items", onPage, className = "" }) {
  const { page, pageCount, total, from, to, setPage } = paged;
  if (total === 0) return null;
  const go = (next) => { setPage(next); onPage?.(next); };
  // Phones and tablets: the list grows, with one button for the next batch.
  if (paged.grow) {
    const more = Math.min(paged.size, total - to);
    return <nav className={`dash-pager dash-pager--grow ${className}`} aria-label={`More ${label}`}>
      <p className="dash-pager__count" aria-live="polite">
        Showing <span className="tabular-nums">{to}</span> of <span className="tabular-nums">{total}</span> {label}
      </p>
      {more > 0 && <button type="button" className="dashboard-action dashboard-action--secondary dash-pager__more" onClick={() => setPage(page + 1)}>
        Show {more} more
      </button>}
    </nav>;
  }
  return (
    <nav className={`dash-pager ${className}`} aria-label={`${label} pages`}>
      <p className="dash-pager__count" aria-live="polite">
        Showing <span className="tabular-nums">{from}–{to}</span> of <span className="tabular-nums">{total}</span> {label}
      </p>
      {pageCount > 1 && (
        <div className="dash-pager__pages">
          <button type="button" className="dash-pager__btn dash-pager__step" onClick={() => go(page - 1)} disabled={page === 1} aria-label="Previous page">
            <ChevronLeft size={16} aria-hidden="true" /><span aria-hidden="true">Prev</span>
          </button>
          {pagesToShow(page, pageCount).map((p) => typeof p === "string"
            ? <span key={p} className="dash-pager__gap" aria-hidden="true">…</span>
            : <button key={p} type="button" className="dash-pager__btn dash-pager__num" aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`} onClick={() => go(p)}>{p}</button>)}
          <button type="button" className="dash-pager__btn dash-pager__step" onClick={() => go(page + 1)} disabled={page === pageCount} aria-label="Next page">
            <span aria-hidden="true">Next</span><ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
