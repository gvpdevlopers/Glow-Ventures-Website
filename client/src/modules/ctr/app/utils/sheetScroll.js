// Wide account sheets: drag the table sideways with the mouse, and scroll it with the
// arrow keys (left/right moves the table, up/down moves the page) whenever focus is not
// in a field, a menu or a dialog.
import { useCallback, useEffect, useRef, useState } from "react";

const CONTROLS = "button, a, input, select, textarea, label, [role=button], [role=listbox], [role=option], [contenteditable]";
const KEY_STEP = { x: 120, y: 80 };

/** The nearest ancestor that scrolls up and down (the frame's page, when nothing closer does). */
function verticalScroller(element) {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return document.scrollingElement || document.documentElement;
}

export function useSheetScroll(deps = []) {
  const ref = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [overflows, setOverflows] = useState(false);

  // Whether the table is wider than its box (the scroll buttons and the grab cursor depend on it).
  useEffect(() => {
    const sheet = ref.current;
    if (!sheet) return undefined;
    const check = () => setOverflows(sheet.scrollWidth > sheet.clientWidth + 1);
    const observer = new ResizeObserver(check);
    observer.observe(sheet);
    const table = sheet.querySelector("table");
    if (table) observer.observe(table);
    check();
    return () => observer.disconnect();
  }, deps);

  // Arrow keys anywhere on the page, unless something else uses them.
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, select, textarea, [contenteditable], [role=listbox], [role=menu], [role=dialog], dialog")) return;
      const sheet = ref.current;
      if (!sheet) return;
      const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight";
      if (sideways) {
        if (sheet.scrollWidth <= sheet.clientWidth + 1) return;
        sheet.scrollBy({ left: event.key === "ArrowLeft" ? -KEY_STEP.x : KEY_STEP.x });
      } else {
        verticalScroller(sheet).scrollBy({ top: event.key === "ArrowUp" ? -KEY_STEP.y : KEY_STEP.y });
      }
      event.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const onPointerDown = useCallback((event) => {
    const sheet = event.currentTarget;
    if (sheet.scrollWidth <= sheet.clientWidth || event.pointerType !== "mouse" || event.button !== 0 || event.target.closest(CONTROLS)) return;
    suppressClick.current = false;
    drag.current = { x: event.clientX, y: event.clientY, scrollLeft: sheet.scrollLeft, scroller: verticalScroller(sheet), moved: false, pointerId: event.pointerId };
    drag.current.scrollTop = drag.current.scroller.scrollTop;
  }, []);
  const onPointerMove = useCallback((event) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const dx = event.clientX - state.x; const dy = event.clientY - state.y;
    if (!state.moved && Math.hypot(dx, dy) < 5) return;
    if (!state.moved) { state.moved = true; suppressClick.current = true; event.currentTarget.setPointerCapture(event.pointerId); event.currentTarget.classList.add("is-dragging"); }
    event.currentTarget.scrollLeft = state.scrollLeft - dx;
    state.scroller.scrollTop = state.scrollTop - dy;
    event.preventDefault();
  }, []);
  const onPointerEnd = useCallback((event) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    event.currentTarget.classList.remove("is-dragging");
    if (drag.current.moved) setTimeout(() => { suppressClick.current = false; }, 0);
    drag.current = null;
  }, []);
  const onClickCapture = useCallback((event) => {
    if (!suppressClick.current) return;
    event.preventDefault(); event.stopPropagation(); suppressClick.current = false;
  }, []);
  const scrollBy = useCallback((left) => ref.current?.scrollBy({ left, behavior: "smooth" }), []);

  return {
    overflows, scrollBy,
    props: { ref, onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onLostPointerCapture: onPointerEnd, onClickCapture, "data-draggable": overflows ? "" : undefined },
  };
}
