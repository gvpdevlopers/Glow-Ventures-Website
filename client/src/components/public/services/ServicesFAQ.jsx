import { Link } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import { m as motion, useReducedMotion } from "framer-motion";
import "../../../styles/services-faq.css";

const questions = [
 { question:"How do I know which service I need?", answer:"Start with what you want to change: reaching a new audience, improving visibility or making your message clearer. Share your goals and what you have tried so far. We can help you identify a useful starting point without expecting you to arrive with a finished brief." },
 { question:"Can I combine different services?", answer:"Yes. A project can bring together marketing, PR, search, content or development where they support the same goal. The combination should follow your priorities and budget, rather than adding services for the sake of it." },
 { question:"Do I need ongoing support or a single project?", answer:"That depends on the work. A campaign launch or website may have a defined scope, while activities such as social media and SEO may need ongoing attention. We will discuss the scope, deliverables and duration before you decide." },
 { question:"How is pricing decided?", answer:"Pricing depends on the service, deliverables and scope. Published services show available pricing or options in the catalogue. For a different requirement or a combination of services, contact us to discuss a suitable scope and quote." },
 { question:"What happens after I send an enquiry?", answer:"Our team reviews your message and gets in touch to understand the requirement. We may ask about your audience, priorities, timing and budget, then discuss an appropriate next step. Sending an enquiry does not place an order." },
];

export default function ServicesFAQ() {
 const reduced=useReducedMotion();
 return <section className="gsf-section" aria-labelledby="gsf-title"><div className="gsf-inner">
  <motion.header className="gsf-intro" initial={reduced?false:{opacity:0,y:14}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.2}} transition={{duration:reduced?0:.6}}><p className="gsf-eyebrow">Before we begin</p><h2 id="gsf-title">A few questions.<br /><em>Clearer next steps.</em></h2><p>No perfect brief required. Here are a few things that may help you get started.</p><Link className="gsf-contact" to="/contact">Have another question?<ArrowUpRight size={17}/></Link></motion.header>
  <div className="gsf-list">{questions.map(({question,answer},index)=><details name="services-faq" className="gsf-item" key={question}><summary><span className="gsf-number" aria-hidden="true">0{index+1}</span><h3>{question}</h3><span className="gsf-toggle" aria-hidden="true"><Plus size={18} strokeWidth={1.5}/></span></summary><div className="gsf-answer"><p>{answer}</p></div></details>)}</div>
 </div></section>;
}
