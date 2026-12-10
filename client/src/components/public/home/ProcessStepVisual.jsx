import { useId } from "react";

/** Small silver studies, using the existing service sculpture's metal/glass language. */
export default function ProcessStepVisual({ step }) {
  const id = useId().replace(/:/g, "");
  const metal = `url(#${id}-metal)`, dark = `url(#${id}-dark)`, glass = `url(#${id}-glass)`;
  return <div className="process-step-visual" aria-hidden="true">
    <svg viewBox="0 0 160 128" fill="none" focusable="false">
      <defs>
        <linearGradient id={`${id}-metal`} x1="30" y1="15" x2="120" y2="108" gradientUnits="userSpaceOnUse"><stop stopColor="#f4f4f4"/><stop offset=".38" stopColor="#b5b5b5"/><stop offset=".68" stopColor="#676767"/><stop offset="1" stopColor="#c8c8c8"/></linearGradient>
        <linearGradient id={`${id}-dark`} x1="30" y1="20" x2="130" y2="108" gradientUnits="userSpaceOnUse"><stop stopColor="#737373"/><stop offset=".55" stopColor="#363636"/><stop offset="1" stopColor="#242424"/></linearGradient>
        <linearGradient id={`${id}-glass`} x1="35" y1="16" x2="95" y2="80" gradientUnits="userSpaceOnUse"><stop stopColor="#a0a0a0" stopOpacity=".28"/><stop offset=".6" stopColor="#737373" stopOpacity=".12"/><stop offset="1" stopColor="#a0a0a0" stopOpacity=".2"/></linearGradient>
      </defs>
      <ellipse cx="82" cy="113" rx="52" ry="7" fill="#080808" opacity=".12"/>
      {step === 0 && <g transform="translate(12 5) scale(1.04)">
        {/* Magnifying glass geometry reused from the original ServicesLayerStack. */}
        <path d="M78 68L111 94Q118 98 122 90L120 86 87 60" fill={dark} stroke="#8b8b8b"/>
        <path d="M87 72L113 92" stroke="#aaa" strokeWidth="2" strokeLinecap="round"/>
        <ellipse cx="61" cy="44" rx="32" ry="31" transform="rotate(-24 61 44)" fill={dark} stroke="#aaa"/>
        <ellipse cx="59" cy="41" rx="32" ry="31" transform="rotate(-24 59 41)" fill={metal}/>
        <ellipse cx="59" cy="41" rx="25" ry="24" transform="rotate(-24 59 41)" fill={glass} stroke="#555" strokeWidth="2"/>
        <path d="M42 34Q48 20 63 22" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".65"/>
        <path d="M74 27L48 58" stroke="#fff" strokeWidth="6" opacity=".13"/>
      </g>}
      {step === 1 && <g strokeLinejoin="round">
        {[0, 1, 2].map(index => <g key={index} transform={`translate(0 ${index * -22})`}>
          <path d="M28 85L91 66 137 85V92L74 112 28 92Z" fill={dark} stroke="#555"/>
          <path d="M28 85L91 66 137 85 74 105Z" fill={index === 2 ? metal : dark} stroke="#949494" strokeWidth=".8"/>
          <path d="M47 83L85 72M58 89L104 76" stroke={index === 2 ? "#555" : "#ccc"} strokeWidth="1.5" opacity=".6"/>
        </g>)}
      </g>}
      {step === 2 && <g strokeLinejoin="round">
        <path d="M43 38L78 66 122 35M78 66L49 100M78 66L124 98" stroke="#8c8c8c" strokeWidth="1.2"/>
        {[[30, 21], [108, 19], [34, 83], [111, 82]].map(([x, y], index) => <g key={index} transform={`translate(${x} ${y})`}>
          <path d="M0 5L16 0 29 8V24L13 30 0 22Z" fill={dark} stroke="#777" strokeWidth=".7"/>
          <path d="M0 5L16 0 29 8 13 14Z" fill={metal}/>
          <path d="M13 14V30L29 24V8Z" fill="#4d4d4d"/>
        </g>)}
        <path d="M63 59L81 52 98 62V82L79 90 63 79Z" fill={dark} stroke="#999"/>
        <path d="M63 59L81 52 98 62 79 70Z" fill={metal}/>
        <path d="M79 70V90L98 82V62Z" fill="#727272"/>
      </g>}
      {step === 3 && <g strokeLinejoin="round">
        {[[32, 74, 30], [66, 52, 48], [100, 29, 67]].map(([x, y, height], index) => <g key={index} transform={`translate(${x} ${y})`}>
          <path d={`M0 5L13 0 28 6V${height}L14 ${height + 5} 0 ${height - 1}Z`} fill={dark} stroke="#737373" strokeWidth=".7"/>
          <path d="M0 5L13 0 28 6 14 11Z" fill={metal}/>
          <path d={`M14 11V${height + 5}L28 ${height}V6Z`} fill="#646464"/>
        </g>)}
        <path d="M28 62L61 39 82 44 119 13M103 13H119V29" stroke="#606060" strokeWidth="2" strokeLinecap="round"/>
      </g>}
    </svg>
  </div>;
}
