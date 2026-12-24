import { Plus } from "lucide-react";
import { m as motion, useReducedMotion } from "framer-motion";
import ArrowLink from "../ArrowLink";
import "../../../styles/services-faq.css";

const questions = [
 { question:"How do I know which service I need?", answer:"Start with what you want to change, and tell us what you’ve tried so far. We’ll suggest where to begin, so you don’t need a finished brief." },
 { question:"Can I combine different services?", answer:"Yes. We combine marketing, PR, search, content and development when they serve the same goal, and only as far as your priorities and budget need." },
 { question:"Do I need ongoing support or a single project?", answer:"It depends on the work. A launch or a website usually has a fixed scope, while social media and SEO need ongoing attention. We agree the scope and duration before you decide." },
 { question:"How is pricing decided?", answer:"By the service, the deliverables and the scope. Published services show a starting price; for anything else, tell us what you need and we’ll quote for it." },
];

export default function ServicesFAQ() {
 const reduced=useReducedMotion();
 return <section className="gsf-section" aria-labelledby="gsf-title"><div className="gsf-inner">
  <motion.header className="gsf-intro" initial={reduced?false:{opacity:0,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:reduced?0:.6}}><p className="gv-eyebrow">FAQ</p><h2 id="gsf-title" className="gv-h2">Questions we<br /><em>hear a lot.</em></h2><p>No perfect brief required. Here are a few things that may help you get started.</p><ArrowLink className="gsf-contact" to="/contact">Have another question?</ArrowLink></motion.header>
  <div className="gsf-list">{questions.map(({question,answer},index)=><details name="services-faq" className="gsf-item" key={question}><summary><span className="gsf-number" aria-hidden="true">0{index+1}</span><h3>{question}</h3><span className="gsf-toggle" aria-hidden="true"><Plus size={18} strokeWidth={1.5}/></span></summary><div className="gsf-answer"><p>{answer}</p></div></details>)}</div>
 </div></section>;
}
