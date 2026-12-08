import { Sparkles } from "lucide-react";

import PublicHero from "../PublicHero";
import PublicButton from "../PublicButton";

const ServicesHero = () => {
  return (
    <PublicHero
      eyebrow="Our Services"
      eyebrowIcon={Sparkles}
      title="Ideas deserve"
      highlight="forward motion."
      description="Explore our published services and discuss how digital marketing, PR, search, content, creative and web development can support your business."
      actions={
        <>
          <PublicButton to="/login" variant="primary">
            Start an Order
          </PublicButton>

          <PublicButton to="/contact" variant="secondary">
            Talk to Us
          </PublicButton>
        </>
      }
    />
  );
};

export default ServicesHero;