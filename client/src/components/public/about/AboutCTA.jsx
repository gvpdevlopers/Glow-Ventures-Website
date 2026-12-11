import MainFinalCTA from "../home/MainFinalCTA";
import "../../../styles/about-final-cta.css";

export default function AboutCTA() {
  return <MainFinalCTA
    id="gab-cta-title"
    className="about-final-cta"
    heading={<><span>The next chapter</span><span>starts with <em>a conversation.</em></span></>}
    description="Tell us what comes next for your business. Let us find a practical starting point on a free consultation call."
  />;
}
