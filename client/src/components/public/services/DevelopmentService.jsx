import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"A clear home for your business",description:"Help visitors understand what you do, explore your services and take a straightforward next step."},
 {title:"A better way to sell online",description:"Organise products, information and checkout around how your customers browse and buy, and how your team manages orders."},
 {title:"An experience that works better",description:"Improve a dated site, simplify navigation or add useful functionality without losing sight of the people using it."},
];
const capabilities = [
 {title:"Business websites",subtitle:"Explain your offer. Make the next step clear.",description:"Plan and build a website that represents your business, organises your content and helps visitors find what they need.",includes:["Page structure and enquiry journey","Responsive interface design and development","Agreed forms and content management setup"]},
 {title:"Online stores",subtitle:"Make browsing and buying straightforward.",description:"Build a shopping experience around your products and operational requirements, from product information to checkout and order handling.",includes:["Product catalogue and category structure","Cart, checkout and payment integration","Agreed shipping and order management setup"]},
 {title:"Website improvements & integrations",subtitle:"Make your existing tools work together.",description:"Review the experience you have and define targeted changes. Connect suitable tools or add functionality where it solves a clear business need.",includes:["Usability and responsive layout improvements","Agreed third-party tool integrations","Performance and technical improvement priorities"]},
];
const steps = [
 {title:"Define the experience",description:"Understand your visitors, content and required functionality. Agree the pages, responsibilities and technical scope before building.",output:"A clear website plan"},
 {title:"Design and build",description:"Develop the page layouts and key interactions, review the direction with you, then build the agreed website and integrations.",output:"A working site to review"},
 {title:"Check and launch",description:"Check key journeys, forms and layouts across screen sizes. Resolve agreed feedback and prepare access, launch and handover details.",output:"A considered handover"},
];
const questions = [
 {question:"Can you improve our existing website?",answer:"Yes. Share the site and the problems you want to solve. We review the platform, access and requirements before recommending targeted improvements or a rebuild."},
 {question:"Do we need to supply the content?",answer:"Content responsibilities are agreed in the proposal. You may supply approved copy, images and product information, or we can discuss separate content support. Required assets and review deadlines are clarified before the build."},
 {question:"Will the website work on mobile?",answer:"Responsive layouts are part of the agreed build. We check key pages and journeys at representative mobile, tablet and desktop sizes. Specific browser or device requirements should be included in the brief."},
 {question:"Can we update the website ourselves?",answer:"Where a content management system is included, we define which areas your team can edit and provide an agreed handover. Custom functionality and ongoing technical changes may require development support."},
 {question:"Are hosting and maintenance included?",answer:"Hosting, domain registration, paid tools, maintenance and post-launch support are clarified separately in the proposal. We agree who owns the accounts and who is responsible for updates, backups and ongoing support."},
 {question:"How long will the project take?",answer:"Timing depends on the pages, functionality, integrations and readiness of your content. We agree milestones after scoping the project. Content delivery, approvals and third-party access can affect the launch date."},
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
  "needsTitle": [
    "A useful website.",
    "A better experience."
  ],
  "needsDescription": "Your website should help people do something useful. We plan the content, design and functionality around your customers and the way your business works.",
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
    "Start with the brief."
  ],
  "ctaDescription": "Tell us what your website needs to do, what you already have and what needs to work better. We can help define the next step."
};

export default function DevelopmentService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
