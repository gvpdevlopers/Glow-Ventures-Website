import { useId } from "react";
import { infinityPaths, infinityViewBox } from "../assets/glow-infinity-paths";
import "../styles/page-loader.css";

const LOGO = infinityPaths.join(" ");

/**
 * The Glow mark slowly filling with water, the small echo of the home intro. Used wherever a page
 * or a module is still loading. It fades in only after a short wait, so quick loads show nothing.
 * `fullScreen` fills the viewport (sign-in checks); otherwise it fills the space it is given.
 * `page` fills the screen below a site header (public pages), so nothing under it shows while loading.
 * `inline` is a smaller mark for one panel of a page, sized by that panel.
 */
export default function PageLoader({ label = "Loading page", fullScreen = false, overlay = false, inline = false, page = false }) {
  const id = useId().replaceAll(":", "");
  const className = ["page-loader", fullScreen && "page-loader--full", page && "page-loader--page", overlay && "page-loader--overlay", inline && "page-loader--inline"].filter(Boolean).join(" ");
  return <div className={className} role="status" aria-live="polite">
    <svg className="page-loader__mark" viewBox={infinityViewBox} aria-hidden="true" focusable="false">
      <defs><clipPath id={`page-loader-${id}`}><path d={LOGO} fillRule="evenodd" clipRule="evenodd" /></clipPath></defs>
      <path className="page-loader__base" d={LOGO} fillRule="evenodd" />
      <g clipPath={`url(#page-loader-${id})`}>
        <g className="page-loader__level">
          <path className="page-loader__wave" d="M0 60 Q 237 0 475 60 T 950 60 T 1425 60 T 1900 60 T 2375 60 T 2850 60 T 3325 60 T 3800 60 V 1300 H 0 Z" />
        </g>
      </g>
    </svg>
    <span className="page-loader__label">{label}…</span>
  </div>;
}
