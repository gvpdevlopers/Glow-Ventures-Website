// New order: the first screen (pick services or a package) and the package list. Moved verbatim from NewOrder.jsx.
import { EmptyState, PageHeader, SkeletonRows } from "../../components/dash";
import { ArrowLeft, ArrowRight } from "lucide-react";

export const EntryOption = ({ title, text, onClick }) => (
  <button type="button" onClick={onClick} className="new-order-choice group">
    <span className="min-w-0 flex-1">
      <span className="block text-base font-semibold text-zinc-900">{title}</span>
      <span className="mt-1 block text-sm leading-6 text-zinc-500">{text}</span>
    </span>
    <ArrowRight size={18} aria-hidden="true" className="new-order-choice__arrow shrink-0 text-zinc-400" />
  </button>
);

export const PackageEntryChoice = ({ onCustom, onPackages }) => (
  <div className="mx-auto w-full max-w-[760px]">
    <PageHeader title="New order" />
    <div className="grid gap-3 sm:grid-cols-2">
      <EntryOption title="Pick services" text="Choose the services you need and fill in the details." onClick={onCustom} />
      <EntryOption title="Choose a package" text="A ready-made set of services at one price." onClick={onPackages} />
    </div>
  </div>
);

export const PackageCatalogue = ({ packages, loading, error, onBack, onChoose, onCustom }) => (
  <div className="mx-auto w-full max-w-[1180px]">
    <button type="button" onClick={onBack} className="dash-back"><ArrowLeft size={15} aria-hidden="true" />New order</button>
    <PageHeader title="Packages" actions={<button type="button" onClick={onCustom} className="dashboard-action dashboard-action--secondary">Pick services instead</button>} />
    {loading && <SkeletonRows rows={3} label="Loading packages" />}
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    {!loading && !error && !packages.length && <EmptyState title="No packages yet" description="None are set up for your account." action={<button type="button" onClick={onCustom} className="dashboard-action dashboard-action--secondary">Pick services</button>} />}
    <div className="grid gap-4 md:grid-cols-2">{packages.map((item) => <article key={item._id} className="dash-section flex flex-col">
      <h2 className="text-base font-semibold text-zinc-900">{item.name}</h2>
      {item.description && <p className="mt-1 text-sm leading-6 text-zinc-500">{item.description}</p>}
      <ul className="mt-4 divide-y divide-zinc-100 text-sm text-zinc-700">{item.services.map((entry) => <li key={entry.serviceId} className="flex justify-between gap-3 py-2"><span>{entry.service?.name || "Service"}</span><span className="tabular-nums text-zinc-500">×{entry.quantity}</span></li>)}</ul>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5"><span className="text-lg font-semibold tabular-nums text-zinc-900">₹{Number(item.price || 0).toLocaleString("en-IN")}</span><button type="button" onClick={() => onChoose(item)} className="dashboard-action dashboard-action--primary">Choose</button></div>
    </article>)}</div>
  </div>
);
