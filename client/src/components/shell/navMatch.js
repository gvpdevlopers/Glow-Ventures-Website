// Route matching for the hub header and drawer. One set of rules, so the module switcher, the page
// links and the drawer always agree on what is current.

export const trimSlash = (path) => path.replace(/\/+$/, "") || "/";
export const under = (to, path) => path === to || path.startsWith(`${to}/`);

/** The screen of `item.also` (not in the nav, but part of this item) that holds the address. */
export const aliasOf = (item, pathname) => item.also?.find((extra) => under(extra.to, trimSlash(pathname)));

export const matches = (item, pathname) => {
  if (item.external) return false;
  if (item.menu) return item.menu.some((entry) => matches(entry, pathname)) || under(item.to, trimSlash(pathname));
  const path = trimSlash(pathname);
  return (item.end ? path === item.to : under(item.to, path)) || Boolean(aliasOf(item, path));
};

/** Of several matching items (Overview at /admin and Orders at /admin/orders), the most specific one. */
export function bestMatch(items, pathname) {
  const path = trimSlash(pathname);
  let best = null;
  for (const item of items) {
    if (!matches(item, pathname)) continue;
    const entry = item.menu ? bestMatch(item.menu, pathname) : null;
    const length = (entry ? (aliasOf(entry, path)?.to || entry.to) : (aliasOf(item, path)?.to || item.to)).length;
    if (!best || length > best.length) best = { item, length };
  }
  return best?.item || null;
}

/** The module group holding the current page, when it has pages to switch between. */
export function currentGroup(sections, pathname) {
  for (const section of sections) for (const item of section.items) {
    if (item.items && item.items.some((child) => matches(child, pathname))) return item;
  }
  return null;
}

/** Modules (groups) and plain top-level links, in nav order. */
export const entriesOf = (sections) => sections.filter((section) => !section.menu).flatMap((section) => section.items);

/** Whether these sections have modules at all. Clients only have plain links: no switcher for them. */
export const hasModules = (sections) => entriesOf(sections).some((entry) => entry.items);

/** The links shown in the header: the current module's pages, or a client's plain links. */
export function contextItems(sections, pathname) {
  if (!hasModules(sections)) return { label: "Pages", items: entriesOf(sections) };
  const group = currentGroup(sections, pathname);
  return group ? { label: `${group.label} pages`, items: group.items } : null;
}
