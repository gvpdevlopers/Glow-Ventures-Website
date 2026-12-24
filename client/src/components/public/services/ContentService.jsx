import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"A steady flow of posts and reels"},
 {title:"Shoots that cover weeks of content"},
 {title:"Festival and offer creatives on time"},
];
const capabilities = [
 {title:"Shoots & reels",subtitle:"One shoot day, weeks of content.",description:"Monthly shoot plans, so one shoot day produces reels, posts and stories for weeks.",includes:["Monthly shoot plans", "Reels shot and edited", "Photos for posts and the website"]},
 {title:"Social posts & festival creatives",subtitle:"On brand, on time.",description:"Posts, stories and graphics for offers, festivals and announcements, in your brand’s style.",includes:["Grid posts and stories", "Offer, festival and announcement designs", "Animated graphics"]},
 {title:"Brand & campaign design",subtitle:"One look everywhere.",description:"One positioning and visual style, used across the website, reels and ads.",includes:["Launch creative", "Visual style for posts and ads"]},
];
const steps = [
 {title:"Understand the brief",description:"Start with your audience, message and channels. Share your brand assets, required formats and timing so we can agree the scope.",output:"An agreed direction"},
 {title:"Shape the creative",description:"Develop the concept, copy and visual approach. Review the direction together before moving into the agreed design or video work.",output:"A clear creative route"},
 {title:"Create, refine, deliver",description:"Build the content, gather your feedback and make the agreed revisions. Prepare the approved files for the formats and channels in your brief.",output:"Content ready to use"},
];
const questions = [
 {question:"What do you need from us to get started?",answer:"Your goal, your audience and what you want to say, plus any brand guidelines, logos and existing content. If the brief is still taking shape, we’ll help you shape it."},
 {question:"Can you work with our existing photos and footage?",answer:"Yes. Send them over and we’ll check their quality and usage rights, then agree what we can make from them and whether a shoot is needed."},
 {question:"Is filming included with reels?",answer:"It’s agreed for each brief. A reel can use your footage, supplied assets or a planned shoot, and we confirm any extra costs before starting."},
 {question:"How do feedback and revisions work?",answer:"The proposal sets the review stages and revision rounds. You send combined feedback at each stage and we make the agreed changes; anything new is discussed first."},
];

const page = {
  "key": "content",
  "name": "Content & Creative",
  "title": ["Your story.", "Worth stopping for."],
  "description": "Social posts, animated graphics and reels that bring your message to life, shaped around your audience and the places they find you.",
  "detail": "Social content / Animated graphics / Reels",
  "button": "Discuss your content",
  "scopeTitle": ["The idea.", "Made into content."],
  "scopeDescription": "Choose the formats your message needs. We agree the deliverables, production requirements and revisions before the work begins.",
  "processTitle": ["From the brief.", "To the final frame."],
  "processDescription": "A clear direction before production. Time for feedback along the way. Content prepared for where it needs to go.",
  "faqTitle": ["Before we", "get creating."],
  "faqDescription": "A few practical details about the brief, the process and what you receive.",
  "ctaTitle": ["An idea in mind?", "Let’s create it."],
  "ctaDescription": "A social post, an animated story or your next reel. Tell us what you have in mind, and we can shape the brief together."
};

export default function ContentService() {
 return <ServiceLanding page={page} needs={needs} capabilities={capabilities} steps={steps} questions={questions}/>;
}
