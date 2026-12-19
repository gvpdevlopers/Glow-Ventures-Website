export default function ClientQuote({ quote, className = "" }) {
  return <figure className={`gw-quote ${className}`.trim()}>
    <blockquote><p>{quote.text}</p></blockquote>
    <figcaption><span className="gw-quote__name">{quote.name}</span>{quote.role && <span className="gw-quote__role">{quote.role}</span>}</figcaption>
  </figure>;
}
