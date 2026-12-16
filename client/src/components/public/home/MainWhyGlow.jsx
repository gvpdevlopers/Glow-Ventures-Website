import Reveal from "./HomeReveal";
import ArrowLink from "../ArrowLink";

const reasons = [
  { title: "One team, one brief", text: "Brief us once. Ads, PR, content, search and web are planned together, so nothing pulls in a different direction." },
  { title: "Gujarat roots, global clients", text: "Trusted by names like Tata Motors, Myntra and Prime Video, and by clients across India and abroad." },
  { title: "Production in-house", text: "Scripts, shoots and edits by the people who planned them. No hand-offs, nothing lost in translation." },
  { title: "Straight answers", text: "If something won’t help, we’ll say so. Clear plans, honest reviews." },
];

export default function MainWhyGlow() {
  return <section className="gv-section gv-section--stone gh-why" aria-labelledby="main-why-glow-title">
    <div className="gv-wrap gh-why__layout">
      <header className="gh-why__intro">
        <Reveal y={14}>
          <p className="gv-eyebrow">Fair question: why us?</p>
          <h2 id="main-why-glow-title" className="gv-h2">A partner that stays <span className="gv-soft">close to the work.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gh-why__founder">
          <span className="gh-why__monogram" aria-hidden="true">KC</span>
          <p><strong>Founded in 2017 by Karan Chelani</strong>Today we work from Ahmedabad and Palanpur with clients across India and around the world.</p>
        </Reveal>
        <Reveal y={10} delay={.12}><ArrowLink to="/about">Our story</ArrowLink></Reveal>
      </header>
      <ol className="gh-why__list">
        {reasons.map(({ title, text }, index) => <Reveal as="li" key={title} className="gh-why__item" y={18} delay={index * .06} amount={.3}>
          <span className="gh-why__num" aria-hidden="true">0{index + 1}</span>
          <h3>{title}</h3>
          <p>{text}</p>
        </Reveal>)}
      </ol>
    </div>
  </section>;
}
