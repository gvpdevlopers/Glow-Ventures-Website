import ScrollWords from "../motion/ScrollWords";

export default function MainStatement() {
  return <section className="gv-section gx-statement" aria-label="Our point of view">
    <div className="gv-wrap">
      <p className="gv-eyebrow">Here’s the thing</p>
      <ScrollWords text="Most brands don’t need more marketing. They need marketing that *connects.* When one team plans your ads, content, search and website together, every touchpoint tells the same story, and your brand finally feels like *one* brand." />
    </div>
  </section>;
}
