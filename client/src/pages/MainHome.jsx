import MainClients from "../components/public/home/MainClients";
import MainGlowWay from "../components/public/home/MainGlowWay";
import Home2 from "./Home2";
import MainHero from "../components/public/home/MainHero";

export default function MainHome() {
  return <Home2 hero={<MainHero />} introduction={<MainGlowWay />} clientShowcase={<MainClients />} />;
}
