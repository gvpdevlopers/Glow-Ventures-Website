import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";

/** Text link with an outlined arrow circle. External/mail/tel links render <a>. */
export default function ArrowLink({ to, children, className = "", diagonal = false, ...rest }) {
  const Icon = diagonal ? ArrowUpRight : ArrowRight;
  const content = <>
    <span className="gv-arrow-link__label">{children}</span>
    <span className="gv-arrow-link__icon" aria-hidden="true"><Icon strokeWidth={1.7} /></span>
  </>;
  const classes = `gv-arrow-link${className ? ` ${className}` : ""}`;
  if (/^(https?:|mailto:|tel:)/.test(to)) return <a className={classes} href={to} {...rest}>{content}</a>;
  return <Link className={classes} to={to} {...rest}>{content}</Link>;
}
