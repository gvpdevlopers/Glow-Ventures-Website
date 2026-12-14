import "../styles/public-fonts.css";
import { LazyMotion, domAnimation } from "framer-motion";
import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import PublicHeader from "../components/public/PublicHeader";
import FooterDotMorph from "../components/public/FooterDotMorph";
import PublicFooter from "../components/public/PublicFooter";
import PublicSEO from "../components/public/PublicSEO";
import PageTransition from "../components/public/PageTransition";
import "../styles/home-footer-reveal.css";
import "../styles/public-responsive.css";
import "../styles/public-accessibility.css";

const PublicLayout = () => {
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/$/, "") || "/";
  const footerRevealEnabled = ["/", "/about", "/services"].includes(currentPath) || currentPath.startsWith("/services/");
  return (
    <div className={`public-page${pathname === "/" ? " public-page--main-home" : ""}${footerRevealEnabled ? " public-page--footer-reveal" : ""} min-h-screen bg-[var(--color-page)] text-[var(--color-text-primary)]`}>
      <a className="public-skip-link" href="#site-main">Skip to main content</a>
      <LazyMotion features={domAnimation}>
        <PublicSEO />
        <PublicHeader />

        <main id="site-main" tabIndex={-1}>
          <PageTransition>
            <Suspense fallback={<div className="min-h-[60vh] px-6 py-32 text-center text-sm text-zinc-600" role="status">Loading page…</div>}>
              <Outlet />
            </Suspense>
          </PageTransition>
        </main>

        <PublicFooter revealEnabled={footerRevealEnabled} />
        <FooterDotMorph key={pathname} />
      </LazyMotion>
    </div>
  );
};

export default PublicLayout;