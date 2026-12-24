import { Link } from "react-router-dom";
import LegalHero from "../../components/public/legal/LegalHero";
import LegalLayout from "../../components/public/legal/LegalLayout";
import LegalSection from "../../components/public/legal/LegalSection";

// Written to the notice and rights duties of India's Digital Personal Data Protection Act, 2023 and
// its 2025 Rules. Every fact here must match what the website and client platform really do: check
// the cookie, retention and payment details against the code before changing them.
const PrivacyPolicy = () => (
  <>
    <LegalHero
      eyebrow="Privacy Policy"
      description="What personal data Glow Ventures collects through its website, enquiries and client platform, why we use it, and how you can control it."
      lastUpdated="December 2026"
      policyType="Website & client platform"
    />
    <LegalLayout>
      <LegalSection number="01" title="Who we are">
        <p>Glow Ventures, a digital marketing agency with offices in Ahmedabad and Palanpur, Gujarat, decides how your personal data is used and is responsible for it under India’s Digital Personal Data Protection Act, 2023.</p>
        <p>This policy covers our website, our client platform, and the enquiries you send us by email, phone or WhatsApp.</p>
      </LegalSection>

      <LegalSection number="02" title="Information we collect">
        <p>We collect only what we need for the purposes in section 03.</p>
        <ul>
          <li><strong>Enquiries</strong> (contact form, email, phone or WhatsApp): your name, email and phone number, the service you are interested in, and, if you add them, your company and project details.</li>
          <li><strong>Client accounts:</strong> your name, email and username, your password (stored only in hashed form, never readable), your access settings and your last sign-in time.</li>
          <li><strong>Orders:</strong> the services, options and quantities you choose, the details you enter in order forms, delivery links, invoices, GST details, and order and payment status.</li>
          <li><strong>Order messages and approvals:</strong> the messages you exchange with our team on an order, the links you share in them, and whether you approved a deliverable or asked for changes, with your note and the date.</li>
          <li><strong>Billing &amp; service agreement:</strong> your company or firm name, the authorised representative’s name, contact number, billing email, billing address, GSTIN or PAN and project name, the version of the terms you accepted, and a record of your acceptance: the date and time, your IP address and your browser.</li>
          <li><strong>Payments:</strong> Razorpay order and payment references. Card, UPI and bank details are entered on Razorpay’s checkout and never reach us. For cash on delivery, a one-time PIN confirms the collection.</li>
          <li><strong>Security records:</strong> the IP address and actions taken in the client platform, and counts of sign-in and form attempts, used to stop misuse.</li>
        </ul>
      </LegalSection>

      <LegalSection number="03" title="How we use it">
        <ul>
          <li>To reply to your enquiry and prepare a proposal.</li>
          <li>To deliver, bill and support the services you order.</li>
          <li>To keep a record of the terms you accepted in our billing &amp; service agreement.</li>
          <li>To keep accounts and payments secure and prevent fraud.</li>
          <li>To meet legal duties, such as tax and accounting records.</li>
        </ul>
        <p>We do not sell personal data, and we do not use it to build advertising profiles.</p>
      </LegalSection>

      <LegalSection number="04" title="Consent">
        <p>When you send an enquiry, create an account or submit our billing &amp; service agreement, you agree to the uses above. You can withdraw consent at any time by emailing <a href="mailto:team@glowventures.org">team@glowventures.org</a>. We then stop, except for records the law requires us to keep, such as invoices. Withdrawing does not affect anything done before.</p>
      </LegalSection>

      <LegalSection number="05" title="Who we share it with">
        <ul>
          <li>Razorpay, to take online payments.</li>
          <li>The companies that host our website and store our client platform’s data for us.</li>
          <li>Google, where we may keep a backup copy of billing agreement details in Google Sheets.</li>
          <li>Email and WhatsApp, when we reply to you there.</li>
          <li>Government or law enforcement bodies, only when the law requires it.</li>
        </ul>
        <p>Our service providers may use your data only to work for us. If your data is stored or processed outside India, we transfer it only where Indian law allows.</p>
      </LegalSection>

      <LegalSection number="06" title="Cookies and similar technologies">
        <p>We use one sign-in cookie for the client platform and no advertising or analytics cookies. Our <Link to="/cookie-policy">Cookie Policy</Link> lists everything we store in your browser.</p>
      </LegalSection>

      <LegalSection number="07" title="How long we keep it">
        <ul>
          <li>Enquiries that do not become projects: 12 months after our last contact.</li>
          <li>Accounts and orders: while your account is open, then for as long as tax and accounting law requires for invoices and payment records.</li>
          <li>Billing agreements and acceptance records: while we work together, then for as long as tax and accounting law requires, and for as long as we need them to settle any question about the terms you accepted.</li>
          <li>Security records: 365 days, then deleted automatically.</li>
        </ul>
      </LegalSection>

      <LegalSection number="08" title="Data security">
        <p>We use reasonable technical and organisational measures to protect your data. Passwords are stored only in hashed form, and the sign-in cookie cannot be read by scripts on the page.</p>
        <p>No online service can guarantee complete security. Keep your sign-in details private, and tell us straight away if you think someone else has used your account.</p>
        <p>If a breach affects your personal data, we will tell you without delay what happened, what it could mean for you, what we are doing about it and who to contact.</p>
      </LegalSection>

      <LegalSection number="09" title="Your rights">
        <p>You can ask us to:</p>
        <ol>
          <li>tell you what personal data we hold about you and how we use it;</li>
          <li>correct, complete or update it;</li>
          <li>erase it, once we no longer need it and the law does not require us to keep it;</li>
          <li>stop using it, by withdrawing your consent;</li>
          <li>let a person you nominate use these rights for you if you die or cannot act yourself.</li>
        </ol>
        <p>Email <a href="mailto:team@glowventures.org">team@glowventures.org</a>. We answer within 30 days, and always within the 90 days the law allows.</p>
      </LegalSection>

      <LegalSection number="10" title="Children">
        <p>Our services are for businesses. We do not knowingly collect personal data from anyone under 18. If you think we have, contact us and we will delete it.</p>
      </LegalSection>

      <LegalSection number="11" title="Your responsibilities">
        <p>Please give us accurate information and keep your sign-in details confidential. If you think your account has been used without your permission, contact us straight away.</p>
      </LegalSection>

      <LegalSection number="12" title="Policy updates">
        <p>We update this policy when our website, client platform, services or the law change. The new version is published on this page with a new Last updated date.</p>
      </LegalSection>

      <LegalSection number="13" title="Questions and complaints">
        <p>For any question or complaint about your personal data, contact our Grievance Officer at <a href="mailto:team@glowventures.org">team@glowventures.org</a> or on <a href="tel:+919499555444">+91 94995 55444</a>, Monday to Saturday, 10:30 am to 7:30 pm IST. You can also use our <Link to="/contact">contact page</Link>.</p>
        <p>If you are not satisfied with our answer, you can complain to the Data Protection Board of India.</p>
      </LegalSection>
    </LegalLayout>
  </>
);

export default PrivacyPolicy;
