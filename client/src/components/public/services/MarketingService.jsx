import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"Introduce something new",description:"Give a product, service or launch a clear message and a focused plan to reach its audience."},
 {title:"Build a consistent presence",description:"Connect your advertising, social activity and communications so people recognise the same business across channels."},
 {title:"Give your story a wider reach",description:"Find relevant story angles and outreach opportunities that help explain what makes your business worth knowing."},
];
const capabilities = [
 {title:"Paid advertising",subtitle:"Put your offer in front of relevant audiences.",description:"Plan campaigns around a defined offer and audience, with creative, placements and measurement selected to suit the brief.",includes:["Campaign objectives and audience planning","Creative requirements and channel selection","Performance review and agreed adjustments"]},
 {title:"Social media management",subtitle:"Give your channels a clear direction.",description:"Build a practical plan for what your business shares, how often it appears and how that activity supports your wider marketing.",includes:["Content themes and publishing plans","Coordination of agreed posts and assets","Channel review and reporting priorities"]},
 {title:"Public relations & outreach",subtitle:"Find the story behind your business.",description:"Shape relevant stories and identify publications, creators or partners whose audiences fit your message. Outreach is planned around relevance and timing.",includes:["Story angles and key messages","Media or creator research and outreach","Coordination of agreed communications"]},
];
const steps = [
 {title:"Understand the business",description:"Start with your offer, audience and priorities. Review existing activity and agree what the work should support.",output:"A focused brief"},
 {title:"Plan the right channels",description:"Choose the activities, messages and creative needed for the goal. Confirm scope, budgets and how progress will be reviewed.",output:"An agreed campaign plan"},
 {title:"Launch, review, refine",description:"Put the plan into action, review the available results and use what we learn to guide the next priorities.",output:"Clear next steps"},
];
const questions = [
 {question:"Can we start with just one service?",answer:"Yes. We can discuss a focused campaign, social media support or a PR brief. Additional services are recommended where they support your priorities and budget."},
 {question:"Is advertising spend included?",answer:"Advertising spend is separate from service fees unless the proposal explicitly says otherwise. We clarify media budgets, creative production and any third-party fees before work begins."},
 {question:"Do you guarantee leads, sales or media coverage?",answer:"No. Campaign outcomes depend on your offer, audience, budget and customer experience. Editorial coverage and creator participation also depend on third parties. We agree suitable objectives and review the work against them."},
 {question:"Can you work with our existing team or agency?",answer:"Yes. Share how the work is currently managed. We can agree responsibilities for strategy, creative, publishing, approvals and reporting so the scope fits your existing setup."},
 {question:"How will we know what is working?",answer:"Before launch, we agree which measures are relevant and what data is available. Reviews may cover campaign response, relevant traffic, enquiries or communications activity, depending on the brief. Reporting frequency is defined in the proposal."},
 {question:"What do you need from us to begin?",answer:"Tell us about your offer, target audience, timing and indicative budget. Existing brand assets, campaign results and relevant account access help us assess the starting point. You do not need a completed strategy to start the conversation."},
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
  "needsTitle": [
    "A clear message.",
    "A relevant audience."
  ],
  "needsDescription": "Good marketing starts with what you offer and who needs it. We bring focus to the channels and conversations that can move your business forward.",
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
