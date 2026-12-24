import { Link, Navigate, Route, Routes } from "react-router-dom";
import { lazy } from "react";
import PublicLayout from "./layouts/PublicLayout";
import ScrollToTop from "./components/public/PublicScrollToTop";
import DeferredSiteServices from "./components/public/DeferredSiteServices";
const MainHome = lazy(() => import("./pages/MainHome"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const About = lazy(() => import("./pages/About"));
const Work = lazy(() => import("./pages/Work"));
const WorkDetail = lazy(() => import("./pages/WorkDetail"));
const Services = lazy(() => import("./pages/Services"));
const Contact = lazy(() => import("./pages/Contact"));
const CookiePolicy = lazy(() => import("./pages/legal/CookiePolicy"));
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy"));
const TermsConditions = lazy(() => import("./pages/legal/TermsConditions"));
const RefundCancellation = lazy(() => import("./pages/legal/RefundCancellation"));
const HiringProcess = lazy(() => import("./pages/HiringProcess"));
const BillingAgreement = lazy(() => import("./pages/BillingAgreement"));

export default function PublicApp() {
  return (
    <>
      <ScrollToTop />
      <DeferredSiteServices />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<MainHome />} />
          <Route path="/home-2" element={<Navigate to="/" replace />} />
          <Route path="/home-3" element={<Navigate to="/" replace />} />
          <Route path="/home-4" element={<Navigate to="/" replace />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/services/:serviceSlug" element={<ServiceDetail />} />
          <Route path="/work" element={<Work />} />
          <Route path="/work/:slug" element={<WorkDetail />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/cookie-policy" element={<CookiePolicy />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms-conditions" element={<TermsConditions />} />
          <Route path="/terms" element={<TermsConditions />} />
          <Route path="/refund-cancellation" element={<RefundCancellation />} />
          <Route path="/hiring-process" element={<HiringProcess />} />
          <Route path="/billing-agreement" element={<BillingAgreement />} />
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
