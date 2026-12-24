import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"More enquiries from Meta and Google"},
 {title:"A launch people talk about"},
 {title:"A social presence that stays active"},
];
const capabilities = [
 {title:"Meta & Google Ads",subtitle:"Campaigns that turn attention into enquiries.",description:"Campaigns that send each audience to the product, project or offer it was looking for, not just the home page.",includes:["Audience and offer planning", "Ad creative for each placement", "Performance reviews and adjustments"]},
 {title:"Social media management",subtitle:"An active, consistent presence.",description:"A plan for what you share and how often, so your channels stay active between launches.",includes:["Monthly content plans", "Scheduling and posting", "Reviews of what’s working"]},
 {title:"PR & influencer outreach",subtitle:"Get your launch talked about.",description:"Story angles, media and influencer outreach planned around your launch or release date.",includes:["Story angles timed to the launch or release", "Media, influencer and page outreach", "Local PR alongside national campaigns"]},
];
const steps = [
 {title:"Understand the business",description:"Start with your offer, audience and priorities. Review existing activity and agree what the work should support.",output:"A focused brief"},
 {title:"Plan the right channels",description:"Choose the activities, messages and creative needed for the goal. Confirm scope, budgets and how progress will be reviewed.",output:"An agreed campaign plan"},
 {title:"Launch, review, refine",description:"Put the plan into action, review the available results and use what we learn to guide the next priorities.",output:"Clear next steps"},
];
const questions = [
 {question:"Can we start with just one service?",answer:"Yes. Start with a focused campaign, social media or a PR brief. We’ll only suggest more where it helps your goal and budget."},
 {question:"Is advertising spend included?",answer:"No. Ad spend is paid separately from our fees unless the proposal says otherwise, and we confirm media budgets, production and any third-party costs before work begins."},
 {question:"Do you guarantee leads, sales or media coverage?",answer:"No. Results depend on your offer, audience, budget and customer experience, and coverage depends on publishers and creators. We agree clear goals up front and review the work against them."},
 {question:"How will we know what is working?",answer:"Before launch, we agree what to measure, such as responses, traffic or enquiries. Reports follow the schedule set in the proposal."},
];

const page = {
  "key": "marketing",
  "name": "Digital Marketing & PR",
  "title": [
    "Reach the right people.",
    "Make your message matter."
  ],
  "description": "Advertising, social media and public relations shaped around your business, your audience and what you want to achieve.",
  "detail": "Advertising / Social media / Public relations",
  "button": "Discuss your marketing",
  "scopeTitle": [
    "The right channels.",
    "A shared direction."
  ],
  "scopeDescription": "Choose a focused service or combine disciplines around the same goal. The proposal defines the activities, deliverables and responsibilities.",
  "processTitle": [
    "Plan with purpose.",
    "Learn as we go."
  ],
  "processDescription": "A practical plan before launch, clear responsibilities during delivery and useful reviews to decide what comes next.",
  "faqTitle": [
    "Before the",
    "first campaign."
  ],
  "faqDescription": "Practical answers about scope, budgets, collaboration and measuring the work.",
  "ctaTitle": [
    "A goal in mind?",
    "Let’s plan the next move."
  ],
  "ctaDescription": "Tell us who you want to reach and what you want to change. We can help define the right starting point."
};

export default function MarketingService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
