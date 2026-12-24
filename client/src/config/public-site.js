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
import { serviceDetails } from "../components/public/services/serviceDetails.js";

// Business facts for search engines. Each one is shown on the site too (footer, Contact, About),
// so keep them in step: structured data must match what visitors can see.
const BRAND = "Glow Ventures";
const EMAIL = "team@glowventures.org";
const TELEPHONE = "+919499555444";
const OFFICE_HOURS = { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "10:30", closes: "19:30" };
const SOCIAL_PROFILES = ["https://www.linkedin.com/company/glow-ventures/", "https://www.instagram.com/glowventures/"];
const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/karanchelani/";
// Street addresses are not published yet, so offices are listed by city. Add streetAddress and
// postalCode here once the owner confirms them (they also help Google Business Profile matching).
const OFFICES = ["Ahmedabad", "Palanpur"].map(city => ({ "@type": "PostalAddress", addressLocality: city, addressRegion: "Gujarat", addressCountry: "IN" }));
const AREA_SERVED = [
  { "@type": "City", name: "Ahmedabad" },
  { "@type": "City", name: "Palanpur" },
  { "@type": "State", name: "Gujarat" },
  { "@type": "Country", name: "India" },
];
const KNOWS_ABOUT = ["Digital marketing", "Meta Ads", "Google Ads", "Social media marketing", "Public relations", "Influencer marketing", "Search engine optimisation", "Local SEO", "Content marketing", "Photo and video shoots", "Reels", "Graphic design", "Website development", "Shopify development"];
const DEFAULT_IMAGE = { path: "/social-preview.png", width: 1200, height: 630, type: "image/png", alt: "Glow Ventures - Good ideas. Made to move." };
const ROBOTS_INDEX = "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";

// Titles lead with what people search for and end with the brand; Google shows the site name
// separately, so a cut-off brand costs nothing. Keep titles near 60 characters and descriptions
// near 155, and only say what the pages themselves say.
// `name` is the short label used in breadcrumbs; `type` is the schema.org page type; `robots`
// overrides the default for pages that are shared by link but kept out of search and the sitemap.
export const publicPages = {
  "/": {
    name: "Home",
    title: "Digital Marketing Agency in Ahmedabad & Palanpur | Glow Ventures",
    description: "Digital marketing agency in Ahmedabad and Palanpur, Gujarat. Ads, PR, SEO, content, shoots and websites from one team since 2017. Book a free consultation.",
  },
  "/about": {
    name: "About", type: "AboutPage",
    title: "About Glow Ventures | Digital Marketing Agency Since 2017",
    description: "Founded in Palanpur in 2017 by Karan Chelani, Glow Ventures is one team for ads, PR, SEO, content and websites, now working from Ahmedabad and Palanpur.",
  },
  "/services": {
    name: "Services", type: "CollectionPage",
    title: "Digital Marketing Services & Prices | Glow Ventures",
    description: "Meta and Google ads, social media, PR, SEO, shoots, reels and websites for businesses in Ahmedabad and Palanpur. See our services and starting prices.",
  },
  "/services/digital-marketing-pr": {
    name: "Digital Marketing & PR",
    title: "Meta & Google Ads, Social Media & PR Agency | Glow Ventures",
    description: "Meta and Google ads, social media management, PR and influencer outreach from Glow Ventures in Ahmedabad and Palanpur, planned around the enquiries you want.",
  },
  "/services/seo-search-visibility": {
    name: "SEO & Search Visibility",
    title: "SEO Services in Ahmedabad & Palanpur | Glow Ventures",
    description: "Technical SEO, on-page and content SEO and local search for businesses in Ahmedabad, Palanpur and beyond, so the people searching for what you offer find you.",
  },
  "/services/content-creative": {
    name: "Content & Creative",
    title: "Photo & Video Shoots, Reels & Social Content | Glow Ventures",
    description: "Shoots, reels, social posts, festival creatives and campaign design from Glow Ventures, planned so one shoot day gives you weeks of content.",
  },
  "/services/web-development-technology": {
    name: "Web Development & Technology",
    title: "Website Development & Shopify Stores in Gujarat | Glow Ventures",
    description: "Business and project websites, Shopify stores and website improvements, built by Glow Ventures in Ahmedabad and Palanpur around enquiries and sales.",
  },
  "/work": {
    name: "Work", type: "CollectionPage",
    title: "Case Studies: Websites, SEO, Ads & PR | Glow Ventures",
    description: "Websites, shoots, ads, SEO and PR for brands like 8mm, Swagat Anmol, The Cove, T-Series and Prime Video. See the work of Glow Ventures.",
  },
  ...Object.fromEntries(caseStudies.map(study => [`/work/${study.slug}`, {
    name: study.client,
    title: `${study.seoTitle || study.title.replace(/\.$/, "")} | ${BRAND}`,
    description: study.summary,
    // 1200 x 630 crops of the case cover, made for link previews (public/work/og/).
    image: { path: `/work/og/${study.slug}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt: study.cover.alt },
  }])),
  "/contact": {
    name: "Contact", type: "ContactPage",
    title: "Contact Glow Ventures | Free Marketing Consultation",
    description: "Call, WhatsApp or email Glow Ventures in Ahmedabad and Palanpur, or send an enquiry. We reply within one working day. Mon–Sat, 10:30 am – 7:30 pm IST.",
  },
  "/cookie-policy": { name: "Cookie Policy", title: "Cookie Policy | Glow Ventures", description: "How the Glow Ventures website and client platform use cookies and similar technologies, and who to contact with questions." },
  "/privacy-policy": { name: "Privacy Policy", title: "Privacy Policy | Glow Ventures", description: "How Glow Ventures collects, uses, stores and protects information from website visitors, enquiries and client platform users." },
  "/terms-conditions": { name: "Terms & Conditions", title: "Terms & Conditions | Glow Ventures", description: "The terms for using the Glow Ventures website and client platform, including accounts, orders, payments and acceptable use." },
  "/refund-cancellation": { name: "Refund & Cancellation", title: "Refund & Cancellation | Glow Ventures", description: "How cancellations and refunds work for services ordered through the Glow Ventures client platform, including online and COD payments." },
  // HR shares this link with candidates and edits the page in Glow Hub. It is not in the menus.
  "/hiring-process": {
    name: "Hiring process",
    title: "Hiring & Interview Process | Glow Ventures",
    description: "How hiring works at Glow Ventures, step by step: from resume screening and interviews to background verification, the offer letter and onboarding.",
    robots: "noindex, follow",
  },
  // HR sends this link to clients and edits the form in Glow Hub. It is not in the menus.
  "/billing-agreement": {
    name: "Billing & service agreement",
    title: "Billing & Service Agreement | Glow Ventures",
    description: "Share your billing and project details with Glow Ventures, then read and accept our terms of service.",
    robots: "noindex, follow",
  },
};
// Short or retired paths. The public build writes a redirect page for each (see vite.config.js).
export const publicAliases = { "/privacy": "/privacy-policy", "/terms": "/terms-conditions", "/home-2": "/", "/home-3": "/", "/home-4": "/" };

const pageUrl = (origin, path) => `${origin}${path === "/" ? "/" : path}`;

// Home > Section > Page, built from the URL so every nested page gets the same trail.
function breadcrumbs(origin, path) {
  if (path === "/") return null;
  const trail = [["/", publicPages["/"].name]];
  let current = "";
  for (const part of path.split("/").filter(Boolean)) {
    current += `/${part}`;
    if (publicPages[current]) trail.push([current, publicPages[current].name]);
  }
  return {
    "@type": "BreadcrumbList", "@id": `${pageUrl(origin, path)}#breadcrumb`,
    itemListElement: trail.map(([crumbPath, name], index) => ({ "@type": "ListItem", position: index + 1, name, item: pageUrl(origin, crumbPath) })),
  };
}

function serviceSchema(origin, path, page, organizationId) {
  const detail = path.startsWith("/services/") && serviceDetails.find(service => `/services/${service.slug}` === path);
  if (!detail) return null;
  return {
    "@type": "Service", "@id": `${pageUrl(origin, path)}#service`,
    name: detail.name, serviceType: detail.name, description: page.description, url: pageUrl(origin, path),
    provider: { "@id": organizationId }, areaServed: AREA_SERVED,
    hasOfferCatalog: {
      "@type": "OfferCatalog", name: detail.name,
      itemListElement: detail.scope.map(item => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: item.title, description: item.description } })),
    },
  };
}

export function getPublicMetadata(pathname = "/", siteUrl = DEFAULT_SITE_URL) {
  const origin = resolveSiteUrl(siteUrl);
  const cleanPath = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const path = publicAliases[cleanPath] || cleanPath;
  const page = publicPages[path];
  const canonical = pageUrl(origin, path);
  const image = page?.image || DEFAULT_IMAGE;
  const imageUrl = `${origin}${image.path}`;
  const organizationId = `${origin}/#organization`;
  const websiteId = `${origin}/#website`;
  const breadcrumb = page ? breadcrumbs(origin, path) : null;
  const service = page ? serviceSchema(origin, path, page, organizationId) : null;
  return {
    title: page?.title || "Page not found | Glow Ventures",
    description: page?.description || "This page is not available. Explore Glow Ventures services or contact our team.",
    canonical: page ? canonical : null,
    image: imageUrl,
    imageType: image.type,
    imageWidth: image.width,
    imageHeight: image.height,
    imageAlt: image.alt,
    robots: page ? page.robots || ROBOTS_INDEX : "noindex, follow",
    schema: page ? {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization", "@id": organizationId, name: BRAND, url: `${origin}/`,
          logo: { "@type": "ImageObject", url: `${origin}/Logo.png`, width: 866, height: 288 },
          image: `${origin}${DEFAULT_IMAGE.path}`,
          description: "Full-service digital marketing agency in Ahmedabad and Palanpur, Gujarat, covering advertising, PR, SEO, content, creative and web development.",
          foundingDate: "2017",
          foundingLocation: { "@type": "Place", name: "Palanpur, Gujarat, India" },
          founder: { "@type": "Person", name: "Karan Chelani", jobTitle: "Founder", sameAs: [FOUNDER_LINKEDIN] },
          email: EMAIL, telephone: TELEPHONE, address: OFFICES, areaServed: AREA_SERVED, knowsAbout: KNOWS_ABOUT,
          contactPoint: [{ "@type": "ContactPoint", contactType: "sales", email: EMAIL, telephone: TELEPHONE, areaServed: "IN", hoursAvailable: OFFICE_HOURS }],
          sameAs: SOCIAL_PROFILES,
        },
        { "@type": "WebSite", "@id": websiteId, url: `${origin}/`, name: BRAND, publisher: { "@id": organizationId }, inLanguage: "en" },
        {
          "@type": page.type || "WebPage", "@id": `${canonical}#webpage`, url: canonical, name: page.title, description: page.description,
          isPartOf: { "@id": websiteId }, about: { "@id": organizationId }, inLanguage: "en",
          primaryImageOfPage: { "@type": "ImageObject", url: imageUrl, width: image.width, height: image.height },
          ...(breadcrumb ? { breadcrumb: { "@id": breadcrumb["@id"] } } : {}),
          ...(service ? { mainEntity: { "@id": service["@id"] } } : {}),
        },
        ...(breadcrumb ? [breadcrumb] : []),
        ...(service ? [service] : []),
      ],
    } : null,
  };
}

export function publicMetaTags(meta) {
  return [
    ["name", "description", meta.description],
    ["name", "robots", meta.robots],
    ["property", "og:type", "website"],
    ["property", "og:site_name", BRAND],
    ["property", "og:locale", "en_IN"],
    ["property", "og:title", meta.title],
    ["property", "og:description", meta.description],
    ["property", "og:url", meta.canonical],
    ["property", "og:image", meta.image],
    ["property", "og:image:type", meta.imageType],
    ["property", "og:image:width", String(meta.imageWidth)],
    ["property", "og:image:height", String(meta.imageHeight)],
    ["property", "og:image:alt", meta.imageAlt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", meta.title],
    ["name", "twitter:description", meta.description],
    ["name", "twitter:image", meta.image],
    ["name", "twitter:image:alt", meta.imageAlt],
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
