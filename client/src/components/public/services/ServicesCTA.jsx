import MainFinalCTA from "../home/MainFinalCTA";
import "../../../styles/services-final-cta.css";

export default function ServicesCTA() {
  return <MainFinalCTA id="services-cta-title" className="services-final-cta"
    heading={<><span>Not sure</span><span><em>where to start?</em></span></>}
    description="Tell us what you want to change. We will help you identify a useful starting point and the expertise your project needs. The first call is free."
  />;
}
