import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import "../../../styles/home-editorial.css";

const disciplines = [
  { title: "Marketing & PR", promise: "Get in front of the right people.", description: "Meta and Google campaigns to find your audience, plus PR and influencer work to get you talked about.", tags: ["Paid media", "Public relations", "Influencers"], word: "Reach" },
  { title: "SEO", promise: "Be the answer when they search.", description: "Keyword research, technical fixes and content that earn you a place in the results, and help you keep it.", tags: ["Search strategy", "Technical SEO", "Organic growth"], word: "Find" },
  { title: "Content", promise: "Make something worth watching.", description: "Strategy, scripts, video and creative built to be watched, not scrolled past.", tags: ["Strategy & scripts", "Video production", "Creative"], word: "Feel" },
  { title: "Development", promise: "A website that does its job.", description: "Business sites and online stores on Shopify, WordPress or a custom build. Fast, clear and built to turn visitors into customers.", tags: ["Shopify", "WordPress", "Custom builds"], word: "Act" },
];
const steps = [
  ["Discover.", "We start with your numbers, audience and goals. Not with a service menu.", "The right questions."],
  ["Strategize.", "One plan, ranked by impact. You see what we’ll do first, and why.", "A clear direction."],
  ["Execute.", "Ads, content, search and site come from the same team, on the same brief.", "Everything in motion."],
  ["Improve.", "We read the results and adjust what isn’t working. Monthly reporting keeps you in the picture.", "Better with every cycle."],
];
const reasons = [
  ["Easier.", "One team, one brief, one person to call."],
  ["More predictable.", "A ranked plan and regular reporting, so you know what’s happening and why. Ad, search and website data are read together."],
  ["Less stressful.", "No chasing four vendors or working out who owns what."],
  ["More fun.", "Good ideas get made, and you get to watch them work."],
];
const caseStudies = [
  {
    client: "Northline Commerce",
    sector: "Premium lifestyle",
    metric: "+184%",
    label: "Revenue from paid & organic",
    summary: "A connected launch system for a new D2C collection.",
    tags: ["Campaign", "Content", "Shopify"],
    className: "he-case-coral",
  },
  {
    client: "Verdant Living",
    sector: "Home & wellness",
    metric: "3.8×",
    label: "Return on ad spend",
    summary: "From scattered social posts to one conversion-led brand story.",
    tags: ["Strategy", "Video", "Development"],
    className: "he-case-sage",
  },
];
const metrics = [
  { value: 4, prefix: "$", suffix: "M+", label: "Client revenue" },
  { value: 1.5, suffix: "B+", label: "Audience reached", decimal: true },
  { value: 1500, suffix: "+", label: "Clients served" },
  { value: 8500, suffix: "+", label: "Successful campaigns" },
];

function Eyebrow({ children }) {
  return <p className="he-eyebrow"><span aria-hidden="true" />{children}</p>;
}

function Count({ metric }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let started;
    const format = (value) => `${metric.prefix || ""}${metric.decimal ? value.toFixed(1) : Math.round(value).toLocaleString("en-US")}${metric.suffix}`;
    const finish = () => { cancelAnimationFrame(frame); node.textContent = format(metric.value); };
    const change = () => { if (preference.matches) finish(); };
    const tick = (time) => {
      started ??= time;
      const progress = Math.min(1, (time - started) / 1200);
      node.textContent = format(metric.value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!preference.matches) frame = requestAnimationFrame(tick);
    }, { threshold: .7 });
    observer.observe(node);
    preference.addEventListener("change", change);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); preference.removeEventListener("change", change); };
  }, [metric]);
  const value = `${metric.prefix || ""}${metric.value.toLocaleString("en-US")}${metric.suffix}`;
  return <><span className="he-sr-only">{value}</span><span aria-hidden="true" ref={ref}>{value}</span></>;
}

export default function HomeEditorial() {
  const rootRef = useRef(null);
  const problemRef = useRef(null);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) { target.dataset.entered = "true"; reveal.unobserve(target); }
      });
    }, { threshold: .12 });
    root.querySelectorAll("[data-he-reveal]").forEach((node) => { node.dataset.entered = "false"; reveal.observe(node); });
    const process = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) setActiveStep(Number(entry.target.dataset.step)); });
    }, { rootMargin: "-30% 0px -40% 0px", threshold: 0 });
    root.querySelectorAll("[data-step]").forEach((node) => process.observe(node));
    let frame = 0;
    let visible = false;
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const paint = () => {
      frame = 0;
      const rect = problemRef.current.getBoundingClientRect();
      const progress = preference.matches ? 1 : Math.max(0, Math.min(1, (innerHeight - rect.top) / (innerHeight * .85)));
      problemRef.current.style.setProperty("--he-connect", progress);
    };
    const schedule = () => { if (visible && !frame) frame = requestAnimationFrame(paint); };
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) schedule(); });
    visibility.observe(problemRef.current);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", schedule);
    paint();
    return () => {
      reveal.disconnect(); process.disconnect(); visibility.disconnect(); cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <div className="home-editorial" ref={rootRef}>
      <section className="he-problem he-section" aria-labelledby="he-problem-title" ref={problemRef}>
        <div className="he-wrap">
          <Eyebrow>The usual setup</Eyebrow>
          <h2 className="he-title he-problem-title" id="he-problem-title" data-he-reveal>Most brands don’t have a marketing problem.<br /><span>They have a coordination problem.</span></h2>
          <div className="he-problem-layout">
            <div className="he-coordination" role="img" aria-label="Ads, content, SEO and website connected around one shared plan">
              <div className="he-coordination-axis" aria-hidden="true" />
              <div className="he-plan"><span>THE GLOW WAY</span><strong>One<br />plan.</strong></div>
              {["Ads", "Content", "SEO", "Website"].map((label, i) => <div className={`he-work he-work-${i}`} key={label}><span>0{i + 1}</span><strong>{label}</strong><ArrowUpRight size={18} aria-hidden="true" /></div>)}
              <span className="he-diagram-caption" aria-hidden="true">Different disciplines. Shared direction.</span>
            </div>
            <div className="he-problem-copy" data-he-reveal>
              <p>One agency runs the ads. A freelancer writes the content. Someone else built the website. An SEO consultant sends a monthly PDF.</p>
              <p>Nobody owns the whole picture. The ad promises one thing, the landing page says another, and search sends people to a page nobody has opened in a year.</p>
              <p className="he-problem-punch">You pay for four efforts and get four slightly different brands.</p>
              <a className="he-text-link" href="#what-we-do">Bring it all together <ArrowDown size={18} aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </section>

      <section className="he-disciplines he-section" id="what-we-do" aria-labelledby="he-disciplines-title">
        <div className="he-wrap">
          <div className="he-section-heading" data-he-reveal><Eyebrow>What we do</Eyebrow><h2 className="he-title" id="he-disciplines-title">Four disciplines.<br /><span>One brief.</span></h2></div>
          <div className="he-service-list">
            {disciplines.map((item, i) => (
              <details className="he-service" name="home-disciplines" key={item.title} open={i === 0}>
                <summary><span className="he-index">0{i + 1}</span><h3>{item.title}</h3><span className="he-service-promise">{item.promise}</span><Plus className="he-service-toggle" size={22} aria-hidden="true" /></summary>
                <div className="he-service-body">
                  <div className={`he-type-study he-type-${i}`} aria-hidden="true"><span>{item.word}</span><i /><i /><i /></div>
                  <div className="he-service-description"><p>{item.description}</p><ul>{item.tags.map(tag => <li key={tag}>{tag}</li>)}</ul><Link className="he-text-link" to="/services">Explore {item.title} <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="he-process he-section" id="how-it-works" aria-labelledby="he-process-title">
        <div className="he-wrap he-process-layout">
          <div className="he-process-sticky">
            <Eyebrow>How we work</Eyebrow>
            <h2 className="he-title" id="he-process-title">A plan first.<br /><span>Then the work.</span></h2>
            <div className="he-process-display" aria-hidden="true"><span className="he-process-current">0{activeStep + 1}</span><span className="he-process-total">/ 04</span><p>{steps[activeStep][2]}</p><div className="he-process-meter">{steps.map((step, i) => <i className={i <= activeStep ? "is-filled" : ""} key={step[0]} />)}</div></div>
          </div>
          <ol className="he-process-steps">
            {steps.map(([title, description], i) => <li className={`he-process-step ${activeStep === i ? "is-current" : ""}`} data-step={i} key={title}><span className="he-step-index">0{i + 1} / 04</span><h3>{title}</h3><p>{description}</p><span className="he-step-line" aria-hidden="true" /></li>)}
          </ol>
        </div>
      </section>

      <section className="he-cases he-section" aria-labelledby="he-cases-title">
        <div className="he-wrap">
          <div className="he-section-heading" data-he-reveal>
            <Eyebrow>Selected work</Eyebrow>
            <h2 className="he-title" id="he-cases-title">One brief.<br /><span>Measurable movement.</span></h2>
          </div>
          <div className="he-case-grid">
            {caseStudies.map((study, index) => (
              <article className={`he-case ${study.className}`} key={study.client} data-he-reveal>
                <div className="he-case-visual" aria-hidden="true">
                  <span className="he-case-index">0{index + 1}</span>
                  <div className="he-case-screen">
                    <div className="he-case-screen-bar"><i /><i /><i /></div>
                    <div className="he-case-screen-copy">
                      <span>{study.sector}</span>
                      <strong>{study.metric}</strong>
                      <small>{study.label}</small>
                    </div>
                    <div className="he-case-screen-orb" />
                  </div>
                </div>
                <div className="he-case-copy">
                  <div><p className="he-case-sector">{study.sector}</p><h3>{study.client}</h3></div>
                  <p>{study.summary}</p>
                  <ul>{study.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
                  <Link className="he-text-link" to="/contact">Discuss a similar project <ArrowUpRight size={18} aria-hidden="true" /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="he-why he-section" aria-labelledby="he-why-title">
        <div className="he-wrap">
          <Eyebrow>Why Glow</Eyebrow>
          <div className="he-why-layout">
            <div data-he-reveal><h2 className="he-title" id="he-why-title">Growing a business is hard.<br /><span>We make it a whole lot easier, more predictable, less stressful, and more fun.</span></h2><Link className="he-text-link" to="/contact">Let’s talk <ArrowUpRight size={18} aria-hidden="true" /></Link></div>
            <ol className="he-reasons">{reasons.map(([title, description], i) => <li key={title} data-he-reveal><span className="he-index">0{i + 1}</span><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol>
          </div>
        </div>
      </section>

      <section className="he-experience he-section" aria-labelledby="he-experience-title">
        <div className="he-wrap">
          <div className="he-section-heading" data-he-reveal><Eyebrow>Since 2017</Eyebrow><h2 className="he-title" id="he-experience-title">Years of campaigns,<br /><span>content and builds.</span></h2></div>
          <dl className="he-metrics">{metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd><Count metric={metric} /></dd></div>)}</dl>
        </div>
      </section>

      <section className="he-finale he-section" aria-labelledby="he-finale-title">
        <div className="he-wrap">
          <Eyebrow>Your next move</Eyebrow>
          <div className="he-finale-heading" data-he-reveal><h2 className="he-title" id="he-finale-title">Tell us the number<br />you want to <span>move.</span></h2><ArrowUpRight className="he-finale-arrow" strokeWidth={.75} aria-hidden="true" /></div>
          <div className="he-finale-bottom"><p>Revenue, enquiries, rankings, reach. Tell us which one, and we’ll show you how we’d go after it. The first call is free.</p><div className="he-finale-actions"><Link className="he-button" to="/contact">Book a free consultation <ArrowUpRight size={18} aria-hidden="true" /></Link><Link className="he-text-link" to="/services">See our services <ArrowUpRight size={18} aria-hidden="true" /></Link></div></div>
        </div>
      </section>
    </div>
  );
}
