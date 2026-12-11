import AboutCTA from "../components/public/about/AboutCTA";
import AboutPrinciples from "../components/public/about/AboutPrinciples";
import AboutOrigin from "../components/public/about/AboutOrigin";
import AboutJourney from "../components/public/about/AboutJourney";
import AboutHero from "../components/public/about/AboutHero";
import "../styles/about-editorial.css";

export default function About() {
  return <div className="gab-about">
    <AboutHero />
    <AboutOrigin />
    <AboutJourney />
    <AboutPrinciples />
    {/* Behind the work is temporarily hidden; AboutTeam remains available. */}
    <AboutCTA />
  </div>;
}
