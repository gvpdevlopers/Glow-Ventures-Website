import { useId } from "react";

/** Static glass platform: shared by the three projected orbital arcs. */
export default function ClientOrbitPlatform() {
  const id = useId().replace(/:/g, "");
  return <svg className="client-platform" viewBox="0 0 1200 500" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`${id}-surface`}><stop offset=".12" stopColor="#fff" stopOpacity="0"/><stop offset=".74" stopColor="#e5e5e8" stopOpacity=".3"/><stop offset="1" stopColor="#fff" stopOpacity=".7"/></radialGradient>
      <linearGradient id={`${id}-edge`} x1="600" y1="100" x2="600" y2="470" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".5"/><stop offset=".7" stopColor="#fff"/><stop offset="1" stopColor="#fff" stopOpacity=".35"/></linearGradient>
    </defs>
    <ellipse cx="600" cy="279" rx="572" ry="188" stroke="#c8c8cc" strokeOpacity=".12" strokeWidth="3"/>
    <path d="M20 252a580 192 0 0 0 1160 0v17a580 192 0 0 1-1160 0z" fill="#fff" fillOpacity=".28"/>
    <ellipse cx="600" cy="252" rx="580" ry="192" fill={`url(#${id}-surface)`} stroke={`url(#${id}-edge)`} strokeWidth="2.3"/>
    <ellipse cx="600" cy="269" rx="580" ry="192" stroke="#fff" strokeWidth="1.3" strokeOpacity=".8"/>
    <ellipse cx="600" cy="252" rx="554" ry="178" stroke="#fff" strokeWidth=".8" strokeOpacity=".75"/>
  </svg>;
}
