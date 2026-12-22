import { Link } from "react-router-dom";
import Reveal from "../home/HomeReveal";
import { clientWork } from "../../../data/clientWork";
import "../../../styles/client-wall.css";

const SHORT = { pr: "PR", content: "Shoots", web: "Web", seo: "SEO", ads: "Ads" };

// Every client once, in the order the owner listed them, with what we did for them.
// Entries that point to the same page (e.g. Soham and Soham Marketing) are one client.
const clients = [...clientWork.flatMap(group => group.clients.map(client => ({ ...client, tag: SHORT[group.key] })))
  .reduce((all, client) => {
    const key = client.href || client.name;
    const known = all.get(key);
    if (known) { if (!known.tags.includes(client.tag)) known.tags.push(client.tag); }
    else all.set(key, { name: client.name, case: client.case, href: client.href, tags: [client.tag] });
    return all;
  }, new Map()).values()];

function Name({ client }) {
  const label = <>{client.name}<span className="gcw__tags">{client.tags.join(" · ")}</span></>;
  if (client.case) return <Link className="gcw__name" to={`/work/${client.case}`}>{label}<span className="gv-sr-only">, read the case study</span></Link>;
  if (client.href) return <a className="gcw__name" href={client.href} target="_blank" rel="noopener noreferrer">{label}<span className="gv-sr-only">, opens Instagram in a new tab</span></a>;
  return <span className="gcw__name">{label}</span>;
}

export default function ClientWall() {
  return <section className="gv-section gcw" aria-labelledby="gcw-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <p className="gv-eyebrow">Clients</p>
          <h2 id="gcw-title" className="gv-h2">Who we’ve <span className="gv-soft">worked with.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gv-section-head__aside">
          <p className="gv-lead">National releases and local launches, in India and abroad. Each label says what we did for them.</p>
        </Reveal>
      </header>
      <Reveal as="ul" y={18} amount={.2} className="gcw__list">
        {clients.map(client => <li key={client.href || client.name}><Name client={client} /></li>)}
      </Reveal>
    </div>
  </section>;
}
