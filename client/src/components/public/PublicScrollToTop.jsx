import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/** New pages start at the top instantly; the site's smooth scrolling is for in-page anchors only. */
export default function PublicScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}
