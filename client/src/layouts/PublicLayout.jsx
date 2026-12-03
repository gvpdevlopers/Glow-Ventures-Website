import "../styles/public-fonts.css";
import { Outlet, useLocation } from "react-router-dom";
import PublicHeader from "../components/public/PublicHeader";
import PublicFooter from "../components/public/PublicFooter";
import PageTransition from "../components/public/PageTransition";

const PublicLayout = () => {
  const { pathname } = useLocation();
  return (
    <div className={`public-page${pathname === "/" ? " public-page--main-home" : ""} min-h-screen bg-[var(--color-page)] text-[var(--color-text-primary)]`}>
      {pathname === "/" && <a className="public-skip-link" href="#site-main">Skip to main content</a>}
      <PublicHeader />

      <main id="site-main" tabIndex={-1}>
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>

      <PublicFooter />
    </div>
  );
};

export default PublicLayout;