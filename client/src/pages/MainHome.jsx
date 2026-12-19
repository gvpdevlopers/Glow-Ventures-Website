import MainHero from "../components/public/home/MainHero";
import MainStatement from "../components/public/home/MainStatement";
import MainServices from "../components/public/home/MainServices";
import MainSelectedWork from "../components/public/home/MainSelectedWork";
import MainClientQuotes from "../components/public/home/MainClientQuotes";
import MainExperience from "../components/public/home/MainExperience";
import MainGlowWay from "../components/public/home/MainGlowWay";
import MainHowWeWork from "../components/public/home/MainHowWeWork";
import MainWhyGlow from "../components/public/home/MainWhyGlow";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import "../styles/main-home-shell.css";
import "../styles/main-home.css";
import "../styles/main-home-polish.css";
import "../styles/home-premium.css";

export default function MainHome() {
  return <div className="main-home"><div className="main-home-content">
    <MainHero />
    <MainStatement />
    <MainServices />
    <MainSelectedWork />
    <MainClientQuotes />
    <MainExperience />
    <MainGlowWay />
    <MainHowWeWork />
    <MainWhyGlow />
    <MainFinalCTA />
  </div></div>;
}
