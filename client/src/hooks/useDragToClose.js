import { useRef } from "react";

const PHONE = "(max-width: 639px)";
const CLOSE_SHARE = 0.3; // dragged past this share of its height, the sheet closes
const FLICK = 0.5; // px per ms: a quick flick down closes it from any distance

/**
 * Phone bottom sheets: drag the top of the sheet down and it follows the finger; let go far or fast
 * enough and it closes, otherwise it springs back. Spread the returned handlers on the grab area.
 */
export default function useDragToClose(onClose, disabled = false) {
  const drag = useRef(null);

  const onPointerDown = (event) => {
    if (disabled || event.pointerType === "mouse" || !window.matchMedia(PHONE).matches) return;
    if (event.target.closest("button, a, input, select, textarea")) return;
    const sheet = event.currentTarget.closest("dialog");
    if (!sheet) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    sheet.style.transition = "none";
    drag.current = { sheet, startY: event.clientY, dy: 0, lastY: event.clientY, lastAt: performance.now(), speed: 0 };
  };

  const onPointerMove = (event) => {
    const state = drag.current;
    if (!state) return;
    const now = performance.now();
    state.speed = (event.clientY - state.lastY) / Math.max(1, now - state.lastAt);
    state.lastY = event.clientY;
    state.lastAt = now;
    state.dy = Math.max(0, event.clientY - state.startY);
    state.sheet.style.transform = `translateY(${state.dy}px)`;
  };

  const finish = () => {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    const { sheet, dy, speed } = state;
    sheet.style.transition = "transform var(--hub-move) var(--hub-ease)";
    const reset = () => { sheet.style.transition = ""; sheet.style.transform = ""; };
    if (dy > sheet.offsetHeight * CLOSE_SHARE || (speed > FLICK && dy > 24)) {
      sheet.style.transform = "translateY(100%)";
      let done = false;
      const close = () => { if (done) return; done = true; onClose(); requestAnimationFrame(reset); };
      sheet.addEventListener("transitionend", close, { once: true });
      setTimeout(close, 400);
    } else {
      sheet.style.transform = "";
      sheet.addEventListener("transitionend", reset, { once: true });
    }
  };

  return { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish };
}
