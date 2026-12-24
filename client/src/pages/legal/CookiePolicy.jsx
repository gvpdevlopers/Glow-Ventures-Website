import { Link } from "react-router-dom";
import LegalHero from "../../components/public/legal/LegalHero";
import LegalLayout from "../../components/public/legal/LegalLayout";
import LegalSection from "../../components/public/legal/LegalSection";

// Everything the website and client platform store in the browser. Adding a cookie, storage key
// or tracking tool means adding a row here first (server/utils/authSession.js sets the cookie).
const storage = [
  ["content_dashboard_session", "Cookie", "Client platform, after you sign in", "Keeps you signed in securely; scripts on the page cannot read it", "Up to 15 days, or until you sign out"],
  ["glow.theme", "Browser storage", "Client platform", "Remembers whether you chose light or dark mode", "Until you change it or clear your browser data"],
  ["glow.billing-agreement.draft", "Browser storage (this tab only)", "Billing & service agreement form", "Keeps what you have typed if the page reloads", "Until you send the form or close the tab"],
  ["glow.notifications.seen", "Browser storage", "Client platform", "Remembers which notifications you have already seen, separately for each account", "Until you clear your browser data"],
  ["glow.orders.views", "Browser storage", "Client platform (team order lists)", "Remembers the order filters a team member saves as views, separately for each account", "Until the view is deleted or you clear your browser data"],
  ["orders:status-changed", "Browser storage", "Client platform", "Keeps your open tabs up to date when an order changes", "Replaced each time an order changes"],
  ["Site files", "Service worker cache", "Website", "Stores the site’s files so pages load faster and still open offline", "Replaced when the site updates"],
];
const columns = ["Name", "Type", "Used on", "What it does", "How long it lasts"];

export default function CookiePolicy() {
  return <>
    <LegalHero
      eyebrow="Cookie Policy"
      description="The Glow Ventures website uses no advertising or analytics cookies. This page lists the one cookie and the browser storage our website and client platform use."
      lastUpdated="December 2026"
      policyType="Website & client platform"
    />
    <LegalLayout>
      <LegalSection number="01" title="What we use">
        <p>The Glow Ventures website does not use advertising or analytics cookies, and does not let other companies track you on it. We use one cookie and a few items of browser storage, all needed for the website and client platform to work.</p>
        <div className="legal-table-wrap">
          <table className="legal-table">
            <caption className="gv-sr-only">Cookies and browser storage we use</caption>
            <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>{storage.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={columns[index]} data-label={columns[index]}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </LegalSection>

      <LegalSection number="02" title="Your choices">
        <p>You can block or delete cookies and stored data in your browser settings. If you block the sign-in cookie, you cannot sign in to the client platform. The rest of the website works without any of them.</p>
      </LegalSection>

      <LegalSection number="03" title="Changes">
        <p>If we ever add analytics or advertising tools, we will update this policy first, and ask for your consent where the law requires it.</p>
      </LegalSection>

      <LegalSection number="04" title="Contact">
        <p>If you have questions about this Cookie Policy, email <a href="mailto:team@glowventures.org">team@glowventures.org</a> or use our <Link to="/contact">contact page</Link>.</p>
      </LegalSection>
    </LegalLayout>
  </>;
}
