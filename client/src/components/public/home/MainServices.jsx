import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "../Reveal";
import ServicesLayerStack from "./ServicesLayerStack";
import "../../../styles/main-services.css";

const disciplines = [
  { title: "Marketing & PR", statement: "Get in front of the right people.", description: "Meta and Google campaigns to find your audience, plus PR and influencer work to get you talked about.", category: "pr" },
  { title: "SEO", statement: "Be the answer when they search.", description: "Keyword research, technical fixes and content that earn you a place in the results, and help you keep it.", category: "seo" },
  { title: "Content", statement: "Make something worth watching.", description: "Strategy, scripts, video and creative built to be watched, not scrolled past.", category: "content" },
  { title: "Development", statement: "A website that does its job.", description: "Business sites and online stores on Shopify, WordPress and custom technologies. Fast, clear and built to turn visitors into customers.", category: "development" },
];

export default function MainServices() {
  const reduce = useReducedMotion();
  return <section className="main-services" id="what-we-do" aria-labelledby="main-services-title">
    <div className="services-story-stage">
      <div className="services-story-layout">
        <header className="services-story-intro">
          <Reveal duration={HOME_MOTION.reveal} y={12}><p className="services-story-eyebrow">WHAT WE DO</p></Reveal>
          <Reveal duration={HOME_MOTION.reveal} delay={.06} y={12}><h2 id="main-services-title"><span>Four disciplines,</span><em>one brief.</em></h2></Reveal>
          <Reveal duration={HOME_MOTION.reveal} delay={.12} y={12}><p className="services-story-summary">A connected approach to build visibility, demand and growth for your brand.</p></Reveal>
        </header>
        <div className="services-card-composition">
          <svg className="services-card-connections" viewBox="0 0 1000 600" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path d="M310 140C365 140 355 190 410 190M690 150C635 150 650 285 590 285M310 450C365 450 355 385 410 385M690 460C640 460 645 490 590 490"/>
            {[[310,140],[690,150],[310,450],[690,460],[410,190],[590,285],[410,385],[590,490]].map(([cx,cy])=><circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.5"/>)}
          </svg>
          <motion.div className="services-central-visual" initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: reduce ? 0 : HOME_MOTION.reveal, ease: HOME_MOTION.ease }}>
            <ServicesLayerStack active={0} enhanced={false}/>
          </motion.div>
          {disciplines.map((item, index) => <motion.article id={`service-story-${item.category}`} className={`services-story-item services-card-${item.category}`} key={item.category} initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: reduce ? 0 : HOME_MOTION.reveal, delay: reduce ? 0 : index * .05, ease: HOME_MOTION.ease }}>
            <h3 className="services-story-label"><span>0{index + 1}</span>{item.title}</h3>
            <p className="services-story-promise">{item.statement}</p>
            <p className="services-story-description">{item.description}</p>
            <Link className="services-story-link" to={`/services?category=${item.category}`}>Explore {item.title}<span><ArrowRight size={17} aria-hidden="true"/></span></Link>
          </motion.article>)}
        </div>
      </div>
    </div>
  </section>;
}
