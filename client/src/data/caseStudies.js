// Draft case studies.
// TODO(business): replace every entry with an approved project before launch:
// real client name (if permitted), real imagery and only verified outcomes.
// Images are free-licence Pexels placeholders (see public/work/cases/CREDITS.md).
// Never add a metric to `outcomes` unless it has been verified.

const image = (name, alt, width = 1600, height = 1066) => ({
  src: `/work/cases/${name}.webp`,
  srcSet: `/work/cases/${name}-800.webp 800w, /work/cases/${name}.webp 1600w`,
  alt, width, height,
});

export const caseStudies = [
  {
    slug: "residential-tower-launch",
    client: "Residential developer",
    sector: "Real estate",
    location: "Gujarat",
    services: ["Digital Marketing & PR", "Content & Creative", "Web Development & Technology"],
    title: "Launching a residential tower to the right buyers.",
    summary: "A launch campaign, a project website and a single enquiry journey, planned from one brief.",
    cover: image("residential-launch", "A residential tower at night with its windows lit."),
    challenge: "A new residential project needed qualified enquiries from buyers who were actively comparing homes, not just more clicks. Advertising, brochures and the website had been planned by different suppliers, so the project was described differently in each place.",
    approach: [
      "One positioning line and visual system used across ads, brochure, site and walk-in material.",
      "Meta and Google campaigns targeted by location, budget band and life stage.",
      "A fast project website with floor plans, location benefits and a short enquiry form.",
      "Weekly reviews of enquiry quality with the sales team to refine audiences and creative.",
    ],
    deliverables: ["Launch campaign creative", "Project website", "Meta & Google Ads", "Sales enquiry reporting"],
    outcomes: [],
    gallery: [image("residential-launch", "The residential tower at night, used as the campaign key visual.")],
  },
  {
    slug: "lifestyle-brand-film",
    client: "Lifestyle label",
    sector: "Fashion & lifestyle",
    location: "India",
    services: ["Content & Creative", "Digital Marketing & PR"],
    title: "A brand film and a month of reels from one shoot day.",
    summary: "Script, production and edit planned so one shoot could feed the website, ads and social for a season.",
    cover: image("brand-film", "A cinematographer operating a cinema camera on set.", 1600, 899),
    challenge: "The brand needed a hero film for its new collection, plus a steady stream of short-form content, on a single production budget.",
    approach: [
      "A script built around one idea, with reel-length moments planned in the storyboard.",
      "A single shoot day covering the brand film, product details and vertical cut-downs.",
      "Edits sized for website, YouTube, Instagram Reels and paid placements.",
      "A posting calendar so the content rolled out across the season, not in one week.",
    ],
    deliverables: ["Brand film", "Short-form reels", "Product cut-downs", "Content calendar"],
    outcomes: [],
    gallery: [image("brand-film", "On set during the brand film shoot.", 1600, 899)],
  },
  {
    slug: "d2c-skincare-store",
    client: "D2C skincare brand",
    sector: "E-commerce",
    location: "India",
    services: ["Web Development & Technology", "Digital Marketing & PR", "SEO & Search Visibility"],
    title: "An online store built around how customers actually buy.",
    summary: "A faster storefront, clearer product pages and campaigns that send people to the right product.",
    cover: image("d2c-store", "A customer browsing an online store on a smartphone."),
    challenge: "Most visitors arrived on mobile from social ads, but product pages were slow and didn’t answer the questions customers asked over chat. Ads sent everyone to the home page.",
    approach: [
      "Mobile-first product pages with ingredients, routine guidance and reviews above the fold.",
      "Collection pages structured for search, with useful copy instead of keyword lists.",
      "Ads mapped to specific products and landing pages, not the home page.",
      "A simple dashboard of sessions, add-to-cart and orders reviewed every month.",
    ],
    deliverables: ["Store redesign", "Product page templates", "Performance ads", "Search content"],
    outcomes: [],
    gallery: [
      image("d2c-store", "Browsing the store on mobile."),
      image("d2c-product", "A skincare product photographed for the store.", 1600, 2400),
    ],
  },
  {
    slug: "founder-pr-outreach",
    client: "Growing services business",
    sector: "Professional services",
    location: "India",
    services: ["Digital Marketing & PR", "Content & Creative"],
    title: "Turning a founder’s expertise into stories the media wanted.",
    summary: "Story angles, media research and thought-leadership content that gave the business a recognisable voice.",
    cover: image("press-outreach", "A stack of printed newspapers in black and white."),
    challenge: "The business had real expertise but no public profile. Prospects searched for the founder and found almost nothing.",
    approach: [
      "Interviews with the founder to find three story angles worth telling.",
      "Research into publications and podcasts whose audiences matched the client’s buyers.",
      "Bylined articles and LinkedIn content written in the founder’s voice.",
      "Outreach planned around industry moments rather than a one-off press release.",
    ],
    deliverables: ["Story angles", "Media list & outreach", "Bylined articles", "LinkedIn content"],
    outcomes: [],
    gallery: [image("press-outreach", "Printed press coverage.")],
  },
  {
    slug: "multi-location-local-search",
    client: "Multi-location business",
    sector: "Local services",
    location: "Western India",
    services: ["SEO & Search Visibility", "Web Development & Technology"],
    title: "Being the answer when people search nearby.",
    summary: "Location pages, Google Business Profiles and technical fixes so each branch could be found in its own city.",
    cover: image("local-search", "A city skyline of residential towers."),
    challenge: "Each branch competed for the same generic search terms, and several Google Business Profiles had inconsistent names, hours and categories.",
    approach: [
      "A technical audit covering speed, indexing and duplicate pages.",
      "One location page per branch, with real local details, directions and FAQs.",
      "Cleaned-up, consistent Google Business Profiles with a review-request routine.",
      "Monthly reporting on calls, direction requests and enquiries by branch.",
    ],
    deliverables: ["Technical SEO audit", "Location pages", "Google Business Profiles", "Monthly reporting"],
    outcomes: [],
    gallery: [image("local-search", "The city where the branches operate.")],
  },
];

export const getCaseStudy = slug => caseStudies.find(item => item.slug === slug);
export const featuredCaseStudies = caseStudies.slice(0, 3);
