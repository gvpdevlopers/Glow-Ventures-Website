import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"To be found for what you sell"},
 {title:"To show up in local searches"},
 {title:"To turn search visits into enquiries"},
];
const capabilities = [
 {title:"Technical SEO",subtitle:"A site search engines can read.",description:"Clean structure, fast pages and product data search engines can read, even for a large catalogue.",includes:["Speed, indexing and structure fixes", "Clean product and page data", "Fixes for large catalogues"]},
 {title:"On-page & content SEO",subtitle:"Pages that answer real searches.",description:"Pages written for the way people search, with real detail instead of copied text.",includes:["Keyword research", "Page titles, headings and copy", "FAQ content buyers need"]},
 {title:"Local search",subtitle:"Show up for nearby customers.",description:"Help people nearby find accurate information about your business.",includes:["Location pages", "Consistent business details"]},
];
const steps = [
 {title:"Review the starting point",description:"Understand your services, audience and locations. Review the website and available search data to identify issues and opportunities.",output:"A prioritised audit"},
 {title:"Improve what matters",description:"Agree the technical fixes and content changes to tackle first. Clarify who implements each change and how it supports your priorities.",output:"An actionable work plan"},
 {title:"Monitor and build on it",description:"Review indexing, relevant search visibility and visitor behaviour where data is available. Use what we learn to guide the next improvements.",output:"Useful progress reviews"},
];
const questions = [
 {question:"Can you guarantee a number-one ranking?",answer:"No. Search engines decide rankings, and they change with the search, the location and the competition. We focus on a sound site and useful content that earn visibility over time."},
 {question:"How long does SEO take?",answer:"It depends on your starting point, your competition and how quickly changes go live. We agree realistic priorities and review dates once we’ve looked at your site."},
 {question:"Will you make changes to our website?",answer:"If the scope includes it, yes. Otherwise we give clear recommendations or work with your developer, and we confirm who does what before work starts."},
 {question:"How will we measure progress?",answer:"We agree measures that fit your goals, such as impressions and clicks for relevant searches, organic visits and enquiries where tracking is set up. Reporting frequency is agreed in advance."},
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
    "Let’s start."
  ],
  "ctaDescription": "Share your website, the services you want to prioritise and the locations you serve. We can discuss where to start."
};

export default function SeoService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
