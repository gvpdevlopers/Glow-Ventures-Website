import { Link } from "react-router-dom";
import { Plus, ArrowUpRight } from "lucide-react";
import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import MainFinalCTA from "../home/MainFinalCTA";
import ServiceWork from "../work/ServiceWork";
import "../../../styles/content-needs.css";
import "../../../styles/content-scope.css";
import "../../../styles/content-process.css";
import "../../../styles/content-faq.css";

const Lines = ({ text }) => <>{text[0]}<br/><em>{text[1]}</em></>;

export default function ServiceLanding({page,needs,capabilities,steps,questions}) {
 const id = part => `${page.key}-${part}`;
 return <div className={`gsd-page gsd-page--content gsd-page--${page.key}`}>
  <BrandIntroHero id={id("hero-title")} className="gsd-hero" eyebrow={page.name} title={page.title[0]} highlight={page.title[1]} description={page.description} detail={page.detail} actions={<ButtonWithIcon asChild><Link to={`/contact?service=${encodeURIComponent(page.name)}#contact-form`}>{page.button}</Link></ButtonWithIcon>}/>
  <section className="gcn-section" aria-labelledby={id("needs-title")}><div className="gcn-inner"><div className="gcn-intro"><p className="gsd-eyebrow">Sound familiar?</p><h2 id={id("needs-title")}><Lines text={page.needsTitle}/></h2><p className="gcn-description">{page.needsDescription}</p></div><ol className="gcn-needs">{needs.map((item,i)=><li key={item.title}><span className="gcn-number" aria-hidden="true">0{i+1}</span><div><h3>{item.title}</h3><p>{item.description}</p></div></li>)}</ol></div></section>
  <section className="gcc-section" aria-labelledby={id("scope-title")}><div className="gcc-inner"><header className="gcc-heading"><div><p className="gsd-eyebrow">What’s included?</p><h2 id={id("scope-title")}><Lines text={page.scopeTitle}/></h2></div><p>{page.scopeDescription}</p></header><div className="gcc-list">{capabilities.map((item,i)=><details className="gcc-item" name={id("capabilities")} key={item.title} open={i===0}><summary><span className="gcc-number" aria-hidden="true">0{i+1}</span><h3>{item.title}</h3><span className="gcc-subtitle">{item.subtitle}</span><Plus size={19} strokeWidth={1.5} aria-hidden="true"/></summary><div className="gcc-detail"><p>{item.description}</p><ul>{item.includes.map(text=><li key={text}>{text}</li>)}</ul></div></details>)}</div><Link className="gcc-catalogue" to={`/services?category=${page.key}#service-catalogue`}>View services & options<ArrowUpRight size={17} aria-hidden="true"/></Link></div></section>
  <section className="gcp-section" aria-labelledby={id("process-title")}><div className="gcp-inner"><header className="gcp-heading"><div><p className="gsd-eyebrow">Our process</p><h2 id={id("process-title")}><Lines text={page.processTitle}/></h2></div><p>{page.processDescription}</p></header><ol className="gcp-steps">{steps.map((item,i)=><li key={item.title}><div className="gcp-step-top" aria-hidden="true"><span>0{i+1}</span><i/></div><h3>{item.title}</h3><p>{item.description}</p><span className="gcp-output">{item.output}</span></li>)}</ol></div></section>
  <ServiceWork service={page.name} id={id("work-title")}/>
  <section className="gcf-section" aria-labelledby={id("faq-title")}><div className="gcf-inner"><header className="gcf-heading"><p className="gsd-eyebrow">Still have questions?</p><h2 id={id("faq-title")}><Lines text={page.faqTitle}/></h2><p>{page.faqDescription}</p></header><div className="gcf-list">{questions.map((item,i)=><details className="gcf-item" name={id("faq")} key={item.question}><summary><span aria-hidden="true">0{i+1}</span><h3>{item.question}</h3><Plus size={18} strokeWidth={1.5} aria-hidden="true"/></summary><p>{item.answer}</p></details>)}</div></div></section>
  <MainFinalCTA id={id("cta-title")} className="services-final-cta" heading={<><span>{page.ctaTitle[0]}</span><span><em>{page.ctaTitle[1]}</em></span></>} description={page.ctaDescription} buttonLabel={page.button}/>
 </div>;
}
