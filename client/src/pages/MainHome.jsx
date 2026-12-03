import GlowClientsTransition from "../components/public/home/GlowClientsTransition";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import MainExperience from "../components/public/home/MainExperience";
import MainWhyGlow from "../components/public/home/MainWhyGlow";
import MainHowWeWork from "../components/public/home/MainHowWeWork";
import MainServices from "../components/public/home/MainServices";
import MainProblem from "../components/public/home/MainProblem";
import MainClients from "../components/public/home/MainClients";
import MainGlowWay from "../components/public/home/MainGlowWay";
import Home2 from "./Home2";
import MainHero from "../components/public/home/MainHero";

import "../styles/main-home.css";

export default function MainHome() {
  return <div className="main-home"><Home2 hero={<MainHero />} introduction={<MainGlowWay />} clientShowcase={<GlowClientsTransition><MainClients /></GlowClientsTransition>} problem={<MainProblem />} serviceShowcase={<MainServices />} processShowcase={<MainHowWeWork />} whyShowcase={<MainWhyGlow />} experienceShowcase={<MainExperience />} finalCTA={<MainFinalCTA />} /></div>;
}
