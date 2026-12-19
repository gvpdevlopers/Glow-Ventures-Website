import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import DevelopmentService from "../components/public/services/DevelopmentService";
import SeoService from "../components/public/services/SeoService";
import MarketingService from "../components/public/services/MarketingService";
import ContentFAQ from "../components/public/services/ContentFAQ";
import ContentProcess from "../components/public/services/ContentProcess";
import ContentScope from "../components/public/services/ContentScope";
import ContentNeeds from "../components/public/services/ContentNeeds";
import BrandIntroHero from "../components/public/BrandIntroHero";
import { ButtonWithIcon } from "../components/ui/button-witn-icon";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import ServiceWork from "../components/public/work/ServiceWork";
import { getServiceDetail, serviceDetails } from "../components/public/services/serviceDetails";
import "../styles/service-detail.css";
import "../styles/services-final-cta.css";
import "../styles/content-page-rhythm.css";

export default function ServiceDetail() {
 const { serviceSlug }=useParams();
 const service=getServiceDetail(serviceSlug);
 if(!service) return <Navigate to="/services" replace/>;
 if(service.key === "marketing") return <MarketingService/>;
 if(service.key === "seo") return <SeoService/>;
 if(service.key === "development") return <DevelopmentService/>;
 return <div className={`gsd-page${service.key === "content" ? " gsd-page--content" : ""}`}><BrandIntroHero id="gsd-title" className="gsd-hero" eyebrow={service.name} title={service.title} highlight={service.highlight} description={service.description} detail={service.key === "content" ? "Social content / Animated graphics / Reels" : undefined} actions={<ButtonWithIcon asChild><Link to={`/contact?service=${encodeURIComponent(service.name)}#contact-form`}>{service.key === "content" ? "Discuss your content" : "Discuss your project"}</Link></ButtonWithIcon>}/>
 {service.key === "content" && <ContentNeeds />}
 {service.key === "content" ? <ContentScope /> : <section className="gsd-scope" aria-labelledby="gsd-scope-title"><div className="gsd-inner"><Link className="gsd-back" to="/services"><ArrowLeft size={16}/>All service areas</Link><div className="gsd-scope-heading"><div><p className="gsd-eyebrow">{service.key === "content" ? "What’s included?" : "What can we take on?"}</p><h2 id="gsd-scope-title">A defined scope.<br /><em>Work with a purpose.</em></h2></div><p>{service.fit}</p></div><div className="gsd-deliverables">{service.scope.map((item,index)=><article key={item.title}><span className="gsd-index" aria-hidden="true">0{index+1}</span><h3>{item.title}</h3><p>{item.description}</p></article>)}</div><p className="gsd-boundary">{service.boundary}</p><Link className="gsd-catalogue" to={`/services?category=${service.key}#service-catalogue`}>View published services & options<ArrowUpRight size={17}/></Link></div></section>}
 {service.key === "content" ? <ContentProcess /> : <section className="gsd-prepare" aria-labelledby="gsd-prepare-title"><div className="gsd-inner gsd-prepare-grid"><div><p className="gsd-eyebrow">What should you bring?</p><h2 id="gsd-prepare-title">Bring the context.<br /><em>We can shape the brief.</em></h2><p>You do not need all the answers. These details help us understand the work before recommending a scope.</p></div><ul>{service.prepare.map((item,index)=><li key={item}><span aria-hidden="true">0{index+1}</span>{item}</li>)}</ul></div></section>}
 <ServiceWork service={service.name} id="service-work-title"/>
 {service.key === "content" ? <ContentFAQ /> : <section className="gsd-questions" aria-labelledby="gsd-questions-title"><div className="gsd-inner"><h2 id="gsd-questions-title">Good to know.</h2>{service.questions.map(item=><details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}<nav className="gsd-related" aria-label="Other service areas">{serviceDetails.filter(item=>item.key!==service.key).map(item=><Link key={item.key} to={`/services/${item.slug}`}>{item.name}<ArrowUpRight size={15}/></Link>)}</nav></div></section>}
 <MainFinalCTA id="service-detail-cta-title" className="services-final-cta"
 heading={service.key === "content" ? <><span>An idea in mind?</span><span><em>Let’s create it.</em></span></> : <><span>Let’s define</span><span><em>the right brief.</em></span></>}
 description={service.key === "content" ? "A social post, an animated story or your next reel. Tell us what you have in mind, and we can shape the brief together." : "Tell us about the requirement, what you already have and what needs to happen next. Start with a free consultation."}
 buttonLabel={service.key === "content" ? "Discuss your content" : undefined}/>

 </div>;
}
