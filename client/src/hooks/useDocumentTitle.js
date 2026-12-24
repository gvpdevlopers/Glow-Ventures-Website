import { useEffect } from "react";

/**
 * Names the browser tab for a signed-in or sign-in page. index.html carries the plain
 * "Glow Ventures" until a page sets its own; website pages use PublicSEO instead.
 */
export default function useDocumentTitle(title) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
