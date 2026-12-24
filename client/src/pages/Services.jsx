import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, RefreshCw } from "lucide-react";

import serviceService from "../services/serviceService";
import ServiceShowcase from "../components/public/services/ServiceShowcase";
import ServicesHero from "../components/public/services/ServicesHero";
import { catalogueGroups, getCatalogueGroup, resolveCatalogueCategory } from "../components/public/services/serviceCatalogue";
import ServicesCTA from "../components/public/services/ServicesCTA";
import ArrowLink from "../components/public/ArrowLink";
import "../styles/service-catalogue.css";
import ServicesFAQ from "../components/public/services/ServicesFAQ";
import {
  formatStartingPrice,
  getServiceStartingPrice,
} from "../components/public/services/servicePricing";
import useHydrated from "../components/public/useHydrated";

const getServiceId = (service, index) =>
  String(service?._id || service?.id || service?.slug || `service-${index + 1}`);

const getActiveOptions = (service) =>
  Array.isArray(service?.pricingOptions)
    ? service.pricingOptions.filter((option) => option?.isActive !== false)
    : [];

const ServiceOptions = ({ options }) => {
  if (!options.length) return null;
  return <details className="gsc-options">
    <summary>{options.length} {options.length === 1 ? "option" : "options"}<Plus aria-hidden="true" /></summary>
    <ul>
      {options.map((option, index) => <li key={option._id || `${option.name}-${index}`}>
        <span>{option.name}</span>
        {Number.isFinite(Number(option.price)) && <span className="gsc-options__price">{formatStartingPrice(Number(option.price))}</span>}
      </li>)}
    </ul>
  </details>;
};

const Services = () => {
  const [allServices, setServices] = useState([]);
  const [searchParams] = useSearchParams();
  // The prerendered page has no query string: read ?category= only once hydration is done.
  const hydrated = useHydrated();
  const requestedCategory = hydrated ? searchParams.get("category") : null;
  useEffect(() => {
    if (window.location.hash !== "#service-catalogue") return;
    const frame=requestAnimationFrame(()=>document.getElementById("service-catalogue")?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",block:"start"}));
    return ()=>cancelAnimationFrame(frame);
  }, [requestedCategory]);
  const category = resolveCatalogueCategory(requestedCategory);
  const categoryNames = Object.fromEntries(catalogueGroups.map(group => [group.key, group.name]));
  const services = useMemo(() => allServices.filter(service => !category || getCatalogueGroup(service) === category), [allServices, category]);
  const availableGroups = useMemo(() => catalogueGroups.map(group => ({
    ...group, count: allServices.filter(service => getCatalogueGroup(service) === group.key).length,
  })).filter(group => group.count > 0 || group.key === category), [allServices, category]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    const loadServices = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await serviceService.getPublicServices();
        const serviceList = Array.isArray(response)
          ? response
          : Array.isArray(response?.services)
            ? response.services
            : Array.isArray(response?.data)
              ? response.data
              : [];

        if (mounted) {
          setServices(
            serviceList
              .filter((service) => service && service.isPublic !== false)
              .sort(
                (left, right) =>
                  (left?.displayOrder ?? 0) - (right?.displayOrder ?? 0),
              ),
          );
        }
      } catch (requestError) {
        console.error("Failed to load public services:", requestError);
        if (mounted) {
          setError("We couldn’t load the services right now. Please try again.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    if (requestedCategory) loadServices();
    return () => {
      mounted = false;
    };
  }, [reloadKey, requestedCategory]);

  useEffect(() => {
    if (loading || !window.location.hash) return;
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [loading, services]);

  return (
    <>
      <ServicesHero />
      <ServiceShowcase />
      {requestedCategory && <section id="service-catalogue" className="gv-section gsc" aria-labelledby="gsc-title">
        <div className="gv-wrap">
          <header className="gv-section-head">
            <div>
              <p className="gv-eyebrow">Services & prices</p>
              <h2 id="gsc-title" className="gv-h2">Available <span className="gv-soft">services.</span></h2>
            </div>
            <div className="gv-section-head__aside">
              <p className="gv-lead">Published services and starting prices. For a different scope, <Link to="/contact">tell us what you need</Link>.</p>
            </div>
          </header>

          {!loading && !error && <>
            <nav aria-label="Filter services by area" className="gsc-filters">
              {[{ key: null, name: "All services", count: allServices.length }, ...availableGroups].map(group => <Link
                key={group.key || "all"} to={group.key ? `/services?category=${group.key}#service-catalogue` : "/services?category=all#service-catalogue"}
                aria-current={category === group.key ? "page" : undefined}
                className="gv-chip">
                {group.name}<span>{group.count}</span>
              </Link>)}
            </nav>
            <p role="status" className="gsc-status">
              {requestedCategory && !category && requestedCategory !== "all" ? "That area is unavailable, so all services are shown." : `${services.length} ${categoryNames[category] || ""} service${services.length === 1 ? "" : "s"}`.replace(/\s+/g, " ")}
            </p>
          </>}

          {loading && <div className="gsc-loading" aria-label="Loading services">
            {[0, 1, 2, 3].map(item => <div key={item} />)}
          </div>}

          {!loading && error && <div className="gsc-error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => setReloadKey(current => current + 1)}><RefreshCw aria-hidden="true" /> Try again</button>
          </div>}

          {!loading && !error && services.length > 0 && <ol className="gsc-list">
            {services.map((service, index) => {
              const serviceId = getServiceId(service, index);
              const startingPrice = getServiceStartingPrice(service);
              const options = getActiveOptions(service);
              return <li key={serviceId} id={serviceId} className="gsc-row">
                <span className="gsc-n" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <div className="gsc-main">
                  <h3 className="gsc-name">{service.name}</h3>
                  {service.category && <p className="gsc-category">{service.category}</p>}
                  {service.description && <p className="gsc-desc">{service.description}</p>}
                  {service.slug && service.slug !== serviceId && <span id={service.slug} className="gsc-anchor" aria-hidden="true" />}
                  <ServiceOptions options={options} />
                </div>
                <div className="gsc-price">
                  <p className="gsc-price__label">Starting price</p>
                  <p className="gsc-price__value">{startingPrice !== null ? formatStartingPrice(startingPrice) : "On request"}</p>
                  <ArrowLink to={service.isActive === false ? "/contact" : `/contact?service=${encodeURIComponent(service.name)}#contact-form`}>
                    {service.isActive === false ? "Discuss this service" : "Enquire"}<span className="gv-sr-only"> about {service.name}</span>
                  </ArrowLink>
                </div>
              </li>;
            })}
          </ol>}

          {!loading && !error && services.length === 0 && <p className="gsc-empty">
            {category ? "No services are published in this area yet." : "No services are published yet."}{" "}
            <Link to="/contact">Tell us what you need</Link>
            {category && <> or <Link to="/services?category=all#service-catalogue">see all services</Link></>}.
          </p>}
        </div>
      </section>}

      <ServicesFAQ />

      <ServicesCTA />
    </>
  );
};

export default Services;
