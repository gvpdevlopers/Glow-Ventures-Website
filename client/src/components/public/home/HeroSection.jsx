import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import HeroSculpture from "./HeroSculpture";
import "../../../styles/home-hero.css";

const disciplines = ["Marketing & PR", "SEO", "Content", "Development"];

const HeroSection = () => (
  <section className="gv-home-hero" aria-labelledby="gv-hero-title">
    <div className="gv-hero-wrap">
      <div className="gv-hero-grid">
        <div className="gv-hero-copy">
          <p className="gv-hero-eyebrow"><span aria-hidden="true" />Glow Ventures · Since 2017</p>
          <h1 className="gv-hero-title" id="gv-hero-title">
            <span className="gv-hero-line"><span>Be seen.</span></span>{" "}
            <span className="gv-hero-line"><span>Be found.</span></span>{" "}
            <span className="gv-hero-line"><span>Be chosen.</span></span>
          </h1>
          <ul className="gv-hero-disciplines" aria-label="Our disciplines">
            {disciplines.map((discipline, index) => <li key={discipline} style={{ "--gv-order": index }}>{discipline}</li>)}
          </ul>
          <p className="gv-hero-description">Glow Ventures runs your marketing and PR, SEO, content and website from one plan, so what people see in your ad matches what they find on your site.</p>
          <div className="gv-hero-actions">
            <Link className="gv-hero-primary" to="/contact"><span>Book a free consultation</span><ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" /></Link>
            <Link className="gv-hero-secondary" to="/services"><span>See our services</span><ArrowUpRight size={17} strokeWidth={1.7} aria-hidden="true" /></Link>
          </div>
        </div>
        <HeroSculpture />
      </div>
      <div className="gv-hero-foot">
        <span className="gv-hero-foot-note" aria-hidden="true">One plan. Four disciplines.</span>
        <a href="#what-we-do">Explore what we do<ArrowDown size={14} strokeWidth={1.6} aria-hidden="true" /></a>
        <span className="gv-hero-foot-index" aria-hidden="true">01 — A connected approach</span>
      </div>
    </div>
  </section>
);

export default HeroSection;
