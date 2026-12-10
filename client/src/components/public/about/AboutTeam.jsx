import { m as motion, useReducedMotion } from "framer-motion";
import "../../../styles/about-team.css";

// Illustrative profiles only; replace with approved names, roles and photographs.
const profiles = [
  { name: "Arjun Mehta", initials: "AM", discipline: "Strategy", role: "Strategy & client partnerships", description: "Connects business priorities to a clear brief and keeps the work aligned.", image: null },
  { name: "Mira Shah", initials: "MS", discipline: "Marketing", role: "Marketing, search & content", description: "Brings campaigns, search and content together around a consistent message.", image: null },
  { name: "Kabir Rao", initials: "KR", discipline: "Design & technology", role: "Design & development", description: "Shapes useful digital experiences, from visual design to the website build.", image: null },
];

export default function AboutTeam() {
  const reduced = useReducedMotion();
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .12 },
    transition: { duration: reduced ? 0 : .6, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gat-section" aria-labelledby="gab-team-title">
    <div className="gat-inner">
      <motion.div className="gat-heading" {...reveal(0)}><div><p className="gat-eyebrow">Behind the work</p><h2 id="gab-team-title">The people<br /><em>doing the work.</em></h2></div><p>Good collaboration starts with knowing who’s responsible for what. Here’s how the work comes together across the team.</p></motion.div>
      <div className="gat-profiles-label"><span>Illustrative team profiles</span><p>Sample names and responsibilities</p></div>
      <div className="gat-grid">
        {profiles.map((profile, index) => <motion.article key={profile.name} className="gat-profile" aria-labelledby={`gat-person-${index}`} {...reveal(index * .07)}>
          <div className="gat-portrait" style={{ "--gat-portrait-tone": ["#e8e8e3", "#deded8", "#e3e3df"][index] }}>
            {profile.image ? <img src={profile.image} alt={profile.name} width="640" height="640" loading="lazy" decoding="async" /> : <div className="gat-monogram" aria-hidden="true"><span>{profile.initials[0]}</span><em>{profile.initials[1]}</em></div>}
            <span className="gat-sample">Sample profile</span>
            <div className="gat-portrait-caption" aria-hidden="true"><span>0{index + 1}</span><span>{profile.discipline}</span></div>
          </div>
          <div className="gat-person-meta"><h3 id={`gat-person-${index}`}>{profile.name}</h3><p>{profile.role}</p></div>
          <p className="gat-description">{profile.description}</p>
        </motion.article>)}
      </div>
      <motion.div className="gat-closing" {...reveal(0)}><p>Individual expertise.<br /><em>Shared ownership.</em></p><span>One team across strategy, marketing, creative and technology.</span></motion.div>
    </div>
  </section>;
}
