import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Search, Play, Heart, MessageCircle, Bookmark, ArrowDown, Camera } from "lucide-react";
import "../styles/about-editorial.css";

const touchpoints = [
  { title: "Instagram ad", caption: "She sees your ad.", kind: "ad" },
  { title: "Brand search", caption: "She searches your name.", kind: "search" },
  { title: "Website", caption: "She reads your site.", kind: "website" },
  { title: "Video", caption: "She watches your video.", kind: "video" },
];
const principles = [
  ["Goals before services.", "We ask what you want to move before we suggest anything to buy."],
  ["Only what helps.", "If you don’t need a service, we’ll say so."],
  ["One story everywhere.", "Your ad, your content and your website sound like the same brand."],
  ["Plain reporting.", "Clear scope, clear numbers and one person who picks up the phone."],
  ["Always testing.", "We read the results and change what isn’t working."],
];

// Provisional editorial content. Replace these drafts with founder-approved details.
const founderDraft = [
  "We believe good marketing starts with people understanding each other.",
  "When advertising, content, search and the website follow different plans, the customer has to join the dots.",
  "Our aim is to bring that thinking together around one brief, with one team responsible for how it all connects.",
  "That is the agency we want to build: clear in its thinking, connected in its work, and focused on the business behind the brand.",
];
const clientDrafts = [
  ["A brand ready to launch.", "An e-commerce business bringing its store, content and launch campaigns together."],
  ["A business ready to be found.", "A service business that needs search, its website and its message to work together."],
  ["A company ready for its next chapter.", "A growing business whose website and marketing need to catch up with where it is now."],
];
const teamDrafts = ["Strategy & client partnerships", "Marketing, search & content", "Design & development"];

function Eyebrow({ children, number }) {
  return <p className="gab-eyebrow"><span aria-hidden="true">{number}</span>{children}</p>;
}

function TouchpointArt({ kind }) {
  return (
    <div className={`gab-art gab-art-${kind}`} aria-hidden="true">
      {kind === "ad" && <div className="gab-social"><div className="gab-social-profile"><i /><span /><b /></div><div className="gab-ad-image"><span>One<br />story.</span><i /></div><div className="gab-social-actions"><Heart size={14} /><MessageCircle size={14} /><Bookmark size={14} /></div></div>}
      {kind === "search" && <div className="gab-search"><div><Search size={17} /><span>Your brand</span><i /></div><b /><b /><b /></div>}
      {kind === "website" && <div className="gab-browser"><div className="gab-browser-bar"><i /><i /><i /><span /></div><div className="gab-site-content"><span>One<br />direction.</span><i /><b /><b /></div></div>}
      {kind === "video" && <div className="gab-video"><div className="gab-video-scene"><span>The same<br />feeling.</span><i className="gab-play"><Play size={18} fill="currentColor" /></i></div><div className="gab-video-track"><span /><i /><b /></div></div>}
    </div>
  );
}

export default function About() {
  const rootRef = useRef(null);
  const journeyRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    const journey = journeyRef.current;
    const cards = [...journey.querySelectorAll(".gab-touchpoint")];
    if (!("IntersectionObserver" in window)) return;
    const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.dataset.shown = "true";
        reveal.unobserve(entry.target);
      }
    }), { threshold: .1 });
    root.querySelectorAll("[data-gab-reveal]").forEach(node => {
      node.dataset.shown = "false";
      reveal.observe(node);
    });
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = false;
    const paint = () => {
      frame = 0;
      const bounds = journey.getBoundingClientRect();
      const progress = preference.matches ? 1 : Math.max(0, Math.min(1, (innerHeight * .8 - bounds.top) / (bounds.height * .7 + innerHeight * .25)));
      journey.style.setProperty("--gab-progress", progress);
      cards.forEach((card, index) => {
        card.dataset.lit = String(preference.matches || progress >= index / 4);
      });
    };
    const schedule = () => { if (visible && !frame) frame = requestAnimationFrame(paint); };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: "100px" });
    observer.observe(journey);
    paint();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", schedule);
    return () => {
      reveal.disconnect(); observer.disconnect(); cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <div className="gab-about" ref={rootRef}>
      <section className="gab-hero gab-wrap" aria-labelledby="gab-title">
        <Eyebrow number="01">About Glow Ventures</Eyebrow>
        <h1 id="gab-title">We think your marketing, content and website should <span>answer to the same brief.</span></h1>
        <div className="gab-hero-bottom"><p>Glow Ventures is a digital agency working across Marketing &amp; PR, SEO, Content and Development. We started in 2017, and we’ve built one team to do what most brands split across four.</p><Link className="gab-button" to="/contact">Book a free consultation <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
        <a className="gab-discover" href="#gab-journey-title">Follow the customer <ArrowDown size={15} aria-hidden="true" /></a>
      </section>

      <section className="gab-journey gab-section" aria-labelledby="gab-journey-title">
        <div className="gab-wrap"><Eyebrow number="02">How we see it</Eyebrow><h2 className="gab-heading" id="gab-journey-title" data-gab-reveal>Follow one customer<br /><span>and you’ll see the problem.</span></h2>
          <p className="gab-journey-intro" data-gab-reveal>She sees your ad on Instagram. That evening she searches your brand name. She reads two pages of your site, watches one video, and decides whether you look like the real thing.</p>
          <ol className="gab-touchpoints" ref={journeyRef}>
            {touchpoints.map((item, index) => <li className="gab-touchpoint" key={item.kind}><div className="gab-touchpoint-label"><span>0{index + 1}</span><h3>{item.title}</h3></div><TouchpointArt kind={item.kind} /><p>{item.caption}</p></li>)}
          </ol>
          <div className="gab-journey-story" data-gab-reveal><p>That is four touchpoints and four different jobs: advertising, search, content and website. If they come from four different teams, she notices. The tone shifts, the offer changes, the page doesn’t match the ad.</p><div><p className="gab-conclusion">If they come from one team, she doesn’t notice anything.<br /><strong>She just buys.</strong></p><p className="gab-idea">That is the idea behind Glow Ventures.</p></div></div>
        </div>
      </section>

      <section className="gab-founder gab-section gab-wrap" aria-labelledby="gab-founder-title"><Eyebrow number="03">Why we started</Eyebrow><div className="gab-founder-grid"><div className="gab-founder-year" aria-hidden="true">2017<span>THE STARTING POINT</span></div><div className="gab-founder-copy" data-gab-reveal><span className="gab-draft-label">Draft founder statement · awaiting approval</span><h2 className="gab-heading" id="gab-founder-title">One brief.<br /><span>A better way to work.</span></h2><div className="gab-founder-text">{founderDraft.map(line => <p key={line}>{line}</p>)}</div><p className="gab-founder-note">Provisional wording. Founder names and personal history to be added.</p></div></div></section>

      <section className="gab-principles gab-section" aria-labelledby="gab-principles-title"><div className="gab-wrap"><div className="gab-section-heading" data-gab-reveal><Eyebrow number="04">Principles</Eyebrow><h2 className="gab-heading" id="gab-principles-title">Five rules<br /><span>we work by.</span></h2></div><ol className="gab-principle-list">{principles.map(([title, description], index) => <li key={title} data-gab-reveal><span className="gab-principle-number" aria-hidden="true">0{index + 1}</span><h3>{title}</h3><p>{description}</p></li>)}</ol></div></section>

      <section className="gab-clients gab-section gab-wrap" aria-labelledby="gab-clients-title"><Eyebrow number="05">Who we work with</Eyebrow><h2 className="gab-heading gab-clients-title" id="gab-clients-title" data-gab-reveal>Brands that need more than one channel <span>to pull their weight.</span></h2><div className="gab-draft-heading"><span className="gab-draft-label">Illustrative situations · draft content</span><p>These examples will be replaced with verified client profiles.</p></div><div className="gab-client-situations">{clientDrafts.map(([title, description], index) => <article key={title} data-gab-reveal><span aria-hidden="true">0{index + 1}</span><h3>{title}</h3><p>{description}</p></article>)}</div></section>

      <section className="gab-team gab-section" aria-labelledby="gab-team-title"><div className="gab-wrap"><div className="gab-section-heading" data-gab-reveal><Eyebrow number="06">The team</Eyebrow><h2 className="gab-heading" id="gab-team-title">The people<br /><span>doing the work.</span></h2></div><div className="gab-team-photo" data-gab-reveal><Camera size={28} strokeWidth={1} aria-hidden="true" /><span>Real team photography to be added</span><p>A space for the people behind the work.</p></div><div className="gab-team-grid">{teamDrafts.map(role => <div key={role}><span className="gab-team-name">Name to be added</span><span>{role}</span><small>Role placeholder</small></div>)}</div><p className="gab-team-note">Team names, roles, size and location to be confirmed.</p></div></section>

      <section className="gab-cta gab-section" aria-labelledby="gab-cta-title"><div className="gab-wrap"><Eyebrow number="07">Your next move</Eyebrow><div className="gab-cta-heading" data-gab-reveal><h2 className="gab-heading" id="gab-cta-title">Let’s look at<br /><span>your setup.</span></h2><ArrowUpRight strokeWidth={.8} aria-hidden="true" /></div><div className="gab-cta-bottom"><p>Tell us what you’re running today and what isn’t working. We’ll tell you what we’d change first.</p><div className="gab-cta-actions"><Link className="gab-button" to="/contact">Book a free consultation <ArrowUpRight size={18} aria-hidden="true" /></Link><Link className="gab-link" to="/services">See our services <ArrowUpRight size={18} aria-hidden="true" /></Link></div></div></div></section>
    </div>
  );
}
