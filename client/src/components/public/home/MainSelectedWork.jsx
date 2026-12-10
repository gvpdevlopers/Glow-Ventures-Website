import { ArrowUpRight, FileText } from "lucide-react";
import { m as motion, useReducedMotion } from "framer-motion";
import Reveal from "./HomeReveal";
import { Link } from "react-router-dom";
import useSelectedWorkPointer from "./useSelectedWorkPointer";
import { selectedWorkProjects } from "./selectedWorkProjects";
import "../../../styles/main-selected-work.css";

function ProjectAction({ project }) {
  if(!project.url) return null;
  const content=<>{project.action}<span><ArrowUpRight size={20} aria-hidden="true"/></span></>;
  return project.url.startsWith("/") ? <Link className="selected-project-action" to={project.url}>{content}</Link> : <a className="selected-project-action" href={project.url}>{content}</a>;
}

function ProjectVisual({ project }) {
  const reduce = useReducedMotion();
  return <motion.div className={`selected-project-image selected-project-image--${project.id}`}
    initial={reduce ? false : { opacity:.4, clipPath:"inset(0 0 5% 0)" }}
    whileInView={{opacity:1,clipPath:"inset(0 0 0% 0)"}}
    viewport={{once:true,amount:.12}} transition={{duration:reduce ? 0 : .65,ease:[.22,1,.36,1]}}>
    {project.image ? <img src={project.image} width={project.featured ? 1536 : 1280} height={project.featured ? 1024 : 800} alt={project.alt} loading="lazy" decoding="async"/> : <div className="selected-media-placeholder" role="img" aria-label="Editorial concept showing a brand storytelling direction."><div className="selected-editorial-sheet"><span className="selected-sheet-kicker">MEDIA / EDITORIAL</span><FileText strokeWidth={1} aria-hidden="true"/><strong>Your next<br/><em>brand story.</em></strong><div className="selected-sheet-rules" aria-hidden="true"><i/><i/><i/></div><span className="selected-sheet-footer">EDITORIAL CONCEPT</span></div></div>}
  </motion.div>;
}

function Project({ project }) {
  const ref=useSelectedWorkPointer();
  return <Reveal ref={ref} as="article" className={`selected-project selected-project--${project.id}`} y={16} delay={project.id==="media" ? .08 : 0}>
    <ProjectVisual project={project}/>
    {project.featured && <span className="selected-feature-label"><i/>Project Focus</span>}
    <div className="selected-project-copy"><p className="selected-project-category">{project.number} — {project.category}</p><h3>{project.title}</h3><p className="selected-project-description">{project.description}</p><p className="selected-project-services">{project.services}</p><p className="selected-project-asset-note">{project.assetNote}</p><ProjectAction project={project}/></div>
  </Reveal>;
}

export default function MainSelectedWork() {
  return <section className="main-selected-work" id="selected-work" aria-labelledby="selected-work-title"><div className="selected-work-inner">
    <header className="selected-work-header"><Reveal y={12}><p className="selected-work-eyebrow">SELECTED WORK</p><h2 id="selected-work-title">Work that moves brands <em className="home-heading-highlight">forward.</em></h2></Reveal><Reveal y={10} delay={.07}><p className="selected-work-description">Property campaigns that reach relevant buyers. Websites that make the next step clear. Brand stories shaped for the right audiences. Explore how strategy, creative and technology work together.</p><p className="selected-work-demo-note">Illustrative project approaches across marketing, web development and PR.</p></Reveal></header>
    <Project project={selectedWorkProjects[0]}/>
    <div className="selected-work-supporting">{selectedWorkProjects.slice(1).map(project=><Project key={project.id} project={project}/>)}</div>
    <Reveal className="selected-work-ending" y={8}><p>Have a project in mind? Let’s talk about the work that matters to you.</p><Link to="/contact">Talk about your project <span><ArrowUpRight size={18} aria-hidden="true"/></span></Link><small>Start a conversation with our team.</small></Reveal>
  </div></section>;
}
