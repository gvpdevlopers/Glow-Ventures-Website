import Reveal from "./HomeReveal";
import "../../../styles/main-problem-centered.css";

/** Text-only alternative retained alongside the existing interactive section for review. */
export default function MainProblemCentered() {
  return <section className="main-problem-centered" aria-labelledby="main-problem-centered-title">
    <div className="problem-centered-inner">
      <Reveal y={10} duration={.45}>
        <p className="problem-centered-eyebrow">THE USUAL SETUP</p>
        <h2 id="main-problem-centered-title">When marketing works in silos, <em className="home-heading-highlight">your brand feels disconnected.</em></h2>
      </Reveal>
      <Reveal y={10} duration={.45} delay={.05} className="problem-centered-body">
        <p>Ads, content, search and web teams can pull in different directions.</p>
        <p>A campaign promises one thing. Your website tells another story. Content, PR and search follow separate briefs, leaving customers with different impressions of the same brand.</p>
        <p>The result: inconsistent messages and missed opportunities.</p>
        <p>A shared strategy gives every activity a clear role, so the message customers see in an ad carries through to the content they read and the website they visit.</p>
      </Reveal>
      <Reveal y={8} duration={.45} delay={.08}>
        <p className="problem-centered-conclusion">Your brand needs a clear direction across every channel.</p>
      </Reveal>
    </div>
  </section>;
}
