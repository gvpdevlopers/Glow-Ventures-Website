import { ArrowUpRight } from "lucide-react";
import "../../../styles/content-needs.css";

const needs = [
  { title: "Something new to share", description: "A product, an offer or an announcement that needs a clear idea and the right creative." },
  { title: "A feed that feels like you", description: "Social posts and graphics with a consistent voice, rather than a different look every time." },
  { title: "A story made for motion", description: "Reels and animated graphics that turn your message into something people can watch." },
];

export default function ContentNeeds() {
  return (
    <section className="gcn-section" aria-labelledby="gcn-title">
      <div className="gcn-inner">
        <div className="gcn-intro">
          <p className="gsd-eyebrow">What we help with</p>
          <h2 id="gcn-title">More to say.<br /><em>A clearer way to say it.</em></h2>
          <p className="gcn-description">You know your business. We help turn what matters about it into content your audience can understand and recognise.</p>
          <div className="gcn-type-study" aria-hidden="true">
            <span className="gcn-study-label">FROM THE FIRST WORD TO THE FINAL FRAME</span>
            <div><span>Words.</span><em>Design.</em><span>Motion<ArrowUpRight size={26} strokeWidth={1.3}/></span></div>
          </div>
        </div>
        <ol className="gcn-needs">
          {needs.map((need, index) => (
            <li key={need.title}>
              <span className="gcn-number" aria-hidden="true">0{index + 1}</span>
              <div><h3>{need.title}</h3><p>{need.description}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
