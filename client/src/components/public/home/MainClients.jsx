import { HOME_MOTION } from "./homeMotion";
import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import Reveal from "./HomeReveal";
import { Pause, Play } from "lucide-react";
import useClientOrbit from "./useClientOrbit";
import "../../../styles/main-clients.css";

// Approved client logos; original source URLs are recorded in public/clients/sources.json.
const colourFiles = {"1": "client-01-colour.webp", "2": "client-02-colour.svg", "3": "client-03-colour.svg", "4": "client-04-colour.png", "5": "client-05-colour.svg", "6": "client-06-colour.svg", "7": "client-07-colour.svg", "8": "client-08-colour.svg", "9": "client-09-colour.svg", "10": "client-10-colour.svg", "11": "client-11-colour.svg", "12": "client-12-colour.svg", "13": "client-13-colour.png", "14": "client-14-colour.svg", "15": "client-15-colour.svg"};
const groups = [
  [[5, "Network18"], [6, "HRX"], [7, "MX Player"], [8, "Myntra"], [4, "Pidilite"]],
  [[14, "Zydus"], [1, "Siyaram’s"], [2, "Tata Motors"], [3, "Prime Video"], [15, "Vivo"]],
  [[9, "Lufthansa"], [10, "Apollo Hospitals"], [11, "LG"], [12, "Gujarat Tourism"], [13, "T-Series"]],
];
const clients = groups.flat();

export default function MainClients() {
  const ref = useRef(null);
  const [logoMotionPaused, setLogoMotionPaused] = useState(false);
  const reduce = useReducedMotion();
  const sceneRef = useRef(null);
  useClientOrbit(ref, sceneRef, logoMotionPaused);
  return <section ref={ref} className="main-clients" data-logo-motion={logoMotionPaused ? "paused" : "running"} aria-labelledby="main-clients-title">
    <header>
      <Reveal delay={HOME_MOTION.stagger} y={14}><h2 id="main-clients-title">Brands we’ve <em>worked with</em></h2></Reveal>
    </header>
    <Reveal className="client-orbits" y={12} amount={.08}>
      <div ref={sceneRef} className="client-orbit-scene" tabIndex={0} role="region" aria-label={reduce ? "Our 15 client brands" : "Client logo orbit. Use left and right arrow keys to browse. Movement pauses on keyboard focus."}>
        <ul className="client-orbit" aria-label="Our 15 clients">
          {clients.map(([asset, name], index) => <li key={asset} className="client-position" data-orbit-layer={Math.floor(index / 5)} style={{ "--reveal-delay": `${index * 35}ms` }}>
            <div className="client-reveal"><figure className="client-glass">
              <img className="client-logo" data-client={asset} src={`/clients/${colourFiles[asset]}`} alt={name} width="400" height="180" loading="lazy" decoding="async" />
            </figure></div>
          </li>)}
        </ul>
      </div>
      <div className="client-mobile-rows">
        <div className="client-mobile-window">
          {groups.map((group, row) => <div className="client-mobile-row" key={row}>
            <div className="client-mobile-track" style={{ "--row-delay": `${row * 100}ms` }}>
              {[false, true].map(copy => <ul className={`client-mobile-group${copy ? " client-mobile-copy" : ""}`} key={String(copy)} aria-hidden={copy || undefined} aria-label={copy ? undefined : `Client brands, row ${row + 1}`}>
                {group.map(([asset, name]) => <li className="client-mobile-card" key={asset}>
                  <figure className="client-glass"><img className="client-logo" data-client={asset} src={`/clients/${colourFiles[asset]}`} alt={copy ? "" : name} width="400" height="180" loading="lazy" decoding="async" /></figure>
                </li>)}
              </ul>)}
            </div>
          </div>)}
        </div>
      </div>
      <button
        type="button"
        className="client-motion-toggle"
        aria-pressed={logoMotionPaused}
        onClick={() => setLogoMotionPaused(current => !current)}
      >
        {logoMotionPaused ? <Play size={15} aria-hidden="true"/> : <Pause size={15} aria-hidden="true"/>}
        {logoMotionPaused ? "Play logo motion" : "Pause logo motion"}
      </button>
    </Reveal>
  </section>;
}
