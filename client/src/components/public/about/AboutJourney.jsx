import { useEffect, useRef, useState } from "react";
import { m as motion, useInView, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Search } from "lucide-react";
import "../../../styles/about-journey.css";

// Every preview is real work for 8mm, a premium audio retailer (see the case study).
const CASE_STUDY = "/work/8mm-premium-audio-store";
const moments = [
  { label: "The first impression", channel: "Advertising", action: "An ad catches their attention.", title: "Give people a reason to stop.", description: "For 8mm, Meta and Google ads send each audience straight to the speaker, headphone or collection they care about, not the home page.", kind: "ad" },
  { label: "The closer look", channel: "Search", action: "They search for your brand.", title: "Turn curiosity into confidence.", description: "Collection and product pages written for real searches help 8mm show up when people look for a brand, a model or the dealer itself.", kind: "search" },
  { label: "The next step", channel: "Website", action: "They explore what you offer.", title: "Make the next step feel easy.", description: "A Shopify store organised by category and brand, so buyers can compare speakers, headphones and home theatre in a few taps.", kind: "website" },
  { label: "The lasting impression", channel: "Content & video", action: "They spend time with your content.", title: "Give them something to remember.", description: "Brand, model and use-case detail instead of copied manufacturer text gives buyers a reason to choose an authorised dealer.", kind: "video" },
];

const shot = (name, alt, width, height) => <img src={`/work/cases/${name}-800.webp`} srcSet={`/work/cases/${name}-800.webp 800w, /work/cases/${name}.webp 1600w`} sizes="(max-width: 900px) 92vw, 520px" width={width} height={height} alt={alt} loading="lazy" decoding="async" />;

function JourneyPreview({ kind }) {
  return <div className={`gaj-preview gaj-preview--${kind}`}>
    {kind === "ad" && <figure className="gaj-social gaj-8mm-ad">
      <div className="gaj-profile"><span className="gaj-8mm-avatar" aria-hidden="true">8mm</span><div><strong>8mm</strong><span>Sponsored</span></div><i aria-hidden="true">•••</i></div>
      <img src="/work/cases/8mm-journey-ad.webp" width="800" height="476" alt="8mm artwork: Experience Sound, redefined, with a pair of bookshelf speakers." loading="lazy" decoding="async" />
      <div className="gaj-8mm-cta" aria-hidden="true"><span>8MM.IN</span><b>Shop now</b></div>
      <figcaption><strong>8mm</strong> Bose, Bowers &amp; Wilkins, Bang &amp; Olufsen and Sonos from an authorised dealer, delivered across India.</figcaption>
    </figure>}
    {kind === "search" && <div className="gaj-search-art gaj-8mm-search">
      <div className="gaj-search-field" aria-hidden="true"><Search size={18} /><span>8mm audio</span><i /></div>
      <div className="gaj-search-result"><small>8MM.IN</small><h4>8mm | Speakers, headphones &amp; home theatre</h4><p>Authorised dealer of Bose, Bowers &amp; Wilkins, Bang &amp; Olufsen and Sonos. Cash on delivery and no-cost EMI.</p><div aria-hidden="true"><span>Speakers</span><span>Headphones</span><span>Home theatre</span><span>Brands</span></div></div>
      <div className="gaj-search-discover"><img src="/work/cases/8mm-journey-headphones.webp" alt="" width="240" height="240" loading="lazy" decoding="async" /><div><small>FROM 8MM.IN</small><strong>Premium headphones</strong><span>Available only on 8mm.</span></div></div>
    </div>}
    {kind === "website" && <div className="gaj-8mm-shot">{shot("8mm-cover", "The 8mm store on a desktop browser and a phone.", 800, 533)}</div>}
    {kind === "video" && <div className="gaj-8mm-shot">{shot("8mm-mobile", "Three 8mm product and category screens on mobile.", 800, 533)}</div>}
  </div>;
}

export default function AboutJourney() {
  const [active, setActive] = useState(0);
  const reduced = useReducedMotion();
  const explorerRef = useRef(null);
  const swipeStart = useRef(null);
  const inView = useInView(explorerRef, { amount: .2 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => typeof document === "undefined" || !document.hidden);
  const motionEnabled = inView && pageVisible && !reduced;
  const playing = motionEnabled && !hovered && !focused;

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setActive(current => (current + 1) % moments.length), 6500);
    return () => window.clearTimeout(timer);
  }, [playing, active]);

  const moment = moments[active];
  const reveal = delay => ({ initial: reduced ? false : { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: .12 }, transition: { duration: reduced ? 0 : .55, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] } });
  return <section className="gaj-section" aria-labelledby="gab-journey-title">
    <div className="gaj-inner">
      <motion.div className="gaj-heading" {...reveal(0)}><div><p className="gv-eyebrow gaj-eyebrow">The customer journey</p><h2 id="gab-journey-title">Catch their attention.<br /><em>Earn their interest.</em></h2></div><p>People rarely decide at first sight. From the ad that stops a scroll to the answers that build confidence, each encounter should give them a reason to look closer.</p></motion.div>
      <motion.div ref={explorerRef} className="gaj-explorer" data-playing={playing} data-motion={motionEnabled} {...reveal(.06)}
        onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
        <div className="gaj-controls" role="group" aria-label="Explore the customer journey">
          {moments.map((item, index) => <button key={item.kind} type="button" className="gaj-step" aria-pressed={active === index} aria-controls="gaj-current-moment" onClick={() => setActive(index)} onFocus={() => setActive(index)} onPointerEnter={event => { if (event.pointerType === "mouse") setActive(index); }}><span className="gaj-number" aria-hidden="true">0{index + 1}</span><span className="gaj-mobile-label" aria-hidden="true">{["Ads", "Search", "Website", "Content"][index]}</span><span className="gaj-step-copy"><small>{item.label}</small><strong>{item.channel}</strong><span>{item.action}</span></span><ArrowUpRight size={18} aria-hidden="true" />{active === index && <span key={item.kind} className="gaj-step-progress" aria-hidden="true" />}</button>)}
        </div>
        <div className="gaj-stage" id="gaj-current-moment" role="region" aria-label="Selected touchpoint"
          onPointerDown={event => { if (event.pointerType === "touch") swipeStart.current = { x:event.clientX, y:event.clientY }; }}
          onPointerCancel={() => { swipeStart.current=null; }}
          onPointerUp={event => { const point=swipeStart.current; swipeStart.current=null; if (!point) return; const dx=event.clientX-point.x,dy=event.clientY-point.y; if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.3) setActive(current=>(current+(dx<0 ? 1 : moments.length-1))%moments.length); }}>
          <div className="gaj-stage-meta" aria-hidden="true"><span>Example: 8mm, premium audio</span><span>0{active + 1} / 04</span></div>
          <p className="gaj-mobile-context">{moment.action}</p>
          <motion.div key={moment.kind} className="gaj-stage-content" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .28 }}>
            <JourneyPreview kind={moment.kind} />
          </motion.div>
          <div className="gaj-stage-caption" aria-live={playing ? "off" : "polite"} aria-atomic="true"><h3>{moment.title}</h3><p>{moment.description}</p></div>
          <Link className="gaj-case-link" to={CASE_STUDY}>See the 8mm case study <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </div>
        <nav className="gaj-mobile-navigation" aria-label="Change customer touchpoint"><button type="button" onClick={()=>setActive(current=>(current+moments.length-1)%moments.length)}><ArrowLeft size={16} aria-hidden="true" />Previous</button><span aria-hidden="true">0{active+1} / 04</span><button type="button" onClick={()=>setActive(current=>(current+1)%moments.length)}>Next<ArrowRight size={16} aria-hidden="true" /></button></nav>
      </motion.div>
    </div>
  </section>;
}
