import { useId } from "react";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";

/** Small shaded vector sculptures, kept upright above the shared glass planes. */
function ServiceSculpture({ kind }) {
  const id = useId().replace(/:/g, "");
  const metal = `url(#${id}-metal)`, dark = `url(#${id}-dark)`, glass = `url(#${id}-glass)`;
  return <svg className="services-sculpture" viewBox="0 0 140 110" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-metal`} x1="25" y1="13" x2="106" y2="95" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset=".35" stopColor="#ddd"/><stop offset=".65" stopColor="#8b8b8b"/><stop offset="1" stopColor="#e9e9e9"/></linearGradient>
      <linearGradient id={`${id}-dark`} x1="35" y1="15" x2="100" y2="100" gradientUnits="userSpaceOnUse"><stop stopColor="#656565"/><stop offset=".5" stopColor="#252525"/><stop offset="1" stopColor="#111"/></linearGradient>
      <linearGradient id={`${id}-glass`} x1="42" y1="20" x2="89" y2="75" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".95"/><stop offset=".5" stopColor="#d2d2d2" stopOpacity=".35"/><stop offset="1" stopColor="#fff" stopOpacity=".75"/></linearGradient>
    </defs>
    {kind === 0 && <>
      <path d="M40 56L53 88Q55 92 61 89L69 85 54 52" fill={dark}/>
      <path d="M25 34L89 12 94 72 28 57Q19 46 25 34Z" fill={metal} stroke="#aaa"/>
      <ellipse cx="93" cy="43" rx="16" ry="31" transform="rotate(-7 93 43)" fill={dark} stroke="#ddd" strokeWidth="2"/>
      <ellipse cx="94" cy="42" rx="10" ry="25" transform="rotate(-7 94 42)" fill="#999"/>
      <path d="M94 18Q111 44 98 66Q90 50 94 18Z" fill="#e3e3e3"/>
      <path d="M22 36L35 33 39 58 27 58Q20 49 22 36Z" fill={dark}/>
      <path d="M43 32L77 20" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".8"/>
    </>}
    {kind === 1 && <>
      <path d="M78 68L111 94Q118 98 122 90L120 86 87 60" fill={dark} stroke="#8b8b8b"/>
      <path d="M87 72L113 92" stroke="#aaa" strokeWidth="2" strokeLinecap="round"/>
      <ellipse cx="61" cy="44" rx="32" ry="31" transform="rotate(-24 61 44)" fill={dark} stroke="#aaa"/>
      <ellipse cx="59" cy="41" rx="32" ry="31" transform="rotate(-24 59 41)" fill={metal}/>
      <ellipse cx="59" cy="41" rx="25" ry="24" transform="rotate(-24 59 41)" fill={glass} stroke="#555" strokeWidth="2"/>
      <path d="M42 34Q48 20 63 22" stroke="#fff" strokeWidth="4" strokeLinecap="round"/>
      <path d="M74 27L48 58" stroke="#fff" strokeWidth="7" opacity=".25"/>
    </>}
    {kind === 2 && <>
      <path d="M26 40L111 32 115 84Q115 90 109 91L31 99 25 93Z" fill={dark} stroke="#888"/>
      <path d="M28 39L108 31 111 84 31 93Z" fill="#353535" stroke="#888"/>
      <path d="M25 29L101 10 109 28 29 47Z" fill={metal} stroke="#aaa"/>
      <path d="M35 27L44 43 56 40 46 24ZM62 20L72 36 84 33 74 17ZM88 14L98 30 109 28 101 10Z" fill="#333"/>
      <path d="M34 55L102 48" stroke="#888"/>
      <path d="M40 67L91 62M40 78L75 74" stroke="#aaa" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="31" cy="42" r="3" fill="#ccc"/>
    </>}
    {kind === 3 && <>
      <path d="M32 15L109 23Q113 24 113 29L108 79 27 72Z" fill={metal} stroke="#aaa"/>
      <path d="M37 21L106 28 102 73 33 67Z" fill={dark}/>
      <path d="M27 72L108 79 127 92 46 101 13 85Z" fill={metal} stroke="#aaa"/>
      <path d="M13 85L46 97 127 89 127 94 46 104 13 89Z" fill="#777"/>
      <path d="M33 78L102 84 111 89 45 95Z" fill="#777" stroke="#ddd" strokeWidth=".7"/>
      <path d="M60 35L50 43 58 52M80 37L89 47 78 54M73 33L65 58" stroke="#eee" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </>}
  </svg>;
}

function GlassSlab({ metallic = false }) {
  const id = useId().replace(/:/g, "");
  return <svg className="services-layer-body" viewBox="0 0 400 180" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-surface`} x1="75" y1="20" x2="325" y2="150" gradientUnits="userSpaceOnUse">
        {metallic ? <><stop stopColor="#626262"/><stop offset=".45" stopColor="#353535"/><stop offset="1" stopColor="#191919"/></> : <><stop stopColor="#fff" stopOpacity=".98"/><stop offset=".5" stopColor="#fafafc" stopOpacity=".88"/><stop offset="1" stopColor="#e4e5e9" stopOpacity=".9"/></>}
      </linearGradient>
      <linearGradient id={`${id}-edge`} x1="45" y1="80" x2="350" y2="118" gradientUnits="userSpaceOnUse"><stop stopColor={metallic ? "#353535" : "#dedfe3"}/><stop offset=".42" stopColor={metallic ? "#181818" : "#f9f9fb"}/><stop offset="1" stopColor={metallic ? "#444" : "#bfc1c7"}/></linearGradient>
    </defs>
    <path d="M30 73L139 128Q148 133 160 129L361 76V90Q361 96 351 99L161 149Q149 153 138 147L38 96Q30 92 30 84Z" fill={`url(#${id}-edge)`} stroke={metallic ? "#252525" : "#bfc1c6"} strokeWidth=".7"/>
    <path d="M39 61L239 16Q251 13 262 18L358 67Q370 73 356 79L160 132Q148 136 137 130L38 79Q24 72 39 61Z" fill={`url(#${id}-surface)`} stroke={metallic ? "#737373" : "#fff"} strokeWidth="1.2"/>
    <path d="M39 81L139 133Q148 138 160 134L354 82" stroke={metallic ? "#999" : "#fff"} strokeOpacity=".7" strokeWidth="1.3"/>
    {!metallic && <path d="M57 60L240 20Q250 18 260 23L345 67" stroke="#fff" strokeWidth="2" strokeOpacity=".75"/>}
    {metallic && <svg x="152" y="40" width="87" height="51" viewBox={infinityViewBox} fill="#f3f3f3" transform="rotate(-13 196 65)">{infinityPaths.map(d => <path d={d} key={d}/>)}</svg>}
  </svg>;
}

export default function ServicesLayerStack({ active, enhanced }) {
  return <div className="services-layer-stack" aria-hidden="true" data-enhanced={enhanced}>
    <svg className="services-stack-connections" viewBox="0 0 520 600" preserveAspectRatio="none" fill="none">
      {[0, 1, 2, 3].map(index => <path key={index} data-active={enhanced && active === index} d={`M350 ${206 + index * 112} H385 C440 ${206 + index * 112} 426 300 510 300`} pathLength="1"/>)}
      <circle cx="510" cy="300" r="2.4" fill="#92959b"/>
    </svg>
    <div className="services-layer-cap"><GlassSlab metallic/></div>
    {[0, 1, 2, 3].map(index => <div className="services-glass-layer" key={index} data-active={!enhanced || active === index} style={{ "--layer": index }}>
      <GlassSlab/>
      <ServiceSculpture kind={index}/>
      <span className="services-layer-number">0{index + 1}</span>
    </div>)}
  </div>;
}
