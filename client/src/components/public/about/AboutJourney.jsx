import { useState } from "react";
import { m as motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Search, Play, Heart, MessageCircle, Bookmark } from "lucide-react";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";
import "../../../styles/about-journey.css";

const moments = [
  { label: "The first impression", channel: "Advertising", action: "An ad catches their attention.", title: "Give people a reason to stop.", description: "A clear message and considered creative introduce your brand in a way people can recognise again.", kind: "ad" },
  { label: "The closer look", channel: "Search", action: "They search for your brand.", title: "Make the next discovery feel familiar.", description: "Search content should reinforce what caught their attention, with useful answers and a consistent voice.", kind: "search" },
  { label: "The next step", channel: "Website", action: "They explore what you offer.", title: "Carry the promise through to the page.", description: "Clear information, thoughtful design and a straightforward journey help people understand what to do next.", kind: "website" },
  { label: "The lasting impression", channel: "Content & video", action: "They spend time with your content.", title: "Build on the story they already know.", description: "Content adds context and personality, helping people get to know the brand behind the offer.", kind: "video" },
];

function BrandMark() {
  return <svg viewBox={infinityViewBox} aria-hidden="true"><path d={infinityPaths.join(" ")} fillRule="evenodd" /></svg>;
}

function JourneyPreview({ kind }) {
  return <div className={`gaj-preview gaj-preview--${kind}`} aria-hidden="true">
    {kind === "ad" && <div className="gaj-social"><div className="gaj-profile"><BrandMark /><div><strong>Your brand</strong><span>Sponsored</span></div><i>•••</i></div><div className="gaj-ad-creative"><BrandMark /><span>Good things.<br /><em>Worth finding.</em></span><small>A different way to see your brand.</small></div><div className="gaj-social-tools"><Heart size={18} /><MessageCircle size={18} /><Bookmark size={18} /></div><p><strong>Your brand</strong> A story worth a closer look.</p></div>}
    {kind === "search" && <div className="gaj-search-art"><div className="gaj-search-field"><Search size={18} /><span>Your brand</span><i /></div><div className="gaj-search-result"><small>YOURBRAND.COM</small><h4>Your brand. One clear story.</h4><p>Discover what we do, what we believe<br />and how we can help.</p><div><span>About us</span><span>What we do</span><span>Get in touch</span></div></div><div className="gaj-search-echo"><i /><i /><i /></div></div>}
    {kind === "website" && <div className="gaj-website"><div className="gaj-browser-top"><i /><i /><i /><span>yourbrand.com</span></div><div className="gaj-website-nav"><strong>Your brand</strong><span>About&nbsp;&nbsp; Contact</span></div><div className="gaj-website-body"><small>GOOD TO SEE YOU HERE.</small><h4>Same promise.<br /><em>Next step.</em></h4><p>A clear story. A considered experience.</p><span className="gaj-mock-button">Let’s talk <ArrowUpRight size={13} /></span><BrandMark /></div></div>}
    {kind === "video" && <div className="gaj-film"><div className="gaj-film-label"><span>Your brand</span><span>BRAND FILM</span></div><BrandMark /><h4>One story.<br /><em>Every frame.</em></h4><div className="gaj-play"><Play size={24} fill="currentColor" /></div><div className="gaj-film-timeline"><span /><small>00:15 / 00:45</small></div></div>}
  </div>;
}

export default function AboutJourney() {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const moment = moments[active];
  const reveal = delay => ({ initial: reduced ? false : { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: .12 }, transition: { duration: reduced ? 0 : .55, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] } });
  return <section className="gaj-section" aria-labelledby="gab-journey-title">
    <div className="gaj-inner">
      <motion.div className="gaj-heading" {...reveal(0)}><div><p className="gaj-eyebrow">Through your customer’s eyes</p><h2 id="gab-journey-title">Four touchpoints.<br /><em>One impression.</em></h2></div><p>An ad sparks interest. A search builds context. Your website and content help people decide. The experience should feel connected at every step.</p></motion.div>
      <motion.div className="gaj-explorer" {...reveal(.06)}>
        <div className="gaj-controls" role="group" aria-label="Explore the customer journey">
          {moments.map((item, index) => <button key={item.kind} type="button" className="gaj-step" aria-pressed={active === index} aria-controls="gaj-current-moment" onClick={() => setActive(index)} onFocus={() => setActive(index)} onPointerEnter={event => { if (event.pointerType === "mouse") setActive(index); }}><span className="gaj-number">0{index + 1}</span><span className="gaj-step-copy"><small>{item.label}</small><strong>{item.channel}</strong><span>{item.action}</span></span><ArrowUpRight size={18} aria-hidden="true" /></button>)}
          <p className="gaj-control-note">Different places. The same brand.</p>
        </div>
        <div className="gaj-stage" id="gaj-current-moment" role="region" aria-label="Selected touchpoint">
          <div className="gaj-stage-meta" aria-hidden="true"><span>THE CUSTOMER JOURNEY</span><span>0{active + 1} / 04</span></div>
          <motion.div key={moment.kind} className="gaj-stage-content" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .28 }}>
            <JourneyPreview kind={moment.kind} />
            <div className="gaj-stage-caption" aria-live="polite" aria-atomic="true"><h3>{moment.title}</h3><p>{moment.description}</p></div>
          </motion.div>
        </div>
      </motion.div>
      <motion.div className="gaj-takeaway" {...reveal(0)}><p>When the message changes between channels, customers have to piece your brand together.</p><h3>A shared brief makes<br /><em>each experience build on the last.</em></h3></motion.div>
    </div>
  </section>;
}
