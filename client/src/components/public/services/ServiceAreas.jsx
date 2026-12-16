import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { serviceDetails } from "./serviceDetails";
import "../../../styles/service-areas.css";

const areas = [
  { key: "marketing", name: "Digital Marketing & PR", description: "Campaigns, social media and outreach that put your business in front of the right people.", scope: "Advertising / Social media / PR" },
  { key: "seo", name: "SEO & Search Visibility", description: "Help people find your business when they search for what you offer.", scope: "Technical SEO / Local search / Content strategy" },
  { key: "content", name: "Content & Creative", description: "Ideas, words and visuals that give your message a recognisable voice.", scope: "Copywriting / Design / Video" },
  { key: "development", name: "Web Development & Technology", description: "Useful websites and digital experiences built around what your customers need to do.", scope: "Websites / Online stores / Development" },
];

export default function ServiceAreas() {
  return (
    <section className="gsa-section" aria-labelledby="gsa-title">
      <div className="gsa-inner">
        <header className="gsa-heading">
          <div>
            <p className="gsa-eyebrow">Where would you like to start?</p>
            <h2 id="gsa-title">Start with what matters<br /><em>most right now.</em></h2>
          </div>
          <p>Each area opens up into the services inside it. We’ll shape the scope around your business.</p>
        </header>
        <div className="gsa-areas">
          {areas.map((area, index) => (
            <Link className="gsa-area" id={`area-${area.key}`} key={area.key}
              to={`/services/${serviceDetails.find(item => item.key === area.key).slug}`}>
              <span className="gsa-number" aria-hidden="true">0{index + 1}</span>
              <h3>{area.name}</h3>
              <div className="gsa-copy">
                <p className="gsa-description">{area.description}</p>
                <p className="gsa-scope">{area.scope}</p>
              </div>
              <span className="gsa-arrow" aria-hidden="true"><ArrowUpRight size={20} strokeWidth={1.5} /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
