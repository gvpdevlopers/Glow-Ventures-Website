import { useState } from "react";
import { clientLogos } from "./clientLogos";

/**
 * Slow, edge-faded logo band. It never pauses on hover (it froze while people scrolled past);
 * keyboard focus pauses it and a tap or click toggles it. Duplicate track is hidden from assistive tech.
 */
export default function LogoMarquee({ label = "Brands we’ve worked with", className = "", style }) {
  const [paused, setPaused] = useState(false);
  const row = hidden => <ul className="gh-marquee__group" aria-hidden={hidden || undefined}>
    {clientLogos.map(logo => <li key={logo.name} style={{ "--logo-scale": logo.scale }}>
      <img src={`/clients/${logo.file}`} alt={hidden ? "" : logo.name} width="160" height="64" loading="lazy" decoding="async" />
    </li>)}
  </ul>;
  return <div className={`gh-marquee ${className}`.trim()} style={style}>
    <p className="gh-marquee__label">{label}</p>
    <div className="gh-marquee__window" role="region" aria-label={`${label}. Scrolling stops while this area is focused.`} tabIndex={0}
      data-paused={paused ? "true" : undefined} onClick={() => setPaused(value => !value)}>
      <div className="gh-marquee__track">{row(false)}{row(true)}</div>
    </div>
  </div>;
}
