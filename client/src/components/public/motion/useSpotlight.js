import { useCallback } from "react";

/** Pointer-following light for dark panels. Sets --spot-x / --spot-y; CSS draws the glow. */
export default function useSpotlight() {
  return useCallback(event => {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
  }, []);
}
