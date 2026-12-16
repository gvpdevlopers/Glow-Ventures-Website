import { homeCapabilities } from "./home/homeCapabilities";

// Unlaunched destinations use the requested # placeholders until their URLs are supplied.
export const footerSocialLinks = {
  LinkedIn: "https://www.linkedin.com/company/glow-ventures/posts/",
  Instagram: "https://www.instagram.com/glowventures/",
  YouTube: "#",
  X: "#",
};
export const footerNavigation = [
  { title: "Services", links: [...homeCapabilities.map(area => [area.name, area.to]), ["Explore all services", "/services"]] },
  { title: "Company", links: [
    ["About", "/about"], ["Work", "/work"], ["Our process", "/#how-it-works"], ["Contact", "/contact"],
  ] },
  { title: "Resources", links: [] },
];
