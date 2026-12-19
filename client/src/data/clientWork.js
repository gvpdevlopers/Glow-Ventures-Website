// Clients by discipline, as supplied by the owner (Dec 2026). `case` links to a case study slug.
export const clientWork = [
  {
    key: "pr",
    service: "Digital Marketing & PR",
    title: "PR & promotion",
    intro: "Music and film releases, national campaigns and local launches.",
    clients: [
      { name: "T-Series", work: "Song & film promotion", case: "entertainment-and-brand-pr" },
      { name: "Amazon Prime Video", work: "Film & series promotion", case: "entertainment-and-brand-pr" },
      { name: "MX Player", work: "Film & series promotion", case: "entertainment-and-brand-pr" },
      { name: "Gujarat Tourism", work: "Campaign promotion", case: "entertainment-and-brand-pr" },
      { name: "Kotak Mahindra Bank", work: "Brand PR", case: "entertainment-and-brand-pr" },
      { name: "Shubh Hyundai", place: "Palanpur", work: "Local PR", href: "https://www.instagram.com/shubhhyundai/" },
    ],
  },
  {
    key: "content",
    service: "Content & Creative",
    title: "Shoots & creative",
    intro: "Planned shoots, reels and graphic design for real estate and local brands.",
    clients: [
      { name: "S R Properties", place: "Palanpur", work: "Shoots & graphic design", case: "sr-properties-palanpur" },
      { name: "S9 Sarvoday", place: "Palanpur", work: "Posts & shoots", case: "s9-sarvoday-doctor-park" },
      { name: "Swagat Anmol", place: "Palanpur", work: "Reels shoot", case: "swagat-anmol-residences" },
      { name: "Poshville", place: "Palanpur", work: "Reels shoot", href: "https://www.instagram.com/poshvillepalanpur/" },
      { name: "Soham", place: "Palanpur", work: "Posts & video shoot", href: "https://www.instagram.com/sohampalanpur/" },
    ],
  },
  {
    key: "web",
    service: "Web Development & Technology",
    title: "Websites",
    intro: "Shopify stores and project websites, for clients in India and abroad.",
    clients: [
      { name: "8mm", place: "Raipur", work: "Shopify store", case: "8mm-premium-audio-store" },
      { name: "S9 Sarvoday", place: "Palanpur", work: "Project website", case: "s9-sarvoday-doctor-park" },
      { name: "Swagat Anmol", place: "Palanpur", work: "Project website", case: "swagat-anmol-residences" },
      { name: "S R Properties", place: "Palanpur", work: "Brand website", case: "sr-properties-palanpur" },
    ],
  },
  {
    key: "seo",
    service: "SEO & Search Visibility",
    title: "SEO",
    intro: "Search visibility for an online store in India and a development in Australia.",
    clients: [
      { name: "8mm", place: "India", work: "E-commerce SEO", case: "8mm-premium-audio-store" },
      { name: "The Cove, Pelican Waters", place: "Australia", work: "Real estate SEO", case: "the-cove-pelican-waters-seo" },
    ],
  },
  {
    key: "ads",
    service: "Digital Marketing & PR",
    title: "Meta & Google Ads",
    intro: "Always-on campaigns for retail, real estate and local brands.",
    clients: [
      { name: "8mm", place: "India", work: "Meta & Google Ads", case: "8mm-premium-audio-store" },
      { name: "S9 Sarvoday", place: "Palanpur", work: "Meta & Google Ads", case: "s9-sarvoday-doctor-park" },
      { name: "Soham Marketing", place: "Palanpur", work: "Meta & Google Ads", href: "https://www.instagram.com/sohampalanpur/" },
      { name: "Poshville", place: "Palanpur", work: "Meta & Google Ads", href: "https://www.instagram.com/poshvillepalanpur/" },
    ],
  },
];

export const clientGroupsForService = service => clientWork.filter(group => group.service === service);
