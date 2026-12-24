import { Link } from "react-router-dom";
import LegalHero from "../../components/public/legal/LegalHero";
import LegalLayout from "../../components/public/legal/LegalLayout";
import LegalSection from "../../components/public/legal/LegalSection";

const RefundCancellation = () => (
  <>
    <LegalHero
      eyebrow="Refund & Cancellation"
      description="How cancellations and refunds work for services ordered through the Glow Ventures client platform, and when the money reaches you."
      lastUpdated="December 2026"
      policyType="Services & orders"
    />
    <LegalLayout>
      <LegalSection number="01" title="Overview">
        <p>We show clear service and order details before you submit an order. Please check the services, options, quantities, requirements and charges before you confirm.</p>
        <p>If you have accepted our Billing &amp; Service Agreement, its cancellation, refund and advertising budget terms apply to your package alongside this policy.</p>
      </LegalSection>

      <LegalSection number="02" title="What we refund">
        <ul>
          <li><strong>Before any work starts:</strong> the full amount paid.</li>
          <li><strong>After work has started:</strong> the amount paid, less the work already done and costs already committed, such as shoot bookings, third-party purchases and ad spend.</li>
          <li><strong>After the work is delivered:</strong> no refund for delivered work. Tell us within 7 days if something is not as ordered, and we will put it right.</li>
          <li><strong>A duplicate or incorrect payment:</strong> the full extra amount, once we confirm it.</li>
        </ul>
      </LegalSection>

      <LegalSection number="03" title="How to cancel or ask for a refund">
        <p>Email <a href="mailto:team@glowventures.org">team@glowventures.org</a> or use our <Link to="/contact">contact page</Link>. Include your order number, the email address on your account and the reason.</p>
        <p>We reply with our decision within 5 working days.</p>
      </LegalSection>

      <LegalSection number="04" title="When the money reaches you">
        <ul>
          <li><strong>Online payments:</strong> we start an approved refund within 7 working days, back to the original payment method through Razorpay. Your bank may take a few more working days to show it.</li>
          <li><strong>Cash on delivery and cheque payments:</strong> we pay an approved refund by bank transfer or UPI, to an account you give us, within 7 working days.</li>
        </ul>
      </LegalSection>

      <LegalSection number="05" title="Ad budgets">
        <p>Ad budget already spent on Meta, Google or another platform cannot be refunded. Unspent budget stays on your account as ad credit for future campaigns.</p>
      </LegalSection>

      <LegalSection number="06" title="Service delivery">
        <p>Our services are delivered online, as files, links, published posts, live campaigns or a website, as described in each order. Timelines are agreed in the order, and you can follow its progress in the client platform.</p>
      </LegalSection>

      <LegalSection number="07" title="Policy updates">
        <p>We update this policy when our services, payment methods or processes change. The new version is published on this page with a new Last updated date.</p>
      </LegalSection>

      <LegalSection number="08" title="Contact">
        <p>For cancellation or refund questions, email <a href="mailto:team@glowventures.org">team@glowventures.org</a> or use our <Link to="/contact">contact page</Link>, and include your order number.</p>
      </LegalSection>
    </LegalLayout>
  </>
);

export default RefundCancellation;
