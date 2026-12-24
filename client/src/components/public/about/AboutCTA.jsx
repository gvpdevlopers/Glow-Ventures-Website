import MainFinalCTA from "../home/MainFinalCTA";
import "../../../styles/about-final-cta.css";

export default function AboutCTA() {
  return <MainFinalCTA
    id="gab-cta-title"
    className="about-final-cta"
    heading={<><span>Let’s start</span><span><em>the next chapter.</em></span></>}
    description="Tell us where your business is heading, and we’ll find a practical first step together on a free consultation call."
  />;
}
