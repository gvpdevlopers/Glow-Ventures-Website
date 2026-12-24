import ScrollWords from "../motion/ScrollWords";

export default function MainStatement() {
  return <section className="gv-section gx-statement" aria-label="Our point of view">
    <div className="gv-wrap">
      <p className="gv-eyebrow">Our view</p>
      <ScrollWords className="gx-statement__text" text="People rarely remember the brand that posted the most. They remember the one that sounded like *itself.* So we find your voice first, then carry it through your content, your search and your site." />
    </div>
  </section>;
}
