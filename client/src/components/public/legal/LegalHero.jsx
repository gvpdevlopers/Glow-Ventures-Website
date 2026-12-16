import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import "../../../styles/legal-pages.css";

const names = {
 "Privacy Policy": ["Privacy", "Policy."],
 "Terms & Conditions": ["Terms &", "Conditions."],
 "Refund & Cancellation": ["Refund &", "Cancellation."],
 "Cookie Policy": ["Cookie", "Policy."],
};
export default function LegalHero({ eyebrow, description, lastUpdated = "September 2026", policyType = "Website & Client Platform" }) {
 const [title, highlight] = names[eyebrow] || [eyebrow, "Glow Ventures."];
 return <BrandIntroHero id="legal-page-title" className="legal-hero" eyebrow="Glow Ventures / Policies" title={title} highlight={highlight} description={description}
 detail={`Last updated ${lastUpdated} | ${policyType}`}
 actions={<ButtonWithIcon asChild><a href="#policy-content">Read the policy</a></ButtonWithIcon>} />;
}
