import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"Make your website easier to find",description:"Identify the technical and content gaps that may stop relevant pages from appearing for the searches that matter to your business."},
 {title:"Show up for local customers",description:"Keep your business information clear and consistent when people search for nearby services, directions or opening hours."},
 {title:"Answer the right questions",description:"Build useful pages around what customers need to know before they choose a product, service or business."},
];
const capabilities = [
 {title:"Technical & on-page SEO",subtitle:"Give useful pages a sound foundation.",description:"Review how your website is structured, accessed and understood by search engines. Prioritise practical improvements to the pages that matter most.",includes:["Crawl, indexing and site structure review","Page titles, headings and internal links","Prioritised recommendations and agreed implementation"]},
 {title:"Local search visibility",subtitle:"Help nearby customers find accurate information.",description:"Review your Google Business Profile and local website content so customers can understand what you offer, where you operate and how to reach you.",includes:["Business profile information and category review","Location and service-area content priorities","Guidance on genuine customer review collection"]},
 {title:"Keyword & content strategy",subtitle:"Match the page to the reason behind the search.",description:"Research relevant searches and map them to your offer. Plan useful new content or improve existing pages around customer intent.",includes:["Keyword and search-intent research","Page mapping and content gap review","Content briefs and on-page improvement priorities"]},
];
const steps = [
 {title:"Review the starting point",description:"Understand your services, audience and locations. Review the website and available search data to identify issues and opportunities.",output:"A prioritised audit"},
 {title:"Improve what matters",description:"Agree the technical fixes and content changes to tackle first. Clarify who implements each change and how it supports your priorities.",output:"An actionable work plan"},
 {title:"Monitor and build on it",description:"Review indexing, relevant search visibility and visitor behaviour where data is available. Use what we learn to guide the next improvements.",output:"Useful progress reviews"},
];
const questions = [
 {question:"Can you guarantee a number-one ranking?",answer:"No. Search engines control rankings, which vary by query, location, competition and time. We focus on a technically sound site, useful content and relevant visibility rather than a guaranteed position."},
 {question:"How long does SEO take?",answer:"There is no fixed timeline for every website. Progress depends on the starting point, competition and the changes implemented. We assess these factors before agreeing realistic priorities and review points."},
 {question:"Can you help with our Google Business Profile?",answer:"Yes. We can review your profile information, categories and relevant local content. Eligibility and verification are subject to Google’s requirements. Reviews should come from genuine customers; we do not create or purchase reviews."},
 {question:"Will you make changes to our website?",answer:"Implementation is defined in the scope. We may provide recommendations, work with your developer or carry out agreed updates where suitable access and technology allow. Responsibilities are confirmed before work starts."},
 {question:"Is new content included?",answer:"Content research, briefs, writing and publishing are separate deliverables that can be included where needed. The proposal makes clear whether the work covers planning, editing existing pages or creating new content."},
 {question:"How will we measure progress?",answer:"We agree relevant measures based on your goals and available tools. These may include indexing, impressions and clicks for relevant searches, organic visits and enquiries where tracking is configured. Access and reporting frequency are agreed in advance."},
];

const page = {
  "key": "seo",
  "name": "SEO & Search Visibility",
  "title": [
    "Be found for",
    "what you do best."
  ],
  "description": "Technical improvements, local search and useful content that help customers discover your business when they need what you offer.",
  "detail": "Technical SEO / Local search / Content strategy",
  "button": "Discuss your search goals",
  "needsTitle": [
    "The right searches.",
    "A useful answer."
  ],
  "needsDescription": "Search visibility starts with understanding what people need. We help connect those searches to clear, useful pages about your business.",
  "scopeTitle": [
    "Better foundations.",
    "Relevant visibility."
  ],
  "scopeDescription": "Start with an audit, local search support or a focused content plan. We agree the priorities and implementation scope around your website.",
  "processTitle": [
    "Review. Improve.",
    "Keep learning."
  ],
  "processDescription": "Start with the evidence, work through the priorities and review the changes. SEO is a continuing improvement process.",
  "faqTitle": [
    "Search questions.",
    "Clear answers."
  ],
  "faqDescription": "What to expect from the work, the timescale and how progress is reviewed.",
  "ctaTitle": [
    "Ready to be found?",
    "Start with your website."
  ],
  "ctaDescription": "Share your website, the services you want to prioritise and the locations you serve. We can discuss where to start."
};

export default function SeoService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
