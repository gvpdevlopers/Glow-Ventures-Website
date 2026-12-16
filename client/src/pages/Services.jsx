import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, RefreshCw } from "lucide-react";

import serviceService from "../services/serviceService";
import ServicesTogether from "../components/public/services/ServicesTogether";
import ServiceAreas from "../components/public/services/ServiceAreas";
import ServicesHero from "../components/public/services/ServicesHero";
import CapabilityTicker from "../components/public/motion/CapabilityTicker";
import { catalogueGroups, getCatalogueGroup, resolveCatalogueCategory } from "../components/public/services/serviceCatalogue";
import ServicesCTA from "../components/public/services/ServicesCTA";
import Section from "../components/public/Section";
import Reveal from "../components/public/Reveal";
import Stagger, { StaggerItem } from "../components/public/Stagger";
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
  if (!options.length) {
    return null;
  }

  return (
    <details className="group/options mt-5 text-left">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-2 border-b border-zinc-300 py-2 text-sm font-medium text-zinc-700 outline-none transition-colors hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-zinc-500">
        Explore available options
        <span
          className="transition-transform group-open/options:rotate-45"
          aria-hidden="true"
        >
          +
        </span>
      </summary>
      <ul className="mt-4 grid max-w-2xl gap-x-8 gap-y-2 border-l border-zinc-300 pl-4 sm:grid-cols-2">
        {options.map((option, index) => (
          <li
            key={option._id || `${option.name}-${index}`}
            className="flex min-w-0 items-baseline justify-between gap-3 py-1 text-sm"
          >
            <span className="min-w-0 break-words text-zinc-700">{option.name}</span>
            {Number.isFinite(Number(option.price)) && (
              <span className="shrink-0 text-xs text-zinc-500">
                {formatStartingPrice(Number(option.price))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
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

  const visibleServices = services;

  return (
    <>
      <ServicesHero />
      <ServiceAreas />
      <section className="gx-ticker-band" aria-label="Capabilities"><CapabilityTicker /></section>
      <ServicesTogether />
      {requestedCategory && <>
      {!loading && !error && <nav aria-label="Filter services by capability" className="mx-auto flex max-w-6xl flex-wrap gap-3 px-6 pt-8">
        {[{ key: null, name: "All services", count: allServices.length }, ...availableGroups].map(group => <Link
          key={group.key || "all"} to={group.key ? `/services?category=${group.key}` : "/services"}
          aria-current={category === group.key ? "page" : undefined}
          className="gv-chip">
          {group.name}<span className="text-xs opacity-70">{group.count}</span>
        </Link>)}
      </nav>}
      {!loading && !error && <p role="status" className="mx-auto max-w-6xl px-6 pt-5 text-sm text-zinc-600">
        {requestedCategory && !category ? "That category is unavailable. Showing all services." : `Showing ${services.length} ${categoryNames[category] || "available"} service${services.length === 1 ? "" : "s"}.`}
      </p>}

      <Section id="service-catalogue" className="bg-white !pt-16 !pb-10 sm:!pt-24 sm:!pb-14 lg:!pt-32">
        <Reveal className="mx-auto max-w-4xl text-center"><h2 className="text-3xl font-semibold tracking-tight text-zinc-950">Available services</h2><p className="mt-4 text-sm leading-7 text-zinc-600">Browse published services and options, or contact us to discuss a different scope.</p></Reveal>

        {loading && (
          <div
            className="mx-auto mt-16 max-w-6xl border-t border-zinc-200"
            aria-label="Loading services"
          >
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-36 animate-pulse border-b border-zinc-200 bg-zinc-50/50"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div
            className="mx-auto mt-12 max-w-xl border-y border-red-200 py-6"
            role="alert"
          >
            <p className="text-sm text-red-800">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((current) => current + 1)}
              className="button-action button-action--ghost mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-zinc-900 underline underline-offset-4"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {!loading && !error && services.length > 0 && (
          <div className="mx-auto mt-14 max-w-6xl sm:mt-20">
            <nav
              aria-label="Browse services"
              className="flex flex-wrap gap-x-5 gap-y-3 border-y border-zinc-200 py-4"
            >
              {visibleServices.map((service, index) => (
                <a
                  key={getServiceId(service, index)}
                  href={`#${getServiceId(service, index)}`}
                  className="public-service-nav-link inline-flex min-h-10 max-w-full items-baseline gap-2 text-xs font-medium text-zinc-500 transition-colors duration-300 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-500"
                >
                  <span className="text-[10px] font-semibold tracking-[0.12em] text-zinc-400">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 break-words">{service.name}</span>
                </a>
              ))}
            </nav>

            <Stagger className="mt-16">
              {services.map((service, index) => {
                const serviceId = getServiceId(service, index);
                const startingPrice = getServiceStartingPrice(service);
                const options = getActiveOptions(service);

                return (
                  <StaggerItem key={serviceId}>
                    <article
                      id={serviceId}
                      className="public-service-row relative scroll-mt-24 border-b border-zinc-200 py-7 transition-colors duration-500 sm:py-9"
                    >
                      <div className="grid min-w-0 gap-5 sm:grid-cols-[52px_minmax(0,1fr)_minmax(155px,0.38fr)] sm:items-start sm:gap-6 lg:grid-cols-[72px_minmax(0,1fr)_minmax(190px,0.42fr)] lg:gap-8">
                        <p className="pt-1 text-[10px] font-semibold tracking-[0.18em] text-zinc-400 sm:text-xs">
                          {String(index + 1).padStart(2, "0")}
                        </p>
                        <div className="min-w-0">
                          <h3 className="public-service-row__title break-words text-2xl font-medium leading-tight tracking-[-0.05em] text-zinc-950 sm:text-3xl lg:text-4xl">
                            {service.name}
                          </h3>
                          {service.category && (
                            <p className="mt-2 text-xs font-medium text-zinc-500 sm:text-sm">
                              {service.category}
                            </p>
                          )}
                        </div>
                        <div className="sm:pt-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-zinc-400">
                            Investment
                          </p>
                          <p className="public-service-row__price mt-2 text-sm font-medium text-zinc-900 sm:text-base">
                            {startingPrice !== null
                              ? `Starting from ${formatStartingPrice(startingPrice)}`
                              : "Custom pricing"}
                          </p>
                          {service.isActive === false ? <Link to="/contact" className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">Discuss this service</Link> : <Link
                            to={`/contact?service=${encodeURIComponent(service.name)}#contact-form`}
                            className="group mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-zinc-800 transition-colors duration-300 hover:text-zinc-500"
                          >
                            Enquire about this service
                            <ArrowUpRight
                              size={15}
                              className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                              aria-hidden="true"
                            />
                          </Link>}
                        </div>
                      </div>
                      <div className="sm:ml-[76px] lg:ml-[104px]">
                        {service.description && <p className="mt-4 max-w-2xl whitespace-pre-line break-words text-sm leading-7 text-zinc-600 sm:text-base">{service.description}</p>}
                        {service.slug && service.slug !== serviceId && <span id={service.slug} className="block scroll-mt-24" aria-hidden="true" />}
                        <ServiceOptions options={options} />
                      </div>
                    </article>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </div>
        )}

        {!loading && !error && services.length === 0 && (
          <p className="mt-12 text-center text-sm text-zinc-500">
            {category ? "No services are currently published in this area." : "No services are currently published."}{" "}
            <Link to="/contact" className="font-medium underline underline-offset-4">Discuss your project with our team</Link>
            {category && <> or <Link to="/services" className="font-medium underline underline-offset-4">view all services</Link></>}.
          </p>
        )}
      </Section>

      </>}

      <ServicesFAQ />

      <ServicesCTA />
    </>
  );
};

export default Services;
