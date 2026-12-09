import { useLayoutEffect } from "react";

/** Four local visual states; scroll never causes a React render or captures scrolling. */
export default function useWhyGlowProgress(ref) {
  useLayoutEffect(() => {
    const section = ref.current;
    const list = section?.querySelector(".why-glow-benefits");
    if (!list) return;
    const rows = [...list.children];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, visible = false, selected = 0, active = -1, hovered = null;
    const shapes = [...list.querySelectorAll(".why-glow-icon :is(path,line,polyline,rect)")].filter(shape => !shape.hasAttribute("pathLength"));
    shapes.forEach(shape => shape.setAttribute("pathLength", "1"));
    const apply = index => {
      if (index === active) return;
      if (rows[active]) rows[active].dataset.active = "false";
      active = index;
      if (rows[index]) rows[index].dataset.active = "true";
      list.style.setProperty("--why-progress", String((index + 1) / rows.length));
    };
    const paint = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const focusLine = innerHeight * .5;
      const distances = rows.map(row => {
        const bounds = row.getBoundingClientRect();
        return Math.abs(bounds.top + bounds.height / 2 - focusLine);
      });
      const nearest = distances.indexOf(Math.min(...distances));
      // A small deadband prevents flicker at row midpoints on a trackpad.
      if (nearest !== selected && distances[nearest] + 18 < distances[selected]) selected = nearest;
      apply(hovered ?? selected);
    };
    const schedule = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(paint); };
    const enter = event => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const row = event.target.closest(".why-glow-benefit");
      const index = rows.indexOf(row);
      if (index < 0 || index === hovered) return;
      hovered = index; apply(index);
      if (!motion.matches) row.querySelector(".why-glow-icon").getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 0; animation.play(); });
    };
    const leave = () => { hovered = null; schedule(); };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; hovered = null; apply(-1); }
    }, { rootMargin: "60px" });
    const sizing = new ResizeObserver(schedule);
    observer.observe(list); sizing.observe(list);
    rows.forEach(row => sizing.observe(row));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    list.addEventListener("pointerover", enter);
    list.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); sizing.disconnect();
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", schedule);
      list.removeEventListener("pointerover", enter); list.removeEventListener("pointerleave", leave);
      rows.forEach(row => delete row.dataset.active);
      list.style.removeProperty("--why-progress");
      shapes.forEach(shape => shape.removeAttribute("pathLength"));
    };
  }, [ref]);
}
