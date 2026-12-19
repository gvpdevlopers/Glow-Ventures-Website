// Public identity uses the documented production origin, never the preview host.
export const DEFAULT_SITE_URL = "https://glowventures.org";

export function resolveSiteUrl(value = DEFAULT_SITE_URL) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("VITE_PUBLIC_SITE_URL must be an HTTPS origin without a path, query or credentials.");
  }
  return url.origin;
}

import { caseStudies } from "../data/caseStudies.js";

export const publicPages = {
  "/": {
    title: "Glow Ventures | Full-Service Digital Marketing Agency",
    description: "Glow Ventures is a full-service digital marketing agency covering advertising, PR, SEO, content, creative and web development. Start with a free consultation.",
  },
  "/about": { title: "About | Glow Ventures", description: "Meet Glow Ventures, a digital marketing agency working across advertising, PR, SEO, content, creative and web development since 2017." },
  "/services": { title: "Digital Marketing Services | Glow Ventures", description: "Explore Glow Ventures services across digital marketing, PR, SEO, content, creative and web development." },
  "/services/digital-marketing-pr": { title:"Digital Marketing & PR | Glow Ventures", description:"Explore paid advertising, social media management, PR and influencer outreach with a scope shaped around your business." },
  "/services/seo-search-visibility": { title:"SEO & Search Visibility | Glow Ventures", description:"Technical SEO, local search visibility and content strategy that help relevant customers discover your business." },
  "/services/content-creative": { title:"Content & Creative | Glow Ventures", description:"Campaign concepts, copy, design and video content shaped around a clear message and audience." },
  "/services/web-development-technology": { title:"Web Development & Technology | Glow Ventures", description:"Business websites, online stores and responsive development with clear scope and a practical enquiry journey." },
  "/work": { title: "Work | Glow Ventures", description: "Websites, shoots, ads, SEO and PR for brands like 8mm, Swagat Anmol, The Cove, T-Series and Prime Video. See the work of Glow Ventures." },
  ...Object.fromEntries(caseStudies.map(study => [`/work/${study.slug}`, { title: `${study.title.replace(/\.$/, "")} | Glow Ventures`, description: study.summary }])),
  "/contact": { title: "Contact | Glow Ventures", description: "Discuss your brand, business priorities and next steps with Glow Ventures. Request a free consultation." },
  "/cookie-policy": { title: "Cookie Policy | Glow Ventures", description: "Information about cookies and similar technologies used by Glow Ventures." },
  "/privacy-policy": { title: "Privacy Policy | Glow Ventures", description: "Read how Glow Ventures collects, uses and protects your information." },
  "/terms-conditions": { title: "Terms & Conditions | Glow Ventures", description: "Read the terms and conditions for using Glow Ventures services and website." },
  "/refund-cancellation": { title: "Refund & Cancellation | Glow Ventures", description: "Read the Glow Ventures refund and cancellation policy." },
};
// Short or retired paths. The public build writes a redirect page for each (see vite.config.js).
export const publicAliases = { "/privacy": "/privacy-policy", "/terms": "/terms-conditions", "/home-2": "/", "/home-3": "/", "/home-4": "/" };

export function getPublicMetadata(pathname = "/", siteUrl = DEFAULT_SITE_URL) {
  const origin = resolveSiteUrl(siteUrl);
  const cleanPath = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const path = publicAliases[cleanPath] || cleanPath;
  const page = publicPages[path];
  const canonical = `${origin}${path === "/" ? "/" : path}`;
  const image = `${origin}/social-preview.png`;
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  return {
    title: page?.title || "Page not found | Glow Ventures",
    description: page?.description || "This page is not available. Explore Glow Ventures services or contact our team.",
    canonical: page ? canonical : null,
    image,
    robots: page ? "index, follow" : "noindex, follow",
    schema: page ? {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", "@id": organizationId, name: "Glow Ventures", url: `${origin}/`, logo: `${origin}/Logo.png`, foundingDate: "2017", email: "team@glowventures.org", telephone: "+919499555444", address: [{ "@type": "PostalAddress", addressLocality: "Ahmedabad", addressRegion: "Gujarat", addressCountry: "IN" }, { "@type": "PostalAddress", addressLocality: "Palanpur", addressRegion: "Gujarat", addressCountry: "IN" }], sameAs: ["https://www.linkedin.com/company/glow-ventures/posts/", "https://www.instagram.com/glowventures/"] },
        { "@type": "WebSite", "@id": websiteId, url: `${origin}/`, name: "Glow Ventures", publisher: { "@id": organizationId }, inLanguage: "en" },
        { "@type": "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: page.title, description: page.description, isPartOf: { "@id": websiteId }, about: { "@id": organizationId }, inLanguage: "en" },
      ],
    } : null,
  };
}

export function publicMetaTags(meta) {
  return [
    ["name", "description", meta.description],
    ["name", "robots", meta.robots],
    ["property", "og:type", "website"],
    ["property", "og:site_name", "Glow Ventures"],
    ["property", "og:locale", "en_IN"],
    ["property", "og:title", meta.title],
    ["property", "og:description", meta.description],
    ["property", "og:url", meta.canonical],
    ["property", "og:image", meta.image],
    ["property", "og:image:type", "image/png"],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", "Glow Ventures - Good ideas. Made to move."],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", meta.title],
    ["name", "twitter:description", meta.description],
    ["name", "twitter:image", meta.image],
    ["name", "twitter:image:alt", "Glow Ventures - Good ideas. Made to move."],
  ];
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

export function renderPublicHead(meta) {
  return [
    "<!-- public:seo:start -->",
    `<title>${escapeHtml(meta.title)}</title>`,
    ...publicMetaTags(meta).filter(([, , value]) => value).map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`),
    meta.canonical ? `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />` : "",
    meta.schema ? `<script id="public-schema" type="application/ld+json">${JSON.stringify(meta.schema).replace(/</g, "\\u003c")}</script>` : "",
    "<!-- public:seo:end -->",
  ].filter(Boolean).join("\n    ");
}

export const replacePublicHead = (html, meta) => html.replace(/<!-- public:seo:start -->[\s\S]*?<!-- public:seo:end -->/, renderPublicHead(meta));
