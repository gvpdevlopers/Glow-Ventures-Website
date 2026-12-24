// Text HR writes in Glow Hub: blank lines start a new paragraph, and words between
// **double asterisks** show in bold. It is always rendered as text, never as HTML.

const withBold = (text) => text.split(/\*\*(.+?)\*\*/g).map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : part));

export default function RichParagraphs({ text, className }) {
  return String(text || "").split(/\n{2,}/).filter((paragraph) => paragraph.trim())
    .map((paragraph, index) => <p key={index} className={className}>{withBold(paragraph)}</p>);
}
