// Which box scrolls a dashboard page. On desktop the content area (#hub-main) scrolls under the fixed
// top bar, like the module frames do; on phones and on the public site the window scrolls.
// Code that reads or sets the page's scroll position goes through these, so it works in both.

function contentArea() {
  const node = document.getElementById("hub-main");
  return node && /(auto|scroll)/.test(getComputedStyle(node).overflowY) ? node : null;
}

/** How far the page is scrolled down, in pixels. */
export function pageScrollTop() {
  const node = contentArea();
  return node ? node.scrollTop : window.scrollY;
}

/** True when the page is scrolled to (within `slack` pixels of) the bottom. */
export function pageAtBottom(slack = 4) {
  const node = contentArea();
  if (node) return node.scrollTop + node.clientHeight >= node.scrollHeight - slack;
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - slack;
}

/** window.scrollTo for the page, whichever box scrolls it. */
export function scrollPageTo(options) {
  (contentArea() || window).scrollTo(options);
}

/** Listens to the page scrolling; returns a function that stops listening. */
export function onPageScroll(listener) {
  const target = contentArea() || window;
  target.addEventListener("scroll", listener, { passive: true });
  return () => target.removeEventListener("scroll", listener);
}
