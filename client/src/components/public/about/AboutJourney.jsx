import { useEffect, useRef, useState } from "react";
import { m as motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Search, Heart, MessageCircle, Bookmark } from "lucide-react";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";
import "../../../styles/about-journey.css";

const moments = [
  { label: "The first impression", channel: "Advertising", action: "An ad catches their attention.", title: "Give people a reason to stop.", description: "A focused message and distinctive creative make the first few seconds count.", kind: "ad" },
  { label: "The closer look", channel: "Search", action: "They search for your brand.", title: "Turn curiosity into confidence.", description: "Show up with useful answers when people search, compare and look for reasons to trust you.", kind: "search" },
  { label: "The next step", channel: "Website", action: "They explore what you offer.", title: "Make the next step feel easy.", description: "A clear offer, thoughtful product imagery and an obvious next step turn a closer look into a reason to explore.", kind: "website" },
  { label: "The lasting impression", channel: "Content & video", action: "They spend time with your content.", title: "Give them something to remember.", description: "Stories, films and useful content give people a deeper reason to spend time with your business.", kind: "video" },
];

function BrandMark() {
  return <svg viewBox={infinityViewBox} aria-hidden="true"><path d={infinityPaths.join(" ")} fillRule="evenodd" /></svg>;
}

function JourneyPreview({ kind }) {
  return <div className={`gaj-preview gaj-preview--${kind}`} aria-hidden="true">
    {kind === "ad" && <div className="gaj-social"><div className="gaj-profile"><BrandMark /><div><strong>Your brand</strong><span>Sponsored</span></div><i>•••</i></div><div className="gaj-ad-creative gaj-photo-creative"><img src="/work/journey-product.webp" width="667" height="1000" alt="" loading="lazy" decoding="async" /><span>A little care.<br /><em>Every day.</em></span><small>A skincare campaign concept.</small></div><div className="gaj-social-tools"><Heart size={18} /><MessageCircle size={18} /><Bookmark size={18} /></div><p><strong>Your brand</strong> A story worth a closer look.</p></div>}
    {kind === "search" && <div className="gaj-search-art"><div className="gaj-search-field"><Search size={18} /><span>Your brand</span><i /></div><div className="gaj-search-result"><small>YOURBRAND.COM</small><h4>Your brand. One clear story.</h4><p>Discover what we do, what we believe<br />and how we can help.</p><div><span>About us</span><span>What we do</span><span>Get in touch</span></div></div><div className="gaj-search-discover"><img src="/work/journey-product.webp" alt="" loading="lazy" width="100" height="100" /><div><small>DISCOVER MORE</small><strong>The details behind the promise.</strong><span>Useful answers. A closer look.</span></div></div></div>}
    {kind === "website" && <div className="gaj-website gaj-website--real gaj-product-site"><div className="gaj-browser-top"><i /><i /><i /><span>YOUR BRAND / WEBSITE CONCEPT</span></div><div className="gaj-product-landing"><div className="gaj-product-copy"><span>THE DAILY EDIT</span><h4>A little care.<br /><em>Every day.</em></h4><p>Thoughtful essentials.<br />Time for yourself.</p><span className="gaj-product-cta">Explore the collection <ArrowUpRight size={10} /></span></div><img src="/work/journey-product.webp" width="667" height="1000" alt="" loading="lazy" decoding="async" /></div><span className="gaj-real-website-note">PRODUCT LANDING PAGE / CONCEPT</span></div>}

    {kind === "video" && <div className="gaj-film gaj-film--photo"><img className="gaj-film-photo" src="/work/journey-product.webp" width="667" height="1000" alt="" loading="lazy" decoding="async" /><div className="gaj-film-label"><span>STORIES IN MOTION</span><span>CONTENT CONCEPT</span></div><h4>Small rituals.<br /><em>Lasting impressions.</em></h4><div className="gaj-film-timeline"><span /><small>CREATIVE DIRECTION / 01</small></div></div>}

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
      <motion.div className="gaj-heading" {...reveal(0)}><div><p className="gaj-eyebrow">Think like your customer for a second</p><h2 id="gab-journey-title">Catch their attention.<br /><em>Earn their interest.</em></h2></div><p>People rarely decide at first sight. From the ad that stops a scroll to the answers that build confidence, each encounter should give them a reason to look closer.</p></motion.div>
      <motion.div ref={explorerRef} className="gaj-explorer" data-playing={playing} data-motion={motionEnabled} {...reveal(.06)}
        onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
        <div className="gaj-controls" role="group" aria-label="Explore the customer journey">
          {moments.map((item, index) => <button key={item.kind} type="button" className="gaj-step" aria-label={`${item.channel}: ${item.action}`} aria-pressed={active === index} aria-controls="gaj-current-moment" onClick={() => setActive(index)} onFocus={() => setActive(index)} onPointerEnter={event => { if (event.pointerType === "mouse") setActive(index); }}><span className="gaj-number">0{index + 1}</span><span className="gaj-mobile-label" aria-hidden="true">{["Ads", "Search", "Website", "Content"][index]}</span><span className="gaj-step-copy"><small>{item.label}</small><strong>{item.channel}</strong><span>{item.action}</span></span><ArrowUpRight size={18} aria-hidden="true" />{active === index && <span key={item.kind} className="gaj-step-progress" aria-hidden="true" />}</button>)}
        </div>
        <div className="gaj-stage" id="gaj-current-moment" role="region" aria-label="Selected touchpoint"
          onPointerDown={event => { if (event.pointerType === "touch") swipeStart.current = { x:event.clientX, y:event.clientY }; }}
          onPointerCancel={() => { swipeStart.current=null; }}
          onPointerUp={event => { const point=swipeStart.current; swipeStart.current=null; if (!point) return; const dx=event.clientX-point.x,dy=event.clientY-point.y; if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.3) setActive(current=>(current+(dx<0 ? 1 : moments.length-1))%moments.length); }}>
          <div className="gaj-stage-meta" aria-hidden="true"><span>0{active + 1} / 04</span></div>
          <p className="gaj-mobile-context">{moment.action}</p>
          <motion.div key={moment.kind} className="gaj-stage-content" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .28 }}>
            <JourneyPreview kind={moment.kind} />
          </motion.div>
          <div className="gaj-stage-caption" aria-live={playing ? "off" : "polite"} aria-atomic="true"><h3>{moment.title}</h3><p>{moment.description}</p></div>
        </div>
        <nav className="gaj-mobile-navigation" aria-label="Change customer touchpoint"><button type="button" onClick={()=>setActive(current=>(current+moments.length-1)%moments.length)}><ArrowLeft size={16} aria-hidden="true" />Previous</button><span aria-hidden="true">0{active+1} / 04</span><button type="button" onClick={()=>setActive(current=>(current+1)%moments.length)}>Next<ArrowRight size={16} aria-hidden="true" /></button></nav>
      </motion.div>
    </div>
  </section>;
}
