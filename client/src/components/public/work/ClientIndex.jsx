import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import Reveal from "../home/HomeReveal";
import { clientWork } from "../../../data/clientWork";

function ClientRow({ client }) {
  const inner = <>
    <span className="gw-client__name">{client.name}</span>
    <span className="gw-client__place">{client.place}</span>
    <span className="gw-client__work">{client.work}</span>
    <span className="gw-client__go" aria-hidden="true">{client.case ? <ArrowRight /> : client.href ? <ArrowUpRight /> : null}</span>
  </>;
  if (client.case) return <Link className="gw-client" to={`/work/${client.case}`}>{inner}<span className="gv-sr-only">, read the case study</span></Link>;
  if (client.href) return <a className="gw-client" href={client.href} target="_blank" rel="noopener noreferrer">{inner}<span className="gv-sr-only">, opens Instagram in a new tab</span></a>;
  return <div className="gw-client">{inner}</div>;
}

export default function ClientIndex({ groups = clientWork, id = "client-index-title", title, intro }) {
  return <section className="gv-section gw-clients" aria-labelledby={id}>
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <p className="gv-eyebrow">Client index</p>
          <h2 id={id} className="gv-h2">{title ?? <>Who we’ve worked with, <span className="gv-soft">by discipline.</span></>}</h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gv-section-head__aside">
          <p className="gv-lead">{intro ?? "A selection of recent clients in India and abroad, grouped by what we did for them."}</p>
        </Reveal>
      </header>
      <div className="gw-clients__groups">
        {groups.map(group => <Reveal key={group.key} y={18} amount={.15} className="gw-clients__group">
          <div className="gw-clients__head">
            <h3>{group.title}</h3>
            <p>{group.intro}</p>
            <span className="gw-clients__count" aria-hidden="true">{String(group.clients.length).padStart(2, "0")}</span>
          </div>
          <ul className="gw-clients__list">
            {group.clients.map(client => <li key={client.name}><ClientRow client={client} /></li>)}
          </ul>
        </Reveal>)}
      </div>
    </div>
  </section>;
}
