import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Toaster } from "sonner";
import PublicLayout from "./layouts/PublicLayout";
import { homepageVersions } from "./components/public/homepage-versions";
import ScrollToTop from "./components/ScrollToTop";
import NetworkStatus from "./components/NetworkStatus";
import HomeThree from "./pages/Home";
import HomeTwo from "./pages/HomeTwo";
import MainHome from "./pages/MainHome";
import HomeFour from "./pages/Home2";
import About from "./pages/About";
import Services from "./pages/Services";
import Contact from "./pages/Contact";
import PrivacyPolicy from "./pages/legal/PrivacyPolicy";
import TermsConditions from "./pages/legal/TermsConditions";
import RefundCancellation from "./pages/legal/RefundCancellation";

const titles = {
  ...Object.fromEntries(homepageVersions.map(({ path, title }) => [path, title])),
  "/about": "About | Glow Ventures",
  "/services": "Services | Glow Ventures",
  "/contact": "Contact | Glow Ventures",
  "/privacy": "Privacy Policy | Glow Ventures",
  "/privacy-policy": "Privacy Policy | Glow Ventures",
  "/terms": "Terms & Conditions | Glow Ventures",
  "/terms-conditions": "Terms & Conditions | Glow Ventures",
  "/refund-cancellation": "Refund & Cancellation | Glow Ventures",
};

export default function PublicApp() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = titles[pathname.replace(/\/$/, "") || "/"] || "Page not found | Glow Ventures";
  }, [pathname]);

  return (
    <>
      <ScrollToTop />
      <Toaster position="top-right" richColors closeButton />
      <NetworkStatus />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<MainHome />} />
          <Route path="/home-2" element={<HomeTwo />} />
          <Route path="/home-3" element={<HomeThree />} />
          <Route path="/home-4" element={<HomeFour />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms-conditions" element={<TermsConditions />} />
          <Route path="/terms" element={<TermsConditions />} />
          <Route path="/refund-cancellation" element={<RefundCancellation />} />
          <Route path="*" element={
            <section className="mx-auto max-w-5xl px-6 py-24 sm:py-32">
              <p className="text-xs uppercase tracking-widest text-slate-500">404</p>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900">Page not found.</h1>
              <p className="mt-5 text-slate-600">The page you’re looking for isn’t available on this website.</p>
              <Link className="mt-8 inline-flex min-h-12 items-center text-sm font-medium text-slate-700 underline underline-offset-4" to="/">Back to Home</Link>
            </section>
          } />
        </Route>
      </Routes>
    </>
  );
}
