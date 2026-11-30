import { useEffect, useRef } from "react";
import "../../../styles/home-clients.css";

const clients = [
  "Siyaram’s", "Tata Motors", "Prime Video", "Pidilite", "Network18", "HRX",
  "MX Player", "Myntra", "Lufthansa", "Apollo Hospitals", "LG", "Gujarat Tourism",
];

export default function ClientsSection() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!("IntersectionObserver" in window)) return;
    // Content stays visible without JS; animate only once when approaching the viewport.
    section.dataset.reveal = "waiting";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      section.dataset.reveal = "visible";
      observer.disconnect();
    }, { threshold: .08 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="gv-clients" aria-labelledby="gv-clients-title" ref={sectionRef}>
      <div className="gv-clients-inner">
        <header className="gv-clients-heading">
          <p className="gv-clients-eyebrow"><span aria-hidden="true" />Clients</p>
          <h2 id="gv-clients-title">Brands we’ve<br /><span>worked with.</span></h2>
        </header>
        <ul className="gv-clients-grid" aria-label="Brands we have worked with">
          {clients.map((name, index) => (
            <li className="gv-client-mark" key={name} style={{ "--client-order": index }}>
              <span className="gv-client-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <img src={`/clients/client-${String(index + 1).padStart(2, "0")}.webp`} alt={name} width="400" height="180" loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
