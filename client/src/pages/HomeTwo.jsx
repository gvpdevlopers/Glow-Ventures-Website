import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Clapperboard, Code2, Compass, Layers, Megaphone, Network, Search, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { ButtonWithIcon } from "../components/ui/button-witn-icon";
import Reveal from "../components/public/home-two/HomeTwoReveal";
import HomeTwoMetrics from "../components/public/home-two/HomeTwoMetrics";
import { infinityPaths, infinityViewBox } from "../assets/glow-infinity-paths";
import "../styles/home-two.css";

const clients = [
  ["Network18", "client-05-colour.svg"], ["HRX", "client-06-colour.svg"],
  ["MX Player", "client-07-colour.svg"], ["Myntra", "client-08-colour.svg"],
  ["Pidilite", "client-04-colour.png"], ["Tata Motors", "client-02-colour.svg"],
  ["Prime Video", "client-03-colour.svg"], ["Vivo", "client-15-colour.svg"],
  ["Siyaram’s", "client-01-colour.webp"], ["Zydus", "client-14-colour.svg"],
  ["Lufthansa", "client-09-colour.svg"], ["Apollo Hospitals", "client-10-colour.svg"],
  ["LG", "client-11-colour.svg"], ["Gujarat Tourism", "client-12-colour.svg"],
  ["T-Series", "client-13-colour.png"],
];
const services = [
  { category: "Marketing & PR", title: "Get in front of the right people.", description: "Meta and Google campaigns to find your audience, plus PR and influencer work to get you talked about.", query: "pr", Icon: Megaphone },
  { category: "SEO", title: "Be the answer when they search.", description: "Keyword research, technical fixes and content that earn you a place in the results, and help you keep it.", query: "seo", Icon: Search },
  { category: "Content", title: "Make something worth watching.", description: "Strategy, scripts, video and creative built to be watched, not scrolled past.", query: "content", Icon: Clapperboard },
  { category: "Development", title: "A website that does its job.", description: "Business sites and online stores on Shopify, WordPress and custom technologies. Fast, clear and built to turn visitors into customers.", query: "development", Icon: Code2 },
];
const steps = [
  { label: "Discover", title: "Start with the right questions.", description: "We look at your business, audience and numbers to understand where you are, where you want to go and what stands in the way.", outcome: "A shared understanding of the opportunity." },
  { label: "Strategize", title: "Give every action a direction.", description: "One connected plan, ranked by impact. You know what we’ll do first, how the pieces fit together and why each priority matters.", outcome: "A focused plan built around your goals." },
  { label: "Execute", title: "Make the plan work together.", description: "Ads, PR, search, content and your website come from the same team, working on the same brief. Ideas move from strategy into the real world.", outcome: "Connected work, with clear ownership." },
  { label: "Improve", title: "Learn from what happens next.", description: "We read the results together, identify what is working and adjust what isn’t. Your plan evolves with your business and its opportunities.", outcome: "Better decisions, informed by the results." },
];
const benefits = [
  ["Everything connected", "Marketing, SEO, PR, content and development working towards the same goals.", Network],
  ["Strategy before execution", "Every activity has a purpose, a direction and a measurable objective.", Compass],
  ["Clear accountability", "One team that understands the bigger picture and takes ownership of the work.", ShieldCheck],
  ["Built for growth", "An approach that evolves with your business, changing priorities and opportunities.", TrendingUp],
];
const providerGroups = [
  [["Marketing & Ads", Megaphone], ["SEO", Search], ["PR", Users]],
  [["Content", Clapperboard], ["Web development", Code2], ["Design", Layers]],
];

function BrandMark({ className = "" }) {
  return <svg className={className} viewBox={infinityViewBox} aria-hidden="true" focusable="false"><path d={infinityPaths.join(" ")} fill="currentColor" fillRule="evenodd" /></svg>;
}

function Label({ children, number }) {
  return <p className="gv2-label"><span aria-hidden="true">{number}</span>{children}</p>;
}

function Actions() {
  return <div className="gv2-actions">
    <ButtonWithIcon asChild><Link to="/contact">Book a free consultation</Link></ButtonWithIcon>
    <ButtonWithIcon className="gv-icon-button--secondary" asChild><Link to="/services">Explore services</Link></ButtonWithIcon>
  </div>;
}

function DisconnectedTeams() {
  return <div className="gv2-network" aria-label="Marketing, SEO, PR, content, web development and design teams around your brand">
    <svg className="gv2-network-lines" viewBox="0 0 600 320" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 7">
      <path d="M145 52C220 52 225 160 300 160M145 160H300M145 268C220 268 225 160 300 160M455 52C380 52 375 160 300 160M455 160H300M455 268C380 268 375 160 300 160" />
    </g></svg>
    {providerGroups.map((group, index) => <div className={`gv2-network-providers gv2-network-providers--${index}`} key={index}>
      {group.map(([label, Icon]) => <div className="gv2-provider" key={label}><Icon size={20} strokeWidth={1.5} aria-hidden="true" /><span>{label}</span></div>)}
    </div>)}
    <div className="gv2-brand-hub"><BrandMark /><span>Your<br />brand</span></div>
    <p className="gv2-network-caption">Multiple efforts. No single direction.</p>
  </div>;
}

function Process() {
  const [active, setActive] = useState(0);
  const select = (index, focus = false) => {
    setActive(index);
    if (focus) document.getElementById(`gv2-process-tab-${index}`)?.focus();
  };
  const onKeyDown = event => {
    const keys = { ArrowRight: (active + 1) % steps.length, ArrowLeft: (active + steps.length - 1) % steps.length, Home: 0, End: steps.length - 1 };
    if (keys[event.key] === undefined) return;
    event.preventDefault();
    select(keys[event.key], true);
  };
  const current = steps[active];
  return <section className="gv2-section gv2-process" id="process" aria-labelledby="gv2-process-title">
    <div className="gv2-container">
      <Reveal className="gv2-section-heading"><div><Label number="03">How we work</Label><h2 id="gv2-process-title">A plan first.<br /><em>Then the work.</em></h2></div><p>A clear process. A shared direction.<br />No complicated handovers.</p></Reveal>
      <Reveal y={12}>
        <div className="gv2-process-tabs" role="tablist" aria-label="Our four-step process" onKeyDown={onKeyDown}>
          {steps.map((step, index) => <button key={step.label} type="button" role="tab" id={`gv2-process-tab-${index}`} aria-controls={`gv2-process-panel-${index}`} aria-selected={active === index} tabIndex={active === index ? 0 : -1} onClick={() => select(index)}>
            <span className="gv2-process-tab-number">0{index + 1}</span><span>{step.label}</span><ArrowUpRight size={18} aria-hidden="true" />
          </button>)}
        </div>
        <div className="gv2-process-panels">{steps.map((step, index) => <div key={step.label} id={`gv2-process-panel-${index}`} className="gv2-process-panel" role="tabpanel" aria-labelledby={`gv2-process-tab-${index}`} aria-hidden={active !== index} inert={active !== index} tabIndex={active === index ? 0 : -1}>
          <span className="gv2-process-big-number" aria-hidden="true">0{index + 1}</span>
          <div className="gv2-process-copy"><h3>{step.title}</h3><p>{step.description}</p><span className="gv2-process-outcome"><Check size={16} strokeWidth={1.6} aria-hidden="true" />{step.outcome}</span></div>
        </div>)}</div>
        <div className="gv2-process-bottom"><span>From understanding to improvement.</span><button type="button" onClick={() => select((active + 1) % steps.length)} aria-label={active === 3 ? "Return to Discover" : `Next step: ${steps[active + 1].label}`}>{active === 3 ? "Back to Discover" : `Next: ${steps[active + 1].label}`}<ArrowRight size={17} aria-hidden="true" /></button><span className="gv2-sr-only" role="status" aria-live="polite">Step {active + 1} of 4: {current.label}</span></div>
      </Reveal>
    </div>
  </section>;
}

export default function HomeTwo() {
  return <div className="gv2-page">
    <section className="gv2-hero" aria-labelledby="gv2-hero-title">
      <div className="gv2-container">
        <Reveal y={8}><p className="gv2-hero-eyebrow"><span>Glow Ventures</span><span>Independent thinking. Since 2017.</span></p></Reveal>
        <div className="gv2-hero-heading-row">
          <Reveal delay={.05} y={16}><h1 id="gv2-hero-title">Connected marketing.<br /><em>Stronger brands.</em></h1></Reveal>
          <Reveal className="gv2-hero-signature" delay={.15} y={8}><BrandMark /><span>One team.<br />One shared direction.</span></Reveal>
        </div>
        <div className="gv2-hero-bottom">
          <Reveal delay={.12}><p className="gv2-hero-description">We bring strategy, marketing, PR, SEO, content and technology together. So every part of your brand works towards the same goal: growth.</p></Reveal>
          <Reveal delay={.2} y={8}><Actions /></Reveal>
        </div>
        <Reveal className="gv2-hero-footnote" delay={.22} y={0}><span>Built around your business. Connected from day one.</span><a href="#clients">Meet the brands<ArrowDown size={15} aria-hidden="true" /></a></Reveal>
      </div>
    </section>

    <section className="gv2-clients" id="clients" aria-labelledby="gv2-clients-title">
      <div className="gv2-container">
        <Reveal className="gv2-clients-heading" y={8}><h2 id="gv2-clients-title">Good company.<br /><span>Brands we’ve worked with.</span></h2><span>Different industries. Shared ambition.</span></Reveal>
        <ul className="gv2-client-list" aria-label="Our 15 client brands">
          {clients.map(([name, file], index) => <Reveal as="li" key={name} delay={(index % 5) * .025} y={6} className="gv2-client-logo"><img src={`/clients/${file}`} alt={name} width="180" height="72" loading="lazy" decoding="async" /></Reveal>)}
        </ul>
      </div>
    </section>

    <section className="gv2-section gv2-problem" aria-labelledby="gv2-problem-title">
      <div className="gv2-container gv2-two-column">
        <Reveal className="gv2-problem-copy"><Label number="01">The usual setup</Label><h2 id="gv2-problem-title">Lots of activity.<br /><em>Not enough alignment.</em></h2><p>One team runs the ads. Another writes the content. Someone else builds the website. Everyone is busy. The brand still feels disconnected.</p><p>Without a shared strategy, good work pulls in different directions. We bring it back together.</p><Link className="gv2-text-link" to="/services">A more connected approach<ArrowRight size={18} aria-hidden="true" /></Link></Reveal>
        <Reveal className="gv2-problem-visual" delay={.08}><DisconnectedTeams /></Reveal>
      </div>
    </section>

    <section className="gv2-section gv2-services" id="services" aria-labelledby="gv2-services-title">
      <div className="gv2-container">
        <Reveal className="gv2-section-heading"><div><Label number="02">What we do</Label><h2 id="gv2-services-title">Every discipline.<br /><em>One direction.</em></h2></div><p>A connected approach to marketing, visibility, content and technology. The right expertise, working together around your business.</p></Reveal>
        <div className="gv2-service-grid">
          {services.map(({ category, title, description, query, Icon }, index) => <Reveal key={query} delay={(index % 2) * .06} className="gv2-service-reveal" y={12}>
            <Link to={`/services?category=${query}`} className="gv2-service-card" aria-labelledby={`gv2-service-title-${query}`}>
              <div className="gv2-service-top"><span><span>0{index + 1}</span>{category}</span><Icon size={26} strokeWidth={1.45} aria-hidden="true" /></div>
              <h3 id={`gv2-service-title-${query}`}>{title}</h3><p>{description}</p><span className="gv2-service-bottom">Explore {category}<span><ArrowUpRight size={20} aria-hidden="true" /></span></span>
            </Link>
          </Reveal>)}
        </div>
        <Reveal className="gv2-service-note" y={6}><Network size={18} strokeWidth={1.5} aria-hidden="true" /><p>Four disciplines. One brief. A team that sees the whole picture.</p></Reveal>
      </div>
    </section>

    <Process />

    <section className="gv2-section gv2-why" aria-labelledby="gv2-why-title">
      <div className="gv2-container gv2-two-column">
        <Reveal className="gv2-why-intro"><Label number="04">Why Glow Ventures</Label><h2 id="gv2-why-title">Growing a business<br />is hard.</h2><p className="gv2-why-promise">We make it a whole lot <em>easier,</em> more predictable, less stressful, and more fun.</p><ButtonWithIcon asChild><Link to="/contact">Let’s talk</Link></ButtonWithIcon></Reveal>
        <ol className="gv2-benefits" role="list">
          {benefits.map(([title, description, Icon], index) => <Reveal as="li" className="gv2-benefit" key={title} delay={index * .03} y={10}><span className="gv2-benefit-number">0{index + 1}</span><div><h3>{title}</h3><p>{description}</p></div><Icon size={23} strokeWidth={1.5} aria-hidden="true" /></Reveal>)}
        </ol>
      </div>
    </section>

    <section className="gv2-section gv2-experience" aria-labelledby="gv2-experience-title">
      <div className="gv2-container">
        <Reveal className="gv2-section-heading" y={10}><div><Label number="05">Since 2017</Label><h2 id="gv2-experience-title">The work adds up.</h2></div><p>Years of campaigns, content and builds.<br />Experience that informs what comes next.</p></Reveal>
        <HomeTwoMetrics />
      </div>
    </section>

    <section className="gv2-section gv2-final-cta" aria-labelledby="gv2-cta-title">
      <div className="gv2-container gv2-cta-layout">
        <Reveal><p className="gv2-label">Your next chapter</p><h2 id="gv2-cta-title">Tell us the number<br />you want to <em>move.</em></h2></Reveal>
        <Reveal className="gv2-cta-copy" delay={.06}><p>Revenue, enquiries, rankings, reach. Tell us which one, and we’ll show you how we’d go after it.</p><p className="gv2-cta-note">A conversation first. The first call is free.</p><Actions /></Reveal>
      </div>
    </section>
  </div>;
}
