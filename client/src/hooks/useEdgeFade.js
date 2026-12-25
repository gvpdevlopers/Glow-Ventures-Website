import { useCallback, useRef } from "react";

/**
 * For a row that scrolls sideways (chips, tabs, a board): fades the edge that has more beyond it,
 * so people can see the row continues. Returns a ref callback; styles: [data-fade] in dash.css.
 */
export default function useEdgeFade() {
  const cleanup = useRef(null);
  return useCallback((node) => {
    cleanup.current?.();
    cleanup.current = null;
    if (!node) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = node.scrollWidth - node.clientWidth;
      const start = node.scrollLeft > 2;
      const end = node.scrollLeft < max - 2;
      const fade = max <= 2 ? "" : start && end ? "both" : start ? "start" : "end";
      if (node.dataset.fade !== fade) node.dataset.fade = fade;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    node.addEventListener("scroll", schedule, { passive: true });
    const resize = new ResizeObserver(schedule);
    resize.observe(node);
    // Counts load in after the first paint, which widens the chips without resizing the row.
    const content = new MutationObserver(schedule);
    content.observe(node, { childList: true, subtree: true, characterData: true });
    cleanup.current = () => { cancelAnimationFrame(frame); node.removeEventListener("scroll", schedule); resize.disconnect(); content.disconnect(); };
  }, []);
}
