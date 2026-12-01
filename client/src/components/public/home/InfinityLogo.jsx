import useLiquidLogo from "./useLiquidLogo";
import { useEffect, useId, useRef } from "react";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";

/** Actual brand silhouette and its three boundary contours, not a generic infinity. */
export default function InfinityLogo() {
  const id = useId().replaceAll(":", "");
  const ref = useRef(null);
  const baseRef = useRef(null);
  const patchRef = useRef(null);
  const patchMoveRef = useRef(null);
  const sourceRef = useRef(null);
  const filterRef = useRef(null);
  const displacementRef = useRef(null);
  const circleRef = useRef(null);
  const inverseId = `liquid-inverse-${id}`;
  useLiquidLogo({ svgRef: ref, baseRef, patchRef, patchMoveRef, sourceRef, filterRef, displacementRef, circleRef, inverseId });
  useEffect(() => {
    const mark = ref.current;
    const observer = new IntersectionObserver(([entry]) => {
      mark.dataset.visible = String(entry.isIntersecting);
    });
    observer.observe(mark);
    return () => observer.disconnect();
  }, []);
  return <svg ref={ref} className="main-hero-mark" viewBox={infinityViewBox} aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={`liquid-white-${id}`}><stop offset="0" stopColor="white" /><stop offset=".35" stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" /></radialGradient>
      <radialGradient id={`liquid-black-${id}`}><stop offset="0" stopColor="black" /><stop offset=".35" stopColor="black" /><stop offset="1" stopColor="black" stopOpacity="0" /></radialGradient>
      <circle ref={circleRef} id={`liquid-circle-${id}`} cx="0" cy="0" r="0" />
      <mask id={`liquid-local-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="2100" height="1300" style={{ maskType: "luminance" }}>
        <use href={`#liquid-circle-${id}`} fill={`url(#liquid-white-${id})`} />
      </mask>
      <mask id={inverseId} maskUnits="userSpaceOnUse" x="0" y="0" width="2100" height="1300" style={{ maskType: "luminance" }}>
        <rect width="2100" height="1300" fill="white" /><use href={`#liquid-circle-${id}`} fill={`url(#liquid-black-${id})`} />
      </mask>
      <filter ref={filterRef} id={`liquid-filter-${id}`} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".014 .019" numOctaves="1" seed="7" result="noise" />
        <feComponentTransfer in="noise" result="liquidNoise"><feFuncR type="linear" slope="2.2" intercept="-.6" /><feFuncG type="linear" slope="2.2" intercept="-.6" /></feComponentTransfer>
        <feDisplacementMap ref={displacementRef} in="SourceGraphic" in2="liquidNoise" scale="0" xChannelSelector="R" yChannelSelector="G" />
      </filter>
      <filter id={`glow-${id}`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation="3" /></filter></defs>
    <g ref={baseRef}><g id={`liquid-art-${id}`}>
    <path className="main-hero-mark__fill" d={infinityPaths.join(" ")} fillRule="evenodd" />
    {infinityPaths.map((path, index) => <g key={index} style={{ "--glow-delay": `${index * -4.6}s` }}>
      <path className="main-hero-mark__glow main-hero-mark__glow--soft" d={path} pathLength="1000" filter={`url(#glow-${id})`} />
      <path className="main-hero-mark__glow" d={path} pathLength="1000" />
    </g>)}
    </g></g>
    <g ref={patchRef} className="main-hero-liquid-patch" style={{ display: "none" }} mask={`url(#liquid-local-${id})`}>
      <g ref={patchMoveRef}><g filter={`url(#liquid-filter-${id})`}><use ref={sourceRef} href={`#liquid-art-${id}`} /></g></g>
    </g>
  </svg>;
}
