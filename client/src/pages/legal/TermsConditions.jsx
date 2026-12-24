import { Link } from "react-router-dom";
import LegalHero from "../../components/public/legal/LegalHero";
import LegalLayout from "../../components/public/legal/LegalLayout";
import LegalSection from "../../components/public/legal/LegalSection";

// Payment methods, ad credit and invitations below describe how the client platform works today;
// keep them in step with it.
const TermsConditions = () => (
  <>
    <LegalHero
      eyebrow="Terms & Conditions"
      description="The terms for using the Glow Ventures website and client platform, and for the services you order through it."
      lastUpdated="December 2026"
      policyType="Website & services"
    />
    <LegalLayout>
      <LegalSection number="01" title="Who these terms are with">
        <p>These terms are an agreement between you and Glow Ventures, a digital marketing agency with offices in Ahmedabad and Palanpur, Gujarat (“Glow Ventures”, “we”, “us”). They apply to our website, our client platform and the services you order from us.</p>
      </LegalSection>

      <LegalSection number="02" title="Acceptance of terms">
        <p>By using our website or client platform, or by placing an order, you agree to these terms and to the policies they refer to, including our <Link to="/privacy-policy">Privacy Policy</Link> and <Link to="/refund-cancellation">Refund & Cancellation Policy</Link>.</p>
        <p>If you do not agree with these terms, please do not use the client platform or place an order through it.</p>
      </LegalSection>

      <LegalSection number="03" title="Client accounts">
        <p>Client accounts are created by invitation from Glow Ventures. You are responsible for keeping your sign-in details secure and for activity on your account.</p>
        <p>Tell us straight away if you think someone else has used your account.</p>
      </LegalSection>

      <LegalSection number="04" title="Services and orders">
        <p>Services on the client platform have their own prices, options, quantities, requirements and delivery terms. Before you submit an order, check the services, options, quantities, requirements and charges you have selected.</p>
        <p>Anything agreed in writing for a specific project, such as its scope or timeline, applies alongside these terms.</p>
        <p>If you have accepted our Billing &amp; Service Agreement, its terms apply to your package alongside these terms. Where the two differ, the Billing &amp; Service Agreement applies.</p>
      </LegalSection>

      <LegalSection number="05" title="Pricing and payment">
        <p>Charges are shown before you confirm an order, based on the services and options you choose. GST is added where it applies.</p>
        <p>Depending on your account, you can pay online through Razorpay, by cheque, by cash on delivery or at the end of the month. An order counts as confirmed according to the payment and order status shown in the platform.</p>
      </LegalSection>

      <LegalSection number="06" title="Results">
        <p>Marketing results depend on things outside our control, such as platform algorithms, competition, budgets and your own offer. We do not guarantee specific rankings, traffic, leads, sales, ad approvals, media coverage or influencer participation. Estimates we share are not promises.</p>
      </LegalSection>

      <LegalSection number="07" title="Your information, materials and approvals">
        <p>Give us accurate and complete information for each order. Delays caused by missing, inaccurate or changed requirements can affect delivery.</p>
        <p>You confirm that you have the rights to the logos, photos, videos, text and data you give us. You are responsible for checking and approving work before it is published, including prices, offers and any claims about your business.</p>
      </LegalSection>

      <LegalSection number="08" title="Ad budgets and third-party costs">
        <p>Ad budgets for Meta, Google and other platforms are separate from our service fees and are shown separately in your order. Budget spent on a platform follows that platform’s terms and cannot be recovered once it has been spent. Unspent budget stays on your account as ad credit for future campaigns.</p>
        <p>Domains, hosting, paid apps, stock media and similar third-party costs are charged separately unless your order includes them. The platform also relies on outside services, such as payment processing and hosting, which have their own terms.</p>
      </LegalSection>

      <LegalSection number="09" title="Ownership of work">
        <p>Once your order is paid in full, the final deliverables we create for you belong to you. We keep ownership of our own tools, templates, methods and know-how.</p>
        <p>Third-party items, such as stock media, fonts and plugins, stay under their own licences. The Glow Ventures website, client platform, name and logo remain ours.</p>
      </LegalSection>

      <LegalSection number="10" title="Portfolio">
        <p>We may show finished work, your business name and your logo in our portfolio and case studies, unless you ask us in writing not to. We never publish your confidential information, or results about your business, without your approval.</p>
      </LegalSection>

      <LegalSection number="11" title="Confidentiality">
        <p>We keep your non-public business information confidential and use it only to deliver your work. This does not cover information that is already public, or that the law requires us to disclose.</p>
      </LegalSection>

      <LegalSection number="12" title="Acceptable use">
        <p>Do not use the website or client platform for anything unlawful, fraudulent, abusive or unauthorised. Do not try to interfere with its security, gain access you are not allowed, upload malicious code, or misuse another person’s account or information.</p>
        <p>We may suspend an account that breaks these rules.</p>
      </LegalSection>

      <LegalSection number="13" title="Service availability">
        <p>We may update, change, pause or stop parts of the website or client platform when needed for maintenance, improvements, security or operational reasons.</p>
      </LegalSection>

      <LegalSection number="14" title="Limit of liability">
        <p>Information on our public website is general. The scope, prices, timelines and deliverables of your work are confirmed in your order or in writing.</p>
        <p>As far as the law allows, our total liability for any claim relating to an order is limited to the amount you paid for that order. We are not liable for indirect losses, such as lost profits, lost business or lost data. Nothing in these terms limits a liability that the law does not allow us to limit.</p>
      </LegalSection>

      <LegalSection number="15" title="Governing law and disputes">
        <p>These terms are governed by the laws of India. If a dispute arises, we will first try in good faith to settle it by discussion. If that fails, the courts at Ahmedabad, Gujarat have exclusive jurisdiction.</p>
      </LegalSection>

      <LegalSection number="16" title="Changes to these terms">
        <p>We update these terms when our website, client platform, services or the law change. The new version is published on this page with a new Last updated date.</p>
      </LegalSection>

      <LegalSection number="17" title="Contact">
        <p>Questions about these terms can be sent to <a href="mailto:team@glowventures.org">team@glowventures.org</a> or through our <Link to="/contact">contact page</Link>.</p>
      </LegalSection>
    </LegalLayout>
  </>
);

export default TermsConditions;
