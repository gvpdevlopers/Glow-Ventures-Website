import { ArrowUpRight, Mail, Phone, MapPin } from "lucide-react";
const contacts = [
 { label:"Email", value:"team@glowventures.org", href:"mailto:team@glowventures.org", Icon:Mail },
 { label:"Phone", value:"+91 94995 55444", href:"tel:+919499555444", Icon:Phone },
];
export default function ContactInfo() {
 return <aside className="gvc-info"><p className="gvc-eyebrow">Prefer to talk?</p><h2>Call or email.<br /><em>We’re happy to talk.</em></h2><div className="gvc-details">{contacts.map(({label,value,href,Icon})=><a key={label} href={href}><Icon size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>{label}</small><strong>{value}</strong></span><ArrowUpRight size={17} aria-hidden="true"/></a>)}<div className="gvc-location"><MapPin size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>Based in</small><strong>Ahmedabad & Palanpur, Gujarat</strong></span></div></div><div className="gvc-next"><p className="gvc-next__title">What happens next</p><ol>{["We read your message and get back to you.","A short call to understand your goals and constraints.","A clear recommendation and scope. No obligation to continue."].map((item,i)=><li key={item}><span aria-hidden="true">{i+1}</span>{item}</li>)}</ol></div></aside>;
}
