import { useId, useRef } from "react";
import { Megaphone, FileText, AppWindow, Search } from "lucide-react";
import useProblemScroll from "./useProblemScroll";
import "../../../styles/main-problem.css";

const providers = [
  { label: "Ads Agency", Icon: Megaphone, position: "ads", x: -14, y: -12 },
  { label: "Content Freelancer", Icon: FileText, position: "content", x: 14, y: -12 },
  { label: "Website Developer", Icon: AppWindow, position: "website", x: -14, y: 12 },
  { label: "SEO Consultant", Icon: Search, position: "seo", x: 14, y: 12 },
];

function SolidBrand() {
  const id = useId().replace(/:/g, "");
  return <div className="problem-brand" data-problem-reveal="visual" data-start=".12" data-end=".45" data-scale=".85" data-turn="-3">
    <svg viewBox="0 0 300 310" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-face`} x1="40" y1="25" x2="260" y2="270" gradientUnits="userSpaceOnUse"><stop stopColor="#595959"/><stop offset=".45" stopColor="#303030"/><stop offset="1" stopColor="#1b1b1b"/></linearGradient>
        <linearGradient id={`${id}-edge`} x1="35" y1="70" x2="260" y2="285" gradientUnits="userSpaceOnUse"><stop stopColor="#444"/><stop offset="1" stopColor="#141414"/></linearGradient>
      </defs>
      <path d="M43 38H257Q277 38 277 59V251Q277 279 250 279H50Q23 279 23 252V60Q23 38 43 38Z" fill={`url(#${id}-edge)`}/>
      <rect x="23" y="22" width="254" height="243" rx="29" fill={`url(#${id}-face)`} stroke="#777" strokeOpacity=".6"/>
      <path d="M52 23H246Q276 23 276 53" stroke="#fff" strokeOpacity=".22"/>
      <path d="M24 230V54Q24 23 54 23" stroke="#fff" strokeOpacity=".12"/>
    </svg>
    <span>Your<br/>Brand</span>
  </div>;
}

export default function MainProblem() {
  const section = useRef(null);
  useProblemScroll(section);
  return <section ref={section} className="main-problem" aria-labelledby="main-problem-title">
    <div className="main-problem-layout">
      <div className="main-problem-copy">
        <p className="main-problem-eyebrow" data-problem-reveal="copy" data-start="0" data-end=".22">THE USUAL SETUP</p>
        <h2 id="main-problem-title" data-problem-reveal="copy" data-start=".04" data-end=".34">Most brands don't have a marketing problem. They have a <em>coordination problem.</em></h2>
        <div className="main-problem-description">
          <p data-problem-reveal="copy" data-start=".15" data-end=".43">One agency runs the ads. A freelancer writes the content. Someone else built the website. An SEO consultant sends a monthly PDF.</p>
          <p data-problem-reveal="copy" data-start=".23" data-end=".51">Nobody owns the whole picture. The ad promises one thing, the landing page says another, and search sends people to a page nobody has opened in a year.</p>
          <p className="problem-conclusion" data-problem-reveal="copy" data-start=".31" data-end=".59">You pay for four efforts and get four slightly different brands.</p>
        </div>
      </div>
      <figure className="problem-visual" role="img" aria-label="Ads Agency, Content Freelancer, Website Developer and SEO Consultant connected around Your Brand.">
        <svg className="problem-connections" viewBox="0 0 600 600" fill="none" aria-hidden="true" focusable="false">
          <g className="problem-orbits" data-problem-reveal="visual" data-start=".58" data-end=".92" data-y="0">
            <circle cx="300" cy="300" r="224"/><circle cx="300" cy="300" r="253"/>
          </g>
          <g className="problem-spokes">
            {["M157 145L245 246", "M449 155L355 246", "M149 450L245 354", "M451 451L355 354"].map((d, i) => <path key={d} d={d} pathLength="1" data-problem-line="" data-start={.62 + i * .035} data-end={.85 + i * .035}/>)}
          </g>
        </svg>
        <SolidBrand/>
        {providers.map(({ label, Icon, position, x, y }, i) => <div className={`problem-provider problem-provider-${position}`} key={label} data-problem-reveal="visual" data-start={.28 + i * .065} data-end={.58 + i * .065} data-x={x} data-y={y}>
          <div className="problem-card-surface"><Icon aria-hidden="true" strokeWidth={1.5}/><strong>{position === "ads" ? label : label.split(" ").map(word => <span key={word}>{word}</span>)}</strong><span className="problem-card-meter" aria-hidden="true"/></div>
        </div>)}
      </figure>
    </div>
  </section>;
}
