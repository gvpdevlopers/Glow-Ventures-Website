import { useLayoutEffect } from "react";

/** Only measure size. CSS owns the reveal; there is no scroll subscription. */
export default function useFooterReveal(ref, enabled) {
  useLayoutEffect(() => {
    if (!enabled || !ref.current) return;
    const footer = ref.current;
    const measure = () => {
      const height = `${Math.ceil(footer.getBoundingClientRect().height)}px`;
      if (footer.style.getPropertyValue("--gv-footer-height") !== height) footer.style.setProperty("--gv-footer-height", height);
      footer.dataset.revealReady = "true";
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(footer);
    return () => {
      observer.disconnect();
      footer.style.removeProperty("--gv-footer-height");
      delete footer.dataset.revealReady;
    };
  }, [ref, enabled]);
}
