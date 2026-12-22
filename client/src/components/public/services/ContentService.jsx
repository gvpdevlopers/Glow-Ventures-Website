import ServiceLanding from "./ServiceLanding";

const needs = [
 {title:"Something new to share"},
 {title:"A feed that feels like you"},
 {title:"A story made for motion"},
];
const capabilities = [
 {title:"Social media grid posts",subtitle:"A consistent presence, post by post.",description:"Static posts and coordinated grids that give your message a clear visual direction across your social feed.",includes:["Creative direction and post design","Copy shaped around the message","Assets prepared for agreed social formats"]},
 {title:"Festival stories & animated graphics",subtitle:"Give your announcements some movement.",description:"Animated festival stories that carry your greetings and brand style through each frame.",includes:["A clear message and visual concept","Graphic animation and transitions","Exports for agreed placements"]},
 {title:"Reels & short-form video",subtitle:"A focused story, made for the screen.",description:"Short-form concepts and edits that turn your footage or an agreed production brief into a clear, watchable story.",includes:["Concept and scripting direction","Editing, pacing and on-screen text","Final video in agreed formats"]},
];
const steps = [
 {title:"Understand the brief",description:"Start with your audience, message and channels. Share your brand assets, required formats and timing so we can agree the scope.",output:"An agreed direction"},
 {title:"Shape the creative",description:"Develop the concept, copy and visual approach. Review the direction together before moving into the agreed design or video work.",output:"A clear creative route"},
 {title:"Create, refine, deliver",description:"Build the content, gather your feedback and make the agreed revisions. Prepare the approved files for the formats and channels in your brief.",output:"Content ready to use"},
];
const questions = [
 {question:"What do you need from us to get started?",answer:"Your goal, audience and the message you want to share are a useful start. Send any brand guidelines, logos, existing content and preferred formats. We can help shape the brief if the direction is still taking form."},
 {question:"Can you work with our existing photos and footage?",answer:"Yes. Share the files so we can check their quality, suitability and available usage rights. We then agree what can be created from them and whether additional assets or production are needed."},
 {question:"Is filming included with reels?",answer:"Filming is agreed separately for each brief. A reel may use your existing footage, supplied assets or a planned shoot. We confirm production responsibilities and any additional costs before starting."},
 {question:"How do feedback and revisions work?",answer:"The proposal sets out review stages and revision rounds. You review the work and share consolidated feedback, then we make the agreed changes. New concepts or deliverables outside the original brief are discussed before proceeding."},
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
