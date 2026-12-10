import MainSelectedWork from "../components/public/home/MainSelectedWork";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import MainExperience from "../components/public/home/MainExperience";
import MainWhyGlow from "../components/public/home/MainWhyGlow";
import MainHowWeWork from "../components/public/home/MainHowWeWork";
import MainServices from "../components/public/home/MainServices";
import MainProblem from "../components/public/home/MainProblem";
import MainProblemCentered from "../components/public/home/MainProblemCentered";
import MainClients from "../components/public/home/MainClients";
import MainGlowWay from "../components/public/home/MainGlowWay";
import "../styles/main-home-shell.css";
import MainHero from "../components/public/home/MainHero";

import "../styles/main-home.css";
import "../styles/main-home-polish.css";

export default function MainHome() {
  return <div className="main-home"><div className="main-home-content">
    <MainHero />
    <MainClients />
    <MainProblem />
    <MainProblemCentered />
    <MainServices />
    <MainSelectedWork />
    <MainGlowWay />
    <MainHowWeWork />
    <MainWhyGlow />
    <MainExperience />
    <MainFinalCTA />
  </div></div>;
}
