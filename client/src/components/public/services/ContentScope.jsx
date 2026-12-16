import { Link } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import "../../../styles/content-scope.css";

const formats = [
  { title: "Social media grid posts", subtitle: "A consistent presence, post by post.", description: "Static posts and coordinated grids that give your message a clear visual direction across your social feed.", includes: ["Creative direction and post design", "Copy shaped around the message", "Assets prepared for agreed social formats"] },
  { title: "Festival stories & animated graphics", subtitle: "Give your announcements some movement.", description: "Animated festival stories that carry your greetings and brand style through each frame.", includes: ["A clear message and visual concept", "Graphic animation and transitions", "Exports for agreed placements"] },
  { title: "Reels & short-form video", subtitle: "A focused story, made for the screen.", description: "Short-form concepts and edits that turn your footage or an agreed production brief into a clear, watchable story.", includes: ["Concept and scripting direction", "Editing, pacing and on-screen text", "Final video in agreed formats"] },
];

export default function ContentScope() {
  return <section className="gcc-section" aria-labelledby="gcc-title"><div className="gcc-inner">
    <header className="gcc-heading"><div><p className="gsd-eyebrow">What’s included?</p><h2 id="gcc-title">The idea.<br /><em>Made into content.</em></h2></div><p>Choose the formats your message needs. We agree the deliverables, production requirements and revisions before the work begins.</p></header>
    <div className="gcc-list">{formats.map((format, index) => <details className="gcc-item" name="content-formats" key={format.title} open={index === 0}>
      <summary><span className="gcc-number" aria-hidden="true">0{index + 1}</span><h3>{format.title}</h3><span className="gcc-subtitle">{format.subtitle}</span><Plus size={19} strokeWidth={1.5} aria-hidden="true"/></summary>
      <div className="gcc-detail"><p>{format.description}</p><ul>{format.includes.map(item => <li key={item}>{item}</li>)}</ul></div>
    </details>)}</div>
    <Link className="gcc-catalogue" to="/services?category=content#service-catalogue">View content services & options<ArrowUpRight size={17} aria-hidden="true"/></Link>
  </div></section>;
}
