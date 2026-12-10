import AboutCTA from "../components/public/about/AboutCTA";
import AboutTeam from "../components/public/about/AboutTeam";
import AboutFit from "../components/public/about/AboutFit";
import AboutPrinciples from "../components/public/about/AboutPrinciples";
import AboutOrigin from "../components/public/about/AboutOrigin";
import AboutJourney from "../components/public/about/AboutJourney";
import AboutHero from "../components/public/about/AboutHero";
import "../styles/about-editorial.css";

export default function About() {
  return <div className="gab-about">
    <AboutHero />
    <AboutJourney />
    <AboutOrigin />
    <AboutPrinciples />
    <AboutFit />
    <AboutTeam />
    <AboutCTA />
  </div>;
}
