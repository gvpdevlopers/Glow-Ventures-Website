import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"A website that brings in enquiries"},
 {title:"An online store that’s easy to buy from"},
 {title:"To fix or improve your current site"},
];
const capabilities = [
 {title:"Business & project websites",subtitle:"Explain the offer. Make the next step clear.",description:"Websites that lead with what buyers need to know, with an enquiry or site-visit call to action on every screen.",includes:["Pages built around enquiries, such as site visits", "Galleries, amenities and FAQs", "Mobile-first layouts"]},
 {title:"Shopify stores",subtitle:"Make browsing and buying easy.",description:"Stores organised by category and brand, so buyers can compare and buy quickly.",includes:["Category and brand navigation", "Product and collection pages"]},
 {title:"Website improvements & integrations",subtitle:"Make the current site work harder.",description:"Targeted fixes for the site you already have, and connections to the tools you already use.",includes:["Speed and usability fixes", "Ongoing updates"]},
];
const steps = [
 {title:"Define the experience",description:"Understand your visitors, content and required functionality. Agree the pages, responsibilities and technical scope before building.",output:"A clear website plan"},
 {title:"Design and build",description:"Develop the page layouts and key interactions, review the direction with you, then build the agreed website and integrations.",output:"A working site to review"},
 {title:"Check and launch",description:"Check key journeys, forms and layouts across screen sizes. Resolve agreed feedback and prepare access, launch and handover details.",output:"A considered handover"},
];
const questions = [
 {question:"Can you improve our existing website?",answer:"Yes. Share the site and what you want to fix. We’ll review it and recommend targeted improvements or a rebuild."},
 {question:"Can we update the website ourselves?",answer:"Yes, where the site includes a content management system. We agree which areas your team can edit and hand them over; bigger changes may need a developer."},
 {question:"Are hosting and maintenance included?",answer:"They’re quoted separately in the proposal. We also agree who owns the accounts and who handles updates, backups and support after launch."},
 {question:"How long will the project take?",answer:"It depends on the pages, the features and how ready your content is. We set milestones after scoping; content, approvals and third-party access can move the launch date."},
];

const page = {
  "key": "development",
  "name": "Web Development & Technology",
  "title": [
    "Built for your business.",
    "Designed for your users."
  ],
  "description": "Websites, online stores and useful integrations that make your offer clear and the next step easy to take.",
  "detail": "Websites / Online stores / Integrations",
  "button": "Discuss your website",
  "scopeTitle": [
    "Thoughtful design.",
    "Practical technology."
  ],
  "scopeDescription": "Start with a new site, an online store or a specific improvement. We define the pages, functionality and integrations around the requirement.",
  "processTitle": [
    "Plan the journey.",
    "Build it properly."
  ],
  "processDescription": "Clear scope, regular review points and practical checks before launch. You know what is being built and what we need from you.",
  "faqTitle": [
    "Before the build.",
    "Know what to expect."
  ],
  "faqDescription": "A few practical answers about content, editing, launch and ongoing support.",
  "ctaTitle": [
    "A better website?",
    "Let’s build it."
  ],
  "ctaDescription": "Tell us what your website needs to do, what you already have and what needs to work better. We can help define the next step."
};

export default function DevelopmentService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
