import { ArrowUpRight, Clock, Mail, MessageCircle, Phone, MapPin } from "lucide-react";
import { whatsappUrl } from "../contactLinks";
const contacts = [
 { label:"Email", value:"team@glowventures.org", href:"mailto:team@glowventures.org", Icon:Mail },
 { label:"Phone", value:"+91 94995 55444", href:"tel:+919499555444", Icon:Phone },
 { label:"WhatsApp", value:"Message us on WhatsApp", href:whatsappUrl, Icon:MessageCircle, external:true },
];
const facts = [
 { label:"Based in", value:"Ahmedabad & Palanpur, Gujarat", Icon:MapPin },
 { label:"Office hours", value:"Mon – Sat, 10:30 am – 7:30 pm IST", Icon:Clock },
];
const steps = ["We read your message and reply within one working day.", "A free consultation call to understand your goals and constraints.", "A clear recommendation and scope. No obligation to continue."];
export default function ContactInfo() {
 return <aside className="gvc-info"><p className="gv-eyebrow">Prefer to talk?</p><h2 className="gvc-heading">Call, WhatsApp or email.<br /><em>Whichever suits you.</em></h2><div className="gvc-details">{contacts.map(({label,value,href,Icon,external})=><a key={label} href={href} {...(external ? { target:"_blank", rel:"noopener noreferrer" } : {})}><Icon size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>{label}</small><strong>{value}</strong></span><ArrowUpRight size={17} aria-hidden="true"/></a>)}{facts.map(({label,value,Icon})=><div key={label} className="gvc-fact"><Icon size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>{label}</small><strong>{value}</strong></span></div>)}</div><div className="gvc-next"><p className="gvc-next__title">What happens next</p><ol>{steps.map((item,i)=><li key={item}><span aria-hidden="true">{i+1}</span>{item}</li>)}</ol></div></aside>;
}
