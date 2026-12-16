import LegalHero from "../../components/public/legal/LegalHero";
import LegalLayout from "../../components/public/legal/LegalLayout";
import LegalSection from "../../components/public/legal/LegalSection";

export default function CookiePolicy() {
 return <><LegalHero eyebrow="Cookie Policy" description="Information about cookies and similar technologies used on the Glow Ventures website and client platform." lastUpdated="September 2026" policyType="Website & Client Platform" /><LegalLayout><LegalSection
          number="01"
          title="Cookies and Similar Technologies"
        >
          <p>
            The website or platform may use cookies or similar
            technologies where required for functionality, security,
            preferences, analytics, or other legitimate website
            operations.
          </p>

          <p>
            The specific technologies used may change as the website
            and platform evolve.
          </p>
        </LegalSection><LegalSection
          number="02"
          title="Contact"
        >
          <p>
            If you have questions about this Privacy Policy or the
            handling of your information, please use the public
            contact page to get in touch with Glow Ventures.
          </p>
        </LegalSection></LegalLayout></>;
}
