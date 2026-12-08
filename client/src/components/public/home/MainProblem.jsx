import { useRef } from "react";
import { Megaphone, FileText, Users, Search, Layers, Code2 } from "lucide-react";
import ProblemServiceNetwork from "./ProblemServiceNetwork";
import useProblemScroll from "./useProblemScroll";
import "../../../styles/main-problem.css";

// Add services here; the network grows in pairs without position-specific CSS.
const providers = [
  { id: "marketing", label: "Marketing & Ads", lines: ["Marketing", "& Ads"], Icon: Megaphone, accent: "#768696" },
  { id: "content", label: "Content & Creative", lines: ["Content &", "Creative"], Icon: FileText, accent: "#8a7e91" },
  { id: "pr", label: "PR & Outreach", lines: ["PR &", "Outreach"], Icon: Users, accent: "#937e79" },
  { id: "seo", label: "SEO & Visibility", lines: ["SEO &", "Visibility"], Icon: Search, accent: "#788c7a" },
  { id: "design", label: "Design & Branding", lines: ["Design &", "Branding"], Icon: Layers, accent: "#97866f" },
  { id: "development", label: "Web Development", lines: ["Web", "Development"], Icon: Code2, accent: "#788a9b" },
];

export default function MainProblem({ services = providers }) {
  const section = useRef(null);
  useProblemScroll(section, services.map(service => service.id).join("|"));
  return <section ref={section} className="main-problem" aria-labelledby="main-problem-title">
    <div className="main-problem-layout">
      <div className="main-problem-copy">
        <p className="main-problem-eyebrow" data-problem-reveal="copy" data-start="0" data-end=".22">THE USUAL SETUP</p>
        <h2 id="main-problem-title" data-problem-reveal="copy" data-start=".04" data-end=".34">When marketing works in silos, <em>your brand feels disconnected.</em></h2>
        <div className="main-problem-description">
          <p data-problem-reveal="copy" data-start=".15" data-end=".43">Different teams handle the ads, content, search and website.</p>
          <p data-problem-reveal="copy" data-start=".23" data-end=".51">Without a shared strategy, the messaging drifts and opportunities get missed.</p>
          <p className="problem-conclusion" data-problem-reveal="copy" data-start=".31" data-end=".59">Your business needs more than separate activities. It needs the right expertise working towards the same goals.</p>
        </div>
      </div>
      <ProblemServiceNetwork services={services}/>
    </div>
  </section>;
}
