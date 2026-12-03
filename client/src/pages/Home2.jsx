import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "../components/public/Reveal";
import "../styles/home-2.css";

const services = [
  {
    number: "01",
    title: "Internet marketing",
    statement: "Reach the people who matter.",
    copy: "Build a clear digital presence, connect with the right audiences and turn attention into measurable movement.",
  },
  {
    number: "02",
    title: "Public relations",
    statement: "Give your story a wider reach.",
    copy: "Shape the conversation around your brand through considered media, influence and relationship-led communication.",
  },
  {
    number: "03",
    title: "Content production",
    statement: "Make the story worth stopping for.",
    copy: "Create strategy, scripts and content that make your brand recognizable across every moment people encounter it.",
  },
];

const process = [
  ["Discover", "Understand the ambition, audience and opportunity."],
  ["Strategize", "Set one direction and decide what deserves attention first."],
  ["Create", "Make the strategy visible across media, stories and screens."],
  ["Move", "Launch, learn and keep the work aligned with the goal."],
];

const clients = [
  "Siyaram’s", "Tata Motors", "Prime Video", "Pidilite", "Network18", "HRX",
  "MX Player", "Myntra", "Lufthansa", "Apollo Hospitals", "LG", "Gujarat Tourism",
];

function ArrowLink({ to, children, className = "", external = false }) {
  if (external) {
    return <a className={className} href={to}>{children}<ArrowUpRight size={16} aria-hidden="true" /></a>;
  }
  return <Link className={className} to={to}>{children}<ArrowUpRight size={16} aria-hidden="true" /></Link>;
}

export default function Home2({ hero, introduction, clientShowcase, problem, serviceShowcase, processShowcase, whyShowcase, experienceShowcase, finalCTA }) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef(null);
  const [activeService, setActiveService] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const update = () => {
      const progress = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      root.style.setProperty("--h2-scroll", reduceMotion ? "0" : String(progress));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [reduceMotion]);

  return (
    <div className="h2-page" ref={rootRef}>
      {hero || <section className="h2-hero" aria-labelledby="h2-hero-title">
        <div className="h2-wrap h2-hero-grid">
          <motion.div
            className="h2-hero-copy"
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="h2-kicker"><span />Glow Ventures · Since 2017</p>
            <h1 id="h2-hero-title">Good ideas,<br /><span>made to move.</span></h1>
            <p className="h2-hero-intro">Marketing, public relations and content—connected around what your business wants to do next.</p>
            <div className="h2-hero-actions">
              <ArrowLink to="/services" className="h2-button h2-button-primary">Explore our services</ArrowLink>
              <ArrowLink to="/contact" className="h2-text-link">Start a conversation</ArrowLink>
            </div>
          </motion.div>

          <motion.div
            className="h2-hero-art"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 1, delay: reduceMotion ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="h2-hero-ring h2-hero-ring-a" />
            <div className="h2-hero-ring h2-hero-ring-b" />
            <div className="h2-hero-core"><span>One</span><strong>direction.</strong></div>
            <span className="h2-art-note h2-art-note-a">Strategy <i /></span>
            <span className="h2-art-note h2-art-note-b">Progress <i /></span>
            <span className="h2-art-note h2-art-note-c">Growth <i /></span>
          </motion.div>
        </div>
        <a className="h2-scroll-cue h2-wrap" href="#h2-intro">Explore the approach <ArrowDown size={15} aria-hidden="true" /></a>
      </section>}

      {introduction || <section className="h2-intro h2-section" id="h2-intro" aria-labelledby="h2-intro-title">
        <div className="h2-wrap">
          <Reveal><p className="h2-kicker"><span />The agency</p></Reveal>
          <div className="h2-intro-grid">
            <Reveal><h2 id="h2-intro-title">Different disciplines.<br /><span>One clear direction.</span></h2></Reveal>
            <Reveal delay={0.08}>
              <p>Glow Ventures brings strategy, communication and making together. We look beyond isolated deliverables to build work that shares a purpose, a tone and a next move.</p>
              <ArrowLink to="/about" className="h2-text-link">Discover our approach</ArrowLink>
            </Reveal>
          </div>
        </div>
      </section>}

      {clientShowcase}
      {problem}

      {serviceShowcase || <section className="h2-services h2-section" aria-labelledby="h2-services-title">
        <div className="h2-wrap">
          <header className="h2-section-head">
            <Reveal><p className="h2-kicker"><span />What we do</p></Reveal>
            <Reveal><h2 id="h2-services-title">Three capabilities.<br /><span>One connected team.</span></h2></Reveal>
          </header>
          <div className="h2-service-switcher">
            <div className="h2-service-tabs" role="tablist" aria-label="Glow Ventures capabilities">
              {services.map((service, index) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeService === index}
                  className={activeService === index ? "is-active" : ""}
                  key={service.title}
                  onClick={() => setActiveService(index)}
                >
                  <span>{service.number}</span>
                  <strong>{service.title}</strong>
                  <small>{service.statement}</small>
                  <Plus size={18} aria-hidden="true" />
                </button>
              ))}
            </div>
            <motion.div
              className={`h2-service-panel h2-service-panel-${activeService}`}
              key={activeService}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
              role="tabpanel"
            >
              <div className="h2-service-orbit"><i /><i /><i /><b /></div>
              <p>{services[activeService].number} / {services[activeService].title}</p>
              <h3>{services[activeService].statement}</h3>
              <span>{services[activeService].copy}</span>
              <ArrowLink to="/services" className="h2-panel-link">Explore the service</ArrowLink>
            </motion.div>
          </div>
        </div>
      </section>}

      {!clientShowcase && <section className="h2-work h2-section" aria-labelledby="h2-work-title">
        <div className="h2-wrap">
          <header className="h2-section-head h2-work-head">
            <Reveal><p className="h2-kicker"><span />Brands in motion</p></Reveal>
            <Reveal><h2 id="h2-work-title">A closer look at<br /><span>the work around us.</span></h2></Reveal>
          </header>
          <div className="h2-client-marquee" aria-label="Selected existing clients">
            <div>
              {clients.map((client, index) => (
                <figure key={client}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <img src={`/clients/client-${String(index + 1).padStart(2, "0")}.webp`} alt={client} width="400" height="180" loading="lazy" />
                </figure>
              ))}
            </div>
          </div>
        </div>
      </section>}

      {processShowcase || <>
      <section className="h2-strength h2-section" aria-labelledby="h2-strength-title">
        <div className="h2-wrap h2-strength-grid">
          <Reveal className="h2-strength-copy">
            <p className="h2-kicker h2-kicker-light"><span />How we think</p>
            <h2 id="h2-strength-title">The right idea.<br /><span>The right expression.</span></h2>
            <p>We connect strategic thinking with practical execution, keeping every choice useful to the brand and clear to the audience.</p>
            <ArrowLink to="/contact" className="h2-text-link h2-text-link-light">Talk about your brief</ArrowLink>
          </Reveal>
          <div className="h2-strength-art" aria-hidden="true">
            <span>Think</span><i /><b /><strong>Make</strong>
          </div>
        </div>
      </section>

      <section className="h2-process h2-section" aria-labelledby="h2-process-title">
        <div className="h2-wrap h2-process-grid">
          <header>
            <Reveal><p className="h2-kicker"><span />Our process</p></Reveal>
            <Reveal><h2 id="h2-process-title">A clear path<br /><span>from intent to impact.</span></h2></Reveal>
          </header>
          <ol>
            {process.map(([title, copy], index) => (
              <Reveal as="li" delay={index * 0.06} key={title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{copy}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      </>}

      {whyShowcase}
      {experienceShowcase}

      {finalCTA || <section className="h2-cta" aria-labelledby="h2-cta-title">
        <div className="h2-wrap h2-cta-grid">
          <Reveal>
            <p className="h2-kicker"><span />Your next move</p>
            <h2 id="h2-cta-title">Good work starts<br /><span>with a conversation.</span></h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p>Bring us an ambition, a challenge or simply a first thought. We’ll help find the next step.</p>
            <ArrowLink to="/contact" className="h2-button h2-button-primary">Let’s make it mean something</ArrowLink>
          </Reveal>
        </div>
      </section>}
    </div>
  );
}
