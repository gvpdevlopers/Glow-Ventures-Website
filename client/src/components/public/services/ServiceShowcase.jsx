import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Reveal from "../home/HomeReveal";
import ArrowLink from "../ArrowLink";
import { serviceDetails } from "./serviceDetails";
import { caseStudies } from "../../../data/caseStudies";
import "../../../styles/service-showcase.css";

// Each area is shown with a real project from that area (covers from data/caseStudies).
const AREAS = [
  { key: "marketing", summary: "Ads, social media and PR that put your business in front of the right people.", project: "swagat-anmol-residences" },
  { key: "seo", summary: "Help the people already searching for what you offer find you first.", project: "the-cove-pelican-waters-seo" },
  { key: "content", summary: "Shoots, reels, design and words that give your message a voice people remember.", project: "shoots-reels-and-ads-palanpur" },
  { key: "development", summary: "Websites and online stores built around what your customers came to do.", project: "8mm-premium-audio-store" },
].map(area => {
  const detail = serviceDetails.find(item => item.key === area.key);
  const study = caseStudies.find(item => item.slug === area.project);
  return { ...area, slug: detail.slug, name: detail.name, scope: detail.scope.map(item => item.title), client: study.client, image: study.cover.src.replace(/\.webp$/, "-800.webp") };
});

/**
 * The four service areas as large rows. On a desktop mouse, a preview of a real project for the
 * row under the pointer floats beside the cursor; touch screens get the rows alone.
 */
export default function ServiceShowcase() {
  const listRef = useRef(null);
  const frame = useRef(0);
  const [active, setActive] = useState(null);

  const follow = event => {
    if (event.pointerType !== "mouse") return;
    const list = listRef.current;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const box = list.getBoundingClientRect();
      const x = clientX - box.left;
      // The preview sits to the right of the pointer, and flips left near the right edge.
      list.style.setProperty("--px", `${(x > box.width - 340 ? x - 328 : x + 28).toFixed(1)}px`);
      list.style.setProperty("--py", `${(clientY - box.top).toFixed(1)}px`);
    });
  };

  return <section className="gv-section gss" aria-labelledby="gss-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <p className="gv-eyebrow">Our capabilities</p>
          <h2 id="gss-title" className="gv-h2">Every discipline. <span className="gv-soft">One team.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gv-section-head__aside">
          <p className="gv-lead">Start with the one that matters most now. The others work from the same brief when you need them.</p>
        </Reveal>
      </header>

      <div ref={listRef} className="gss__list" data-active={active ?? undefined} onPointerMove={follow} onPointerLeave={() => setActive(null)}>
        <div className="gss__preview" aria-hidden="true">
          {AREAS.map(area => <figure key={area.key} className="gss__shot" data-on={active === area.key || undefined}>
            <img src={area.image} alt="" width="800" height="533" loading="lazy" decoding="async" />
            <figcaption>{area.client}</figcaption>
          </figure>)}
        </div>

        {AREAS.map((area, index) => <Reveal key={area.key} y={18} delay={index * .06} amount={.3}>
          <Link to={`/services/${area.slug}`} className="gss__row" style={{ "--tint": `var(--gv-tint-${area.key === "development" ? "web" : area.key})` }}
            onPointerEnter={event => { if (event.pointerType === "mouse") setActive(area.key); }}
            onFocus={() => setActive(null)}>
            <span className="gss__n" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <h3 className="gss__name">{area.name}</h3>
            <div className="gss__body">
              <p>{area.summary}</p>
              <ul className="gss__scope" aria-label={`Inside ${area.name}`}>{area.scope.map(item => <li key={item}>{item}</li>)}</ul>
            </div>
            <span className="gss__go" aria-hidden="true"><ArrowUpRight /></span>
          </Link>
        </Reveal>)}
      </div>
      <ArrowLink className="gss__more" to="/services?category=all#service-catalogue">Browse all services &amp; starting prices</ArrowLink>
    </div>
  </section>;
}
