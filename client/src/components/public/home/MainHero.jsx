import { Link } from "react-router-dom";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import HeroPreloader from "./HeroPreloader";
import InfinityLogo from "./InfinityLogo";
import LogoMarquee from "./LogoMarquee";
import "../../../styles/main-hero.css";

// The entrance is CSS (.gx-enter) so it plays from the prerendered first paint. On a first visit it
// waits for the logo intro, then the copy settles in line by line as the logo lands in the hero.
const enter = (delay, rise = 14) => ({ className: "gx-enter", style: { "--gx-delay": `${delay}s`, "--gx-rise": `${rise}px` } });

export default function MainHero() {
  return <section className="main-hero gh-hero" aria-labelledby="main-hero-title">
    <HeroPreloader />
    <InfinityLogo />
    <div className="main-hero-content">
      <p className="gh-hero__eyebrow gx-enter" style={enter(0, 8).style}><span>Digital marketing &amp; PR agency</span></p>
      <h1 id="main-hero-title"><span {...enter(.05)}>Good ideas.</span>{" "}<em {...enter(.14)}>Made to move.</em></h1>
      <p className="main-hero-description gx-enter" style={enter(.24, 10).style}>Based in Ahmedabad and Palanpur, we run your ads, content, search and website as one team, so every channel pulls in the same direction.</p>
      <div className="main-hero-actions gx-enter" style={enter(.34, 12).style}>
        <ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/work">See our work</Link></ButtonWithIcon>
      </div>
    </div>
    <LogoMarquee {...enter(.46, 8)} />
  </section>;
}
