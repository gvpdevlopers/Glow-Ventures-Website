import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { getPublicMetadata, publicMetaTags } from "../../config/public-site";

/** Keep SPA navigation in sync with the crawlable metadata emitted by Vite. */
export default function PublicSEO() {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = getPublicMetadata(pathname, import.meta.env.VITE_PUBLIC_SITE_URL);
    const previousTitle = document.title;
    document.title = meta.title;
    const restore = [];
    const update = (selector, create, attribute, value) => {
      let node = document.head.querySelector(selector);
      const existed = Boolean(node);
      const previous = node?.getAttribute(attribute);
      if (!node && value) {
        node = create(); document.head.append(node);
      }
      if (!node) return;
      if (value) node.setAttribute(attribute, value);
      else node.remove();
      restore.push(() => {
        if (!existed) node.remove();
        else {
          if (!node.isConnected) document.head.append(node);
          if (previous === null) node.removeAttribute(attribute);
          else node.setAttribute(attribute, previous);
        }
      });
    };
    publicMetaTags(meta).forEach(([attribute, key, value]) => {
      update(`meta[${attribute}="${key}"]`, () => {
        const node = document.createElement("meta"); node.setAttribute(attribute, key); return node;
      }, "content", value);
    });
    update('link[rel="canonical"]', () => {
      const node = document.createElement("link"); node.rel = "canonical"; return node;
    }, "href", meta.canonical);
    let schema = document.getElementById("public-schema");
    const existingSchema = schema;
    const previousSchema = schema?.textContent;
    if (meta.schema) {
      if (!schema) {
        schema = document.createElement("script"); schema.id = "public-schema"; schema.type = "application/ld+json"; document.head.append(schema);
      }
      schema.textContent = JSON.stringify(meta.schema);
    } else schema?.remove();
    return () => {
      document.title = previousTitle;
      restore.forEach(reset => reset());
      if (existingSchema) {
        if (!existingSchema.isConnected) document.head.append(existingSchema);
        existingSchema.textContent = previousSchema;
      } else schema?.remove();
    };
  }, [pathname]);
  return null;
}
