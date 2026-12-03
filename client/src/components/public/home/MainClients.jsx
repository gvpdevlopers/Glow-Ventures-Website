import { HOME_MOTION } from "./homeMotion";
import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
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
const entrance = { hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0, transition: { duration: HOME_MOTION.reveal, ease: HOME_MOTION.ease } } };

export default function MainClients() {
  const [paused, setPaused] = useState(false);
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const sceneRef = useRef(null);
  useClientOrbit(ref, sceneRef, paused);
  return <section ref={ref} className="main-clients" data-motion-paused={paused} aria-labelledby="main-clients-title">
    <motion.header initial={reduce ? false : "hidden"} whileInView="visible" viewport={{ once: true, amount: .5 }} variants={{ visible: { transition: { staggerChildren: HOME_MOTION.stagger } } }}>
      <motion.p className="main-clients-eyebrow" variants={entrance}>CLIENTS</motion.p>
      <motion.h2 id="main-clients-title" variants={entrance}>Brands we’ve <em>worked with</em></motion.h2>
    </motion.header>
    <div className="client-motion-controls"><button type="button" aria-pressed={paused} aria-label={paused ? "Resume logo movement" : "Pause logo movement"} onClick={() => setPaused(value => !value)}>{paused ? <Play size={13} aria-hidden="true"/> : <Pause size={13} aria-hidden="true"/>}<span>{paused ? "Resume logos" : "Pause logos"}</span></button></div>
    <motion.div className="client-orbits" initial={reduce ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .1 }} transition={{ duration: HOME_MOTION.reveal }}>
      <div ref={sceneRef} className="client-orbit-scene" tabIndex={0} role="region" aria-label={reduce ? "Our 15 client brands" : "Client logo orbit. Use left and right arrow keys to browse. Movement pauses on keyboard focus."}>
        <ul className="client-orbit" aria-label="Our 15 clients">
          {clients.map(([asset, name], index) => <li key={asset} className="client-position" data-orbit-layer={Math.floor(index / 5)} style={{ "--reveal-delay": `${index * 35}ms` }}>
            <div className="client-reveal"><figure className="client-glass">
              <img className="client-logo" src={`/clients/${colourFiles[asset]}`} alt={name} width="400" height="180" loading="lazy" decoding="async" />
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
                  <figure className="client-glass"><img className="client-logo" src={`/clients/${colourFiles[asset]}`} alt={copy ? "" : name} width="400" height="180" loading="lazy" decoding="async" /></figure>
                </li>)}
              </ul>)}
            </div>
          </div>)}
        </div>
      </div>
    </motion.div>
  </section>;
}
