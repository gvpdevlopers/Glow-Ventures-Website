import GlowClientsTransition from "../components/public/home/GlowClientsTransition";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import MainExperience from "../components/public/home/MainExperience";
import MainWhyGlow from "../components/public/home/MainWhyGlow";
import MainHowWeWork from "../components/public/home/MainHowWeWork";
import MainServices from "../components/public/home/MainServices";
import MainProblem from "../components/public/home/MainProblem";
import MainClients from "../components/public/home/MainClients";
import MainGlowWay from "../components/public/home/MainGlowWay";
import "../styles/main-home-shell.css";
import MainHero from "../components/public/home/MainHero";

import "../styles/main-home.css";

export default function MainHome() {
  return <div className="main-home"><div className="main-home-content">
    <MainHero />
    <MainGlowWay />
    <GlowClientsTransition><MainClients /></GlowClientsTransition>
    <MainProblem />
    <MainServices />
    <MainHowWeWork />
    <MainWhyGlow />
    <MainExperience />
    <MainFinalCTA />
  </div></div>;
}
