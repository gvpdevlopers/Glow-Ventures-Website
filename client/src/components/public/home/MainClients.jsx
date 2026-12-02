import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import ClientOrbitPlatform from "./ClientOrbitPlatform";
import useClientOrbit from "./useClientOrbit";
import "../../../styles/main-clients.css";

// Approved client logos; original source URLs are recorded in public/clients/sources.json.
const assetFiles = { 13: "client-13.png", 14: "client-14.png", 15: "client-15.svg" };
const groups = [
  [[5, "Network18"], [6, "HRX"], [7, "MX Player"], [8, "Myntra"], [4, "Pidilite"]],
  [[14, "Zydus"], [1, "Siyaram’s"], [2, "Tata Motors"], [3, "Prime Video"], [15, "Vivo"]],
  [[9, "Lufthansa"], [10, "Apollo Hospitals"], [11, "LG"], [12, "Gujarat Tourism"], [13, "T-Series"]],
];
const clients = groups.flat();
const entrance = { hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0, transition: { duration: .8, ease: [.22, 1, .36, 1] } } };

export default function MainClients() {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const sceneRef = useRef(null);
  useClientOrbit(ref, sceneRef);
  return <section ref={ref} className="main-clients" aria-labelledby="main-clients-title">
    <motion.header initial={reduce ? false : "hidden"} whileInView="visible" viewport={{ once: true, amount: .5 }} variants={{ visible: { transition: { staggerChildren: .12 } } }}>
      <motion.p className="main-clients-eyebrow" variants={entrance}>CLIENTS</motion.p>
      <motion.h2 id="main-clients-title" variants={entrance}>Brands we’ve <em>worked with</em></motion.h2>
    </motion.header>
    <motion.div className="client-orbits" initial={reduce ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .1 }} transition={{ duration: .9 }}>
      <ClientOrbitPlatform />
      <div ref={sceneRef} className="client-orbit-scene" tabIndex={0} role="region" aria-label={reduce ? "Our 15 client brands" : "Client logo orbit. Use left and right arrow keys to browse. Movement pauses on keyboard focus."}>
        <ul className="client-orbit" aria-label="Our 15 clients">
          {clients.map(([asset, name], index) => <li key={asset} className="client-position" data-orbit-layer={Math.floor(index / 5)} style={{ "--reveal-delay": `${index * 35}ms` }}>
            <div className="client-reveal"><figure className="client-glass">
              <img className={asset === 13 ? "client-logo-native" : undefined} src={`/clients/${assetFiles[asset] || `client-${String(asset).padStart(2, "0")}.webp`}`} alt={name} width="400" height="180" loading="lazy" decoding="async" />
            </figure></div>
          </li>)}
        </ul>
      </div>
    </motion.div>
  </section>;
}
