import { createElement } from "react";

// Preserve the semantic element and animation props; the public layout owns
// the shared cursor so individual headings never create competing overlays.
const HeadingCursor = ({ as: Heading = "h1", className = "", children, ...props }) =>
  createElement(Heading, { ...props, className: `heading-cursor-target ${className}`.trim() }, children);

export default HeadingCursor;
