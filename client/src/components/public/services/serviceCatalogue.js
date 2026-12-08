import { homeCapabilities } from "../home/homeCapabilities.js";

// Public discovery groups are separate from dashboard ordering permissions.
export const catalogueGroups = homeCapabilities.map(area => ({
  key: area.filter || area.key, name: area.name,
}));

export const resolveCatalogueCategory = value => {
  const category = String(value || "").toLowerCase();
  if (category === "pr" || category === "advertising") return "marketing";
  return catalogueGroups.some(group => group.key === category) ? category : null;
};

export const getCatalogueGroup = service => {
  const category = String(service?.category || "").toLowerCase();
  const identity = `${service?.name || ""} ${service?.slug || ""}`.toLowerCase().replaceAll("-", " ");
  // Existing records can have the legacy "content" permission group even
  // when their public category is Advertising or SEO. Prefer their scope.
  if (/\bseo\b|search engine|search visibility/.test(category)) return "seo";
  if (/development|website|ecommerce|e-commerce|technology/.test(category)) return "development";
  if (/advertising|marketing|public relations|\bpr\b/.test(category)) return "marketing";
  if (/profile management|public relations|influencer|press release|\bads\b|advertising/.test(identity)) return "marketing";
  if (/\bseo\b|keyword research|google business profile/.test(identity)) return "seo";
  if (/website|wordpress|shopify|development/.test(identity)) return "development";
  if (/content|creative|social media|design|branding|production/.test(category)) return "content";
  if (["seo", "development"].includes(service?.serviceGroup)) return service.serviceGroup;
  // Keep unclassified entries in All services instead of silently labelling
  // them Content or losing them from discovery.
  return null;
};
