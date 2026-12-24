import { ArrowUpRight } from "lucide-react";

export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/karanchelani/";

/**
 * "Karan Chelani", linked to his LinkedIn profile wherever the site names him. Inside a sentence
 * the name stands alone and underlines on hover; `arrow` adds the external-link mark for a label
 * such as the founder card.
 */
export default function FounderLink({ className = "", arrow = false }) {
  return <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" className={`gv-person-link ${className}`.trim()}>
    <span className="gv-person-link__name">Karan Chelani</span>{arrow && <ArrowUpRight aria-hidden="true" />}<span className="gv-sr-only"> (LinkedIn, opens in a new tab)</span>
  </a>;
}
