// Client projects shown on the work pages, home page and service pages.
// Website images are screenshots of the live client sites, framed in device mockups
// (see public/work/cases/CREDITS.md). The PR case cover shows client logos; the content case cover is a stock
// photo until the owner supplies stills from the shoots. Galleries show real work; where there is none yet,
// `stockImage` adds a stock photo that the case study page labels "Stock photo", so it is never taken for client work.
// `facts` are public facts about the client's project, not results of our work. They join Client, Sector and
// Location at the top of the case study, so they must not repeat those.
// `tags` are the short labels on project cards, in the same words as the client list (PR, Shoots, Web, SEO, Ads).
// `seoTitle` is the search result title (the page heading stays `title`): client and work first, near 45 characters.
//
// RESULTS AND QUOTES: fill these in with figures and words the client has approved.
// Both stay hidden on the site until they have content, so nothing unconfirmed is shown.
//
//   outcomes: up to 3 results. Shown on the case study page, and the first one on the project card.
//     outcomes: [
//       { value: "3.2x", label: "Organic traffic", note: "in 6 months" },
//       { value: "1,200+", label: "Site-visit enquiries" },
//     ],
//
//   quote: one short client quote (1–3 sentences). Shown on the case study page and on the home page.
//     quote: { text: "…", name: "Full name", role: "Role, Company" },

const image = (name, alt, width = 1600, height = 1066) => ({
  src: `/work/cases/${name}.webp`,
  srcSet: `/work/cases/${name}-800.webp 800w, /work/cases/${name}.webp 1600w`,
  alt, width, height,
});
const stockImage = (name, alt) => ({ ...image(name, alt), stock: true });

export const caseStudies = [
  {
    slug: "8mm-premium-audio-store",
    seoTitle: "8mm Case Study: Audio Store Website, SEO & Ads",
    client: "8mm",
    sector: "Premium audio retail",
    location: "Raipur, India",
    services: ["Web Development & Technology", "SEO & Search Visibility", "Digital Marketing & PR"],
    tags: ["Web", "SEO", "Ads"],
    title: "A premium audio store built to sell, and to be found.",
    summary: "A Shopify store, search visibility and Meta and Google campaigns for an authorised dealer of Bose, Bowers & Wilkins, Bang & Olufsen and Sonos.",
    cover: image("8mm-cover", "The 8mm online store on a desktop browser and a phone."),
    challenge: "8mm has sold premium audio for three decades, but most buyers start on Amazon or Flipkart. The store had to show why it’s worth buying from an authorised dealer, and make sure people searching for a specific speaker or headphone could find it.",
    approach: [
      "A Shopify store organised by category and brand, so buyers can compare speakers, headphones and home theatre quickly.",
      "Product and collection pages written for real searches, with brand, model and use-case detail instead of copied manufacturer text.",
      "Technical SEO for a large catalogue: clean structure, fast pages and product data search engines can read.",
      "Meta and Google campaigns that send each audience to the product or collection it searched for, not the home page.",
    ],
    deliverables: ["Shopify store", "Collection & product pages", "Technical & on-page SEO", "Meta & Google Ads"],
    facts: [["Platform", "Shopify"], ["Brands", "Bose, B&W, B&O, Sonos, Marshall"], ["Delivery", "Pan-India"]],
    links: [{ label: "8mm.in", href: "https://8mm.in/" }],
    outcomes: [],
    quote: null,
    gallery: [
      image("8mm-desktop", "8mm category and offer pages on desktop."),
      image("8mm-mobile", "Three screens from the 8mm store on mobile."),
    ],
  },
  {
    slug: "entertainment-and-brand-pr",
    seoTitle: "Film & Music PR with T-Series & Prime Video",
    client: "T-Series, Prime Video, MX Player & more",
    sector: "Entertainment, tourism & finance",
    location: "India",
    services: ["Digital Marketing & PR"],
    tags: ["PR"],
    title: "Getting songs, films and brands talked about.",
    summary: "PR and promotion for music and film releases with T-Series, MX Player and Prime Video, and campaigns for Gujarat Tourism, Kotak Mahindra Bank and Shubh Hyundai.",
    cover: image("pr-logos", "Logos of T-Series, Prime Video, MX Player and Gujarat Tourism."),
    challenge: "A release or a launch has a short window. Songs, films and campaigns need to reach the right audiences and media at the right moment, with a story that’s easy to share.",
    approach: [
      "Story angles and talking points planned around each release or launch date.",
      "Media, influencer and page outreach timed to the release window.",
      "Social promotion and content adapted for each platform.",
      "Local PR for brands such as Shubh Hyundai in Palanpur, alongside national campaigns.",
    ],
    deliverables: ["Release PR", "Media & influencer outreach", "Social promotion", "Brand PR"],
    facts: [["Music & film", "T-Series, MX Player, Prime Video"], ["Brands", "Gujarat Tourism, Kotak Mahindra Bank"], ["Local", "Shubh Hyundai, Palanpur"]],
    links: [{ label: "Shubh Hyundai on Instagram", href: "https://www.instagram.com/shubhhyundai/" }],
    outcomes: [],
    quote: null,
    gallery: [
      stockImage("pr-release-crowd", "A concert crowd filming the stage on their phones."),
      stockImage("pr-creator", "A creator recording a video on a phone with a ring light."),
    ],
  },
  {
    slug: "swagat-anmol-residences",
    seoTitle: "Swagat Anmol: Real Estate Website, Reels & Ads",
    client: "Swagat Anmol",
    sector: "Residential real estate",
    location: "Palanpur, Gujarat",
    services: ["Web Development & Technology", "Content & Creative", "Digital Marketing & PR"],
    tags: ["Web", "Shoots", "Ads"],
    title: "Five towers, one story: launching Swagat Anmol.",
    summary: "A project website, reels and Meta and Google ads for 2 & 3 BHK residences in Palanpur, all built around the same positioning.",
    cover: image("swagat-towers", "The Swagat Anmol towers at dusk, from the project’s launch visuals."),
    challenge: "A large residential project needed to feel premium and trustworthy before buyers ever visited the site. Families comparing homes in Palanpur wanted to see the towers, the layouts and the amenities, and book a visit without friction.",
    approach: [
      "One positioning line, “Where elegance meets expansive spaces”, used across the website, reels and ads.",
      "A project website with residences, amenities, gallery and FAQs, and a site-visit call to action on every screen.",
      "Reels shot and edited to show the scale of the project and the lifestyle around it.",
      "Meta and Google campaigns aimed at home buyers in and around Palanpur, sending them to a site-visit request.",
    ],
    deliverables: ["Project website", "Reels shoot & edit", "Meta & Google Ads", "Launch creative"],
    facts: [["Homes", "2 & 3 BHK residences"], ["Scale", "5 towers, 14 storeys"]],
    links: [{ label: "swagatanmol.com", href: "https://swagatanmol.com/" }, { label: "Instagram", href: "https://www.instagram.com/swagatanmol/" }],
    outcomes: [],
    quote: null,
    gallery: [
      image("swagat-cover", "The Swagat Anmol website on desktop and mobile."),
      image("swagat-mobile", "The Swagat Anmol website on two phones."),
      image("swagat-amenities", "The landscaped podium garden and clubhouse at Swagat Anmol."),
    ],
  },
  {
    slug: "the-cove-pelican-waters-seo",
    seoTitle: "The Cove Pelican Waters: Luxury Apartment SEO",
    client: "The Cove, Pelican Waters",
    sector: "Luxury waterfront apartments",
    location: "Sunshine Coast, Australia",
    services: ["SEO & Search Visibility"],
    tags: ["SEO"],
    title: "Helping a waterfront address in Australia get found.",
    summary: "Search visibility for The Cove, a luxury apartment community at Pelican Waters on the Sunshine Coast, from across the world.",
    cover: image("cove-search", "An illustration of a search for luxury apartments at Pelican Waters, with The Cove as the result."),
    challenge: "Buyers looking for luxury apartments on the Sunshine Coast compare many developments online. The Cove needed to appear for the searches serious buyers make, and answer their questions once they arrived.",
    approach: [
      "Keyword research around how buyers search: location, apartment type, waterfront living and price.",
      "Page titles, headings and copy improved so each page clearly answers one kind of search.",
      "An FAQ section covering the questions buyers ask, from pet policies to overseas purchases.",
      "Technical checks for speed, indexing and structure, with regular reporting on search visibility.",
    ],
    deliverables: ["Keyword research", "On-page SEO", "FAQ content", "Technical SEO & reporting"],
    facts: [["Worked", "Remotely, from Gujarat"]],
    links: [{ label: "thecove.com.au", href: "https://thecove.com.au/" }],
    outcomes: [],
    quote: null,
    gallery: [
      image("cove-cover", "The Cove, Pelican Waters website on desktop and mobile."),
      image("cove-mobile", "The Cove website on three phones."),
    ],
  },
  {
    slug: "s9-sarvoday-doctor-park",
    seoTitle: "S9 Sarvoday Doctor Park: Website, Shoots & Ads",
    client: "S9 Sarvoday Doctor Park",
    sector: "Medical & commercial real estate",
    location: "Palanpur, Gujarat",
    services: ["Web Development & Technology", "Content & Creative", "Digital Marketing & PR"],
    tags: ["Web", "Shoots", "Ads"],
    title: "A medical destination, explained to the doctors it’s built for.",
    summary: "A website, social posts, shoots and ads for North Gujarat’s healthcare-focused commercial project.",
    cover: image("s9-cover", "The S9 Sarvoday Doctor Park website on desktop and mobile."),
    challenge: "S9 Sarvoday sells premium doctor units and medical showrooms, a very specific product for a very specific audience. Doctors and investors needed to understand the project, the location and the amenities quickly, and trust the developer behind it.",
    approach: [
      "A website that leads with the medical ecosystem, then the location, amenities and developer track record.",
      "Social posts and shoots that show the project’s progress and the professionals it’s designed for.",
      "Meta and Google campaigns aimed at doctors, clinics and investors across North Gujarat.",
      "A clear site-visit enquiry path from every ad, post and page.",
    ],
    deliverables: ["Project website", "Social posts", "Photo & video shoots", "Meta & Google Ads"],
    facts: [["Units", "27 premium doctor units"], ["Developer", "S9 Group, 12+ years"], ["Region", "North Gujarat"]],
    links: [{ label: "s9sarvoday.com", href: "https://s9sarvoday.com/" }, { label: "Instagram", href: "https://www.instagram.com/s9_sarvoday/" }],
    outcomes: [],
    quote: null,
    gallery: [
      image("s9-desktop", "The About the project section of the S9 Sarvoday website."),
      image("s9-mobile", "The S9 Sarvoday website on three phones."),
    ],
  },
  {
    slug: "sr-properties-palanpur",
    seoTitle: "S R Properties: Real Estate Website & Shoots",
    client: "S R Properties",
    sector: "Real estate & construction",
    location: "Palanpur, Gujarat",
    services: ["Web Development & Technology", "Content & Creative"],
    tags: ["Web", "Shoots"],
    title: "Building a legacy brand for a Palanpur developer.",
    summary: "A website, shoots and graphic design that present S R Properties as one trusted name across all its projects.",
    cover: image("sr-cover", "The S R Properties website on desktop and mobile."),
    challenge: "S R Properties had built a strong local reputation, project by project. It needed a brand presence that brought those projects together and told buyers why the name behind them matters.",
    approach: [
      "A website built around the brand promise, “Luxury meets peace in Palanpur”, with projects, amenities and values.",
      "Photo and video shoots of projects and the team, used across the website and social media.",
      "Graphic design for posts, announcements and festivals in one consistent visual style.",
      "An Instagram presence that keeps the legacy story going between launches.",
    ],
    deliverables: ["Brand website", "Photo & video shoots", "Social graphic design", "Instagram content"],
    facts: [["Brand", "S R Properties Legacy"], ["Focus", "Homes & bungalows"]],
    links: [{ label: "srpalanpur.com", href: "https://srpalanpur.com/" }, { label: "Instagram", href: "https://www.instagram.com/srpropertieslegacy/" }],
    outcomes: [],
    quote: null,
    gallery: [
      image("sr-desktop", "Projects and team section of the S R Properties website."),
      image("sr-mobile", "The S R Properties website on three phones."),
    ],
  },
  {
    slug: "shoots-reels-and-ads-palanpur",
    seoTitle: "Shoots, Reels & Ads for Palanpur Brands",
    client: "Poshville, Soham & more",
    sector: "Local brands & real estate",
    location: "Palanpur, Gujarat",
    services: ["Content & Creative", "Digital Marketing & PR"],
    tags: ["Shoots", "Ads"],
    title: "Shoots, reels and ads that keep local brands visible.",
    summary: "Planned shoots, reels and posts, plus Meta and Google ads, for Poshville, Soham and other brands in and around Palanpur.",
    cover: image("brand-film", "A cinematographer operating a cinema camera on set.", 1600, 899),
    challenge: "Local businesses compete for attention on the same feeds as national brands. They need a steady flow of good content, and ads that turn that attention into enquiries and visits.",
    approach: [
      "Monthly shoot plans, so one shoot day produces reels, posts and stories for weeks.",
      "Reels shot and edited for Poshville and Swagat Anmol, and post and video shoots for Soham and S9 Sarvoday.",
      "Graphic design for offers, festivals and announcements in each brand’s style.",
      "Meta and Google ads for Soham, Poshville and others, built from the same content.",
    ],
    deliverables: ["Shoot planning", "Reels & video", "Post design", "Meta & Google Ads"],
    facts: [["Formats", "Reels, posts, stories"], ["Ads", "Meta & Google"]],
    links: [{ label: "Poshville", href: "https://www.instagram.com/poshvillepalanpur/" }, { label: "Soham", href: "https://www.instagram.com/sohampalanpur/" }],
    outcomes: [],
    quote: null,
    gallery: [
      stockImage("shoots-music-video", "A camera operator filming a performer in a beam of light."),
      stockImage("shoots-studio", "A videographer filming an artist in a blue-lit studio."),
    ],
  },
];

export const getCaseStudy = slug => caseStudies.find(item => item.slug === slug);
export const featuredCaseStudies = caseStudies.slice(0, 3);
export const caseStudiesForService = service => caseStudies.filter(study => study.services.includes(service));
