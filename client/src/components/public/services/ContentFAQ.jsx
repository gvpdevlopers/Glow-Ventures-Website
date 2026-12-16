import { Plus } from "lucide-react";
import "../../../styles/content-faq.css";

const questions = [
  { question: "What do you need from us to get started?", answer: "Your goal, audience and the message you want to share are a useful start. Send any brand guidelines, logos, existing content and preferred formats. We can help shape the brief if the direction is still taking form." },
  { question: "Can you work with our existing photos and footage?", answer: "Yes. Share the files so we can check their quality, suitability and available usage rights. We then agree what can be created from them and whether additional assets or production are needed." },
  { question: "Is filming included with reels?", answer: "Filming is agreed separately for each brief. A reel may use your existing footage, supplied assets or a planned shoot. We confirm production responsibilities and any additional costs before starting." },
  { question: "Will the content follow our brand style?", answer: "We use your guidelines and existing assets to establish the visual direction and tone. If you do not have formal guidelines, share examples of your current work and the direction you want to take." },
  { question: "How do feedback and revisions work?", answer: "The proposal sets out review stages and revision rounds. You review the work and share consolidated feedback, then we make the agreed changes. New concepts or deliverables outside the original brief are discussed before proceeding." },
  { question: "What files will we receive?", answer: "You receive the approved content in the formats agreed for your channels. Editable source files, alternative versions and any licensed assets are clarified in the scope, so you know what is included before work begins." },
];

export default function ContentFAQ() {
  return <section className="gcf-section" aria-labelledby="gcf-title"><div className="gcf-inner">
    <header className="gcf-heading"><p className="gsd-eyebrow">Still have questions?</p><h2 id="gcf-title">Before we<br /><em>get creating.</em></h2><p>A few practical details about the brief, the process and what you receive.</p></header>
    <div className="gcf-list">{questions.map(({question,answer},index) => <details className="gcf-item" name="content-faq" key={question}>
      <summary><span aria-hidden="true">0{index + 1}</span><h3>{question}</h3><Plus size={18} strokeWidth={1.5} aria-hidden="true"/></summary><p>{answer}</p>
    </details>)}</div>
  </div></section>;
}
