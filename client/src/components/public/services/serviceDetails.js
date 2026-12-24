// Each area's `scope` titles appear on the Services page and must match the capability titles on its service page.
export const serviceDetails = [
 {
  key:"marketing", slug:"digital-marketing-pr", name:"Digital Marketing & PR", title:"Reach the right people.", highlight:"Give them a reason to care.",
  description:"Advertising, social media and outreach shaped around your audience, your offer and the response you want to earn.",
  fit:"For businesses launching an offer, building awareness or looking for a more focused way to attract enquiries.",
  scope:[
   { title:"Meta & Google Ads", description:"Campaign planning, audience selection and creative direction across relevant advertising channels. Media budgets and campaign scope are agreed separately." },
   { title:"Social media management", description:"Content planning and publishing support that gives your business a consistent presence and a clearer message." },
   { title:"PR & influencer outreach", description:"Story angles, outreach planning and relevant partnerships. Coverage and creator participation depend on third parties and are not guaranteed." },
  ],
  prepare:["Your offer and the people you want to reach", "Previous campaign activity, if available", "Your priorities, timing and indicative budget"],
  boundary:"The proposal defines channels, campaign assets, reporting and responsibilities. Advertising spend, production and third-party fees are clarified before the work begins.",
  questions:[{question:"Does a campaign guarantee leads or sales?",answer:"No. Results depend on the offer, audience, budget, competition and the customer experience after the click. We agree on relevant objectives and review performance against them."},{question:"Can you work with our existing creative?",answer:"Share what you already have. We can discuss which assets are suitable and whether adaptations or additional creative are needed."}],
 },
 {
  key:"seo", slug:"seo-search-visibility", name:"SEO & Search Visibility", title:"Be found for", highlight:"what you do best.",
  description:"Search work that helps customers discover your business, understand your offer and find useful answers.",
  fit:"For businesses that want to improve how their website or local presence appears when relevant customers search.",
  scope:[
   { title:"Technical SEO", description:"Review the website’s structure, content and technical foundations to identify issues and prioritise useful improvements." },
   { title:"On-page & content SEO", description:"Understand search intent and plan content around the questions, products and services that matter to your audience." },
   { title:"Local search", description:"Support for location-based discovery, including business profile information and relevant local content, where appropriate." },
  ],
  prepare:["Your website and locations you serve", "The products or services you want to prioritise", "Search Console or analytics access, if available"],
  boundary:"SEO is an ongoing improvement effort. Scope may include an audit, recommendations, implementation or content support; the proposal makes those responsibilities clear.",
  questions:[{question:"Can you guarantee a number-one ranking?",answer:"No. Search positions are controlled by search engines and change over time. The focus is on relevant visibility, a sound website and useful content, rather than a guaranteed position."},{question:"How soon will I see a change?",answer:"Timing depends on the website, competition and the changes being made. We assess the starting point before discussing realistic expectations and review points."}],
 },
 {
  key:"content", slug:"content-creative", name:"Content & Creative", title:"Your story.", highlight:"Worth stopping for.",
  description:"Social posts, animated graphics and reels that bring your message to life, shaped around your audience and the places they find you.",
  fit:"For businesses that need a campaign idea, stronger social content or a more recognisable way to express their offer.",
  scope:[
   { title:"Shoots & reels", description:"A consistent presence, post by post." },
   { title:"Social posts & festival creatives", description:"Give your announcements some movement." },
   { title:"Brand & campaign design", description:"A focused story, made for the screen." },
  ],
  prepare:["The message and audience for the content", "Brand guidelines and existing assets, if available", "Required formats, channels and launch dates"],
  boundary:"Deliverables, formats, production requirements and revision rounds are defined in the agreed scope. Usage rights and any licensed assets are clarified before delivery.",
  questions:[{question:"Do I need a complete brief first?",answer:"No. Start with the audience, the purpose and what you want the content to communicate. We can help shape the creative direction from there."},{question:"Can you follow our existing brand style?",answer:"Yes. Share your guidelines and examples of current work so we can discuss the right approach and maintain consistency."}],
 },
 {
  key:"development", slug:"web-development-technology", name:"Web Development & Technology", title:"A website with", highlight:"a clear purpose.",
  description:"Considered design and development that make your offer easier to understand and the next step easier to take.",
  fit:"For businesses launching a website, improving an existing experience or planning an online store with a defined scope.",
  scope:[
   { title:"Business & project websites", description:"Organise your offer, content and enquiry journey into a usable website that represents your business clearly." },
   { title:"Shopify stores", description:"Plan the product browsing and purchase experience around your catalogue, content and operational requirements." },
   { title:"Website improvements & integrations", description:"Make your existing tools work together." },
  ],
  prepare:["The website’s purpose and required functionality", "Existing content, brand assets and website access", "Any integrations, operational constraints and timing"],
  boundary:"The proposal defines pages, functionality, content responsibilities and launch support. Hosting, maintenance, paid tools and integrations are discussed separately where relevant.",
  questions:[{question:"Can you improve an existing website?",answer:"Share the site and what is not working for your visitors or team. We can assess whether targeted improvements or a rebuild is the more suitable option."},{question:"Is ongoing maintenance included?",answer:"Maintenance and post-launch support depend on the agreed scope. We clarify responsibilities, access and any continuing support before the project begins."}],
 },
];
export const getServiceDetail = slug => serviceDetails.find(service=>service.slug===slug);
