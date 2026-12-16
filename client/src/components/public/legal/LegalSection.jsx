const legalSectionId = (number, title) => title === "Cookies and Similar Technologies" ? "cookies" : `policy-${number}`;

export default function LegalSection({ number, title, children }) {
 const id = legalSectionId(number, title);
 return <section className="legal-section" id={id} aria-labelledby={`${id}-title`}>
  <span className="legal-section-number" aria-hidden="true">{number}</span>
  <div><h2 id={`${id}-title`}>{title}</h2><div className="legal-prose">{children}</div></div>
 </section>;
}
