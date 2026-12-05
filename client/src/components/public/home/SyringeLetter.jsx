import { useId } from "react";

/** Decorative letter I; the full headline is announced by its parent. */
export default function SyringeLetter() {
  const id = useId().replace(/:/g, "");
  return <svg className="glow-syringe" viewBox="0 0 66 240" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-metal`} x1="14" y1="0" x2="55" y2="5" gradientUnits="userSpaceOnUse">
        <stop stopColor="#555"/><stop offset=".2" stopColor="#eee"/><stop offset=".36" stopColor="#fff"/><stop offset=".55" stopColor="#969696"/><stop offset=".82" stopColor="#292929"/><stop offset="1" stopColor="#bdbdbd"/>
      </linearGradient>
      <linearGradient id={`${id}-cap`} x2="0" y2="1"><stop stopColor="#fff"/><stop offset=".45" stopColor="#bdbdbd"/><stop offset="1" stopColor="#555"/></linearGradient>
      <linearGradient id={`${id}-reflection`} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff" stopOpacity="0"/><stop offset=".5" stopColor="#fff" stopOpacity=".65"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
      </linearGradient>
      <clipPath id={`${id}-surface`}>
        <path d="M28 15h11v46H28z M17 63h33v116q0 7-8 9H25q-8-2-8-9z M25 188h17l-3 14H28z M30 202h7v12h-7z"/>
        <rect x="15" y="9" width="38" height="8" rx="4"/><rect x="9" y="58" width="49" height="7" rx="3.5"/>
      </clipPath>
    </defs>
    {/* Keep the letter advance unchanged; slim and shorten the artwork around
        the needle axis, with a forward tilt around the needle tip to match the headline. */}
    <g transform="rotate(11 20.976 212) translate(0 110) skewX(-7) translate(0 -110) translate(33.5 212) scale(.82 .9) translate(-33.5 -238)" stroke="#bdbdbd" strokeWidth="1">
      <path d="M28 15h11v46H28z" fill={`url(#${id}-metal)`}/>
      <rect x="15" y="9" width="38" height="8" rx="4" fill={`url(#${id}-cap)`}/>
      <path d="M17 63h33v116q0 7-8 9H25q-8-2-8-9z" fill={`url(#${id}-metal)`}/>
      <rect x="9" y="58" width="49" height="7" rx="3.5" fill={`url(#${id}-cap)`}/>
      <path d="M25 188h17l-3 14H28z" fill={`url(#${id}-metal)`}/>
      <path d="M30 202h7v12h-7z" fill={`url(#${id}-metal)`}/>
      <path d="M33.5 214v24" stroke="#eee" strokeWidth="1.4"/>
      <g clipPath={`url(#${id}-surface)`} stroke="none">
        <rect className="glow-syringe-reflection" x="0" y="-50" width="66" height="70" fill={`url(#${id}-reflection)`}/>
      </g>
      <path d="M22 74v96" stroke="#fff" strokeOpacity=".65"/>
      {[86,102,118,134,150,166].map(y=><path key={y} d={`M36 ${y}h9`} stroke="#777" strokeWidth=".8"/>)}
    </g>
  </svg>;
}
