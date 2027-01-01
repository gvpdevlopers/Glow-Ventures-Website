// New order: the first screen (pick services or a package) and the package list. Moved verbatim from NewOrder.jsx.
import { EmptyState, LoadProblem, PageHeader, SkeletonRows } from "../../components/dash";
import { ArrowLeft, ArrowRight, Check, ListChecks, Package, RefreshCw } from "lucide-react";

export const EntryOption = ({ icon: Icon, title, text, points = [], action, onClick, disabled = false, note }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="new-order-choice group">
    <span className="new-order-choice__icon" aria-hidden="true"><Icon size={20} strokeWidth={1.75} /></span>
    <span className="new-order-choice__title">{title}</span>
    <span className="new-order-choice__text">{text}</span>
    {points.length > 0 && <span className="new-order-choice__points">{points.map((point) => <span key={point}><Check size={15} aria-hidden="true" />{point}</span>)}</span>}
    {note ? <span className="new-order-choice__go">{note}</span>
      : <span className="new-order-choice__go">{action}<ArrowRight size={16} aria-hidden="true" className="new-order-choice__arrow" /></span>}
  </button>
);

// Shown only while packages are being checked, have failed to load, or exist: a client with no
// packages goes straight to services (NewOrder.jsx), and a failed check is never shown as "none".
export const PackageEntryChoice = ({ packagesState = "ready", packageCount = 0, onRetry, onCustom, onPackages }) => (
  <div className="new-order-start">
    <PageHeader title="New order" />
    <div className="new-order-start__head">
      <h2 className="new-order-start__title">How would you like to order?</h2>
      <p className="new-order-start__sub">Build your own order from our services, or start from a package. You review the price before you pay.</p>
    </div>
    <div className="new-order-start__options">
      <EntryOption icon={ListChecks} title="Pick services" text="Choose the services you need and set the details for each one." points={["Pick one service or several", "Add a brief and options to each", "Save a draft and finish later"]} action="Start with services" onClick={onCustom} />
      {packagesState === "error" ? <div className="new-order-choice new-order-choice--static" role="alert">
        <span className="new-order-choice__icon" aria-hidden="true"><Package size={20} strokeWidth={1.75} /></span>
        <span className="new-order-choice__title">Choose a package</span>
        <span className="new-order-choice__text">We couldn't check the packages set up for your account. Services are still available.</span>
        <span className="new-order-choice__go"><button type="button" className="dashboard-action dashboard-action--secondary" onClick={onRetry}><RefreshCw size={15} aria-hidden="true" />Try again</button></span>
      </div>
        : <EntryOption icon={Package} title="Choose a package" text="A ready-made set of services at one price." points={["Several services together", "One price for the whole set", "Packages set up for your account"]}
          action={packageCount === 1 ? "See 1 package" : `See ${packageCount} packages`} onClick={onPackages}
          disabled={packagesState === "loading"} note={packagesState === "loading" ? <span role="status">Checking packages for your account…</span> : null} />}
    </div>
  </div>
);

export const PackageCatalogue = ({ packages, loading, error, onRetry, onBack, onChoose, onCustom }) => (
  <div className="mx-auto w-full max-w-[1180px]">
    <button type="button" onClick={onBack} className="dash-back"><ArrowLeft size={15} aria-hidden="true" />New order</button>
    <PageHeader title="Packages" actions={<button type="button" onClick={onCustom} className="dashboard-action dashboard-action--secondary">Pick services instead</button>} />
    {loading && <SkeletonRows rows={3} label="Loading packages" />}
    {error && <LoadProblem title="Packages didn't load" reason={error} onRetry={onRetry} />}
    {!loading && !error && !packages.length && <EmptyState title="No packages yet" description="None are set up for your account." action={<button type="button" onClick={onCustom} className="dashboard-action dashboard-action--secondary">Pick services</button>} />}
    <div className="grid gap-4 md:grid-cols-2">{packages.map((item) => <article key={item._id} className="dash-section flex flex-col">
      <h2 className="text-base font-semibold text-zinc-900">{item.name}</h2>
      {item.description && <p className="mt-1 text-sm leading-6 text-zinc-500">{item.description}</p>}
      <ul className="mt-4 divide-y divide-zinc-100 text-sm text-zinc-700">{item.services.map((entry) => <li key={entry.serviceId} className="flex justify-between gap-3 py-2"><span>{entry.service?.name || "Service"}</span><span className="tabular-nums text-zinc-500">×{entry.quantity}</span></li>)}</ul>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5"><span className="text-lg font-semibold tabular-nums text-zinc-900">₹{Number(item.price || 0).toLocaleString("en-IN")}</span><button type="button" onClick={() => onChoose(item)} className="dashboard-action dashboard-action--primary">Choose</button></div>
    </article>)}</div>
  </div>
);
