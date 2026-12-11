import { ArrowUpRight, Mail, Phone, MapPin } from "lucide-react";
const contacts = [
 { label:"Email", value:"team@glowventures.org", href:"mailto:team@glowventures.org", Icon:Mail },
 { label:"Phone", value:"+91 94995 55444", href:"tel:+919499555444", Icon:Phone },
];
export default function ContactInfo() {
 return <aside className="gvc-info"><p className="gvc-eyebrow">Get in touch</p><h2>A direct line.<br /><em>A fresh start.</em></h2><div className="gvc-details">{contacts.map(({label,value,href,Icon})=><a key={label} href={href}><Icon size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>{label}</small><strong>{value}</strong></span><ArrowUpRight size={17} aria-hidden="true"/></a>)}<div className="gvc-location"><MapPin size={19} strokeWidth={1.5} aria-hidden="true"/><span><small>Based in</small><strong>Palanpur, Gujarat, India</strong></span></div></div><p className="gvc-note">Not sure which service you need? Start with your goal. We can work out the next step together.</p></aside>;
}
