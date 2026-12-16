import "../../../styles/content-process.css";

const steps = [
  { title: "Understand the brief", description: "Start with your audience, message and channels. Share your brand assets, required formats and timing so we can agree the scope.", output: "An agreed direction" },
  { title: "Shape the creative", description: "Develop the concept, copy and visual approach. Review the direction together before moving into the agreed design or video work.", output: "A clear creative route" },
  { title: "Create, refine, deliver", description: "Build the content, gather your feedback and make the agreed revisions. Prepare the approved files for the formats and channels in your brief.", output: "Content ready to use" },
];

export default function ContentProcess() {
  return <section className="gcp-section" aria-labelledby="gcp-title"><div className="gcp-inner">
    <header className="gcp-heading"><div><p className="gsd-eyebrow">How does it work?</p><h2 id="gcp-title">From the brief.<br /><em>To the final frame.</em></h2></div><p>A clear direction before production. Time for feedback along the way. Content prepared for where it needs to go.</p></header>
    <ol className="gcp-steps">{steps.map((step,index) => <li key={step.title}>
      <div className="gcp-step-top" aria-hidden="true"><span>0{index + 1}</span><i/></div>
      <h3>{step.title}</h3><p>{step.description}</p><span className="gcp-output">{step.output}</span>
    </li>)}</ol>
  </div></section>;
}
