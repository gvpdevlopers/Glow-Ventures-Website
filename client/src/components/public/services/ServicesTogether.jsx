import { useEffect, useRef, useState } from "react";
import { Megaphone, Search, Clapperboard, MousePointer2 } from "lucide-react";
import { m as motion, useInView, useReducedMotion } from "framer-motion";
import "../../../styles/services-together.css";

const plans = [
 { label:"Launch an offer", summary:"Introduce a new product or service.", statement:"A clear message. A focused launch. An easy next step.", rows:[
  { name:"Content & creative", role:"Define the message and visuals", Icon:Clapperboard },
  { name:"Marketing & PR", role:"Reach the right audience", Icon:Megaphone },
  { name:"Website experience", role:"Make enquiries easy", Icon:MousePointer2 },
 ]},
 { label:"Grow visibility", summary:"Reach more potential customers.", statement:"Get found by the right people. Give them a reason to choose you.", rows:[
  { name:"Search visibility", role:"Improve how customers find you", Icon:Search },
  { name:"Content & creative", role:"Answer the questions that matter", Icon:Clapperboard },
  { name:"Marketing & PR", role:"Extend your reach", Icon:Megaphone },
 ]},
 { label:"Clarify your message", summary:"Explain your offer with confidence.", statement:"Make your offer clear, wherever people find you.", rows:[
  { name:"Content & creative", role:"Refine your words and visuals", Icon:Clapperboard },
  { name:"Marketing & PR", role:"Share a consistent message", Icon:Megaphone },
  { name:"Website experience", role:"Bring key pages into line", Icon:MousePointer2 },
 ]},
];

export default function ServicesTogether() {
 const [active,setActive]=useState(0);
 const reduced=useReducedMotion();
 const sectionRef=useRef(null);
 const inView=useInView(sectionRef,{amount:.3});
 const [interacting,setInteracting]=useState(false);
 const [focused,setFocused]=useState(false);
 const [pageVisible,setPageVisible]=useState(()=>typeof document==="undefined"||!document.hidden);
 useEffect(()=>{
  const onVisibility=()=>setPageVisible(!document.hidden);
  document.addEventListener("visibilitychange",onVisibility);
  return ()=>document.removeEventListener("visibilitychange",onVisibility);
 },[]);
 const playing=inView&&pageVisible&&!reduced&&!interacting&&!focused;
 useEffect(()=>{
  if(!playing) return;
  const timer=setTimeout(()=>setActive(current=>(current+1)%plans.length),7000);
  return ()=>clearTimeout(timer);
 },[active,playing]);
 const plan=plans[active];
 return <section ref={sectionRef} className="gst-section" aria-labelledby="gst-title" onPointerEnter={event=>{if(event.pointerType==="mouse")setInteracting(true);}} onPointerLeave={()=>setInteracting(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}}><div className="gst-inner">
  <div className="gst-intro"><p className="gst-eyebrow">Have a goal in mind?</p><h2 id="gst-title">Start there.<br /><em>We’ll build around it.</em></h2><p className="gst-description">Tell us what you want to achieve. We bring together the services you need.</p>
  </div>
  <div className="gst-example">
   <div className="gst-goals" role="group" aria-label="Choose your business goal">{plans.map((item,index)=><button type="button" key={item.label} aria-pressed={active===index} aria-controls="gst-plan" onPointerEnter={event=>{if(event.pointerType==="mouse")setActive(index);}} onFocus={()=>setActive(index)} onClick={()=>setActive(index)}><span className="gst-goal-top" aria-hidden="true"><span>0{index+1}</span><i/></span><span className="gst-goal-name">{item.label}</span><span className="gst-goal-summary">{item.summary}</span></button>)}</div>
  <motion.div className="gst-board gst-board--plan" id="gst-plan" initial={reduced?false:{opacity:.4,y:7}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.35,ease:[.22,1,.36,1]}} aria-live={playing ? "off" : "polite"} aria-atomic="true">
   <div className="gst-brief"><span className="gst-board-label">0{active+1} / {plan.label}</span><h3 key={active} className="gst-statement">{plan.statement}</h3></div>
   <ul className="gst-contributions">{plan.rows.map(({name,role,Icon})=><li key={name}><span className="gst-icon"><Icon size={20} strokeWidth={1.4} aria-hidden="true"/></span><div><h4>{name}</h4><p>{role}.</p></div></li>)}</ul>
  </motion.div>

  </div>
 </div></section>;
}
