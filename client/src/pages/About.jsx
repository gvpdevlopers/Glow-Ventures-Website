import AboutCTA from "../components/public/about/AboutCTA";
import AboutPrinciples from "../components/public/about/AboutPrinciples";
import AboutOrigin from "../components/public/about/AboutOrigin";
import AboutJourney from "../components/public/about/AboutJourney";
import AboutHero from "../components/public/about/AboutHero";
import MainExperience from "../components/public/home/MainExperience";
import LogoMarquee from "../components/public/home/LogoMarquee";
import "../styles/about-editorial.css";
import "../styles/home-premium.css";

export default function About() {
  return <div className="gab-about">
    <AboutHero />
    <AboutOrigin />
    <section className="gv-section gab-clients" aria-label="Brands we have worked with"><LogoMarquee /></section>
    <MainExperience />
    <AboutJourney />
    <AboutPrinciples />
    {/* Behind the work is temporarily hidden; AboutTeam remains available. */}
    <AboutCTA />
  </div>;
}
