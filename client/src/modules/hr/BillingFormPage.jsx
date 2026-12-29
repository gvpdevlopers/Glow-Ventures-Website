import { useCallback } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, ExternalLink, Pencil } from "lucide-react";
import { CompactBand, SkeletonRows } from "../../components/dash";
import ModuleState from "../../components/dash/ModuleState";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { hasModule } from "../../utils/hubAccess";
import hrService from "./hrService";
import { useCopy } from "./editorHooks";
import { formatWhen } from "./editorUtils";

// HR > Billing form: the form as clients see it, built from the questions HR set,
// and the link to share. The questions and terms are changed under Edit form.

const WIDE = new Set(["textarea", "address"]);
const INPUT = { email: "email", phone: "tel", number: "text", date: "date" };
const PLACEHOLDER = { email: "name@company.com", phone: "Phone number", gstin_pan: "GSTIN or PAN", number: "0", address: "Street, city, state and PIN code" };

function PreviewField({ field }) {
  const id = `hr-preview-${field.id}`;
  const label = <label htmlFor={id} className="hr-label__text">{field.label}{field.required && <span className="hr-required" aria-hidden="true"> *</span>}</label>;
  const help = field.help ? <p className="hr-preview__help">{field.help}</p> : null;
  let control;
  if (field.type === "select") control = <select id={id} className="hr-control" defaultValue=""><option value="" disabled>Select {field.label.toLowerCase()}</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select>;
  else if (WIDE.has(field.type)) control = <textarea id={id} className="hr-control" rows={3} placeholder={PLACEHOLDER[field.type] || `Enter ${field.label.toLowerCase()}`} />;
  else control = <input id={id} className="hr-control" type={INPUT[field.type] || "text"} placeholder={PLACEHOLDER[field.type] || `Enter ${field.label.toLowerCase()}`} />;
  return <div className={`hr-preview__field${WIDE.has(field.type) ? " is-wide" : ""}`}>{label}{help}{control}</div>;
}

export default function BillingFormPage() {
  const { user } = useAuth();
  const canEdit = hasModule(user, "hr", "edit");
  const load = useCallback(() => hrService.getBillingForm(), []);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the billing form." });
  const [copied, copy] = useCopy();
  const link = `${window.location.origin}${data?.publicPath || "/billing-agreement"}`;
  const form = data?.form;

  return <div className="hr-page">
    <CompactBand start title="Billing form" line="Collect billing details in one place."
      actions={<>
        <a href={link} target="_blank" rel="noopener" className="hr-secondary"><ExternalLink size={16} aria-hidden="true" />Preview form<span className="sr-only"> (opens in a new tab)</span></a>
        {canEdit && <Link to="/m/hr/billing-form/edit" className="hr-primary"><Pencil size={16} aria-hidden="true" />Edit form</Link>}
      </>} />

    {error && !data && <ModuleState compact what="the billing form" detail={error} onRetry={() => reload()} />}

    <div className="hr-form-layout">
      <section className="hr-panel hr-preview" aria-labelledby="hr-preview-title">
        {loading && !data && <SkeletonRows rows={6} label="Loading the form" />}
        {form && <>
          <div className="hr-preview__intro">
            <p className="hr-preview__badge">What clients see</p>
            <h2 id="hr-preview-title">{form.title}</h2>
            {form.intro && <p>{form.intro}</p>}
          </div>
          <form className="hr-preview__fields" onSubmit={(event) => event.preventDefault()} aria-label="Billing form preview">
            {form.fields.map((field) => <PreviewField key={field.id} field={field} />)}
          </form>
          <div className="hr-preview__terms">
            <h3>Terms and declaration</h3>
            <p>Clients read {form.terms.length} {form.terms.length === 1 ? "term" : "terms"} and the declaration, then tick to accept before they send the form.</p>
          </div>
          <div className="hr-preview__actions">
            <a href={link} target="_blank" rel="noopener" className="hr-primary">Open the live form<span className="sr-only"> (opens in a new tab)</span></a>
            <p>This preview doesn't send anything. Clients send the form from its link.</p>
          </div>
        </>}
      </section>

      <aside className="hr-panel hr-form-side">
        <section aria-labelledby="hr-destination-title">
          <h2 id="hr-destination-title">Submission destination</h2>
          <p>Submitted billing details are collected in the HR workspace under <Link to="/m/hr/billing">Billing responses</Link>.</p>
        </section>
        <section aria-labelledby="hr-link-title">
          <h2 id="hr-link-title">Form link</h2>
          <p>Share this link with your team or the client's representative to submit billing details.</p>
          <div className="hr-copy-row">
            <input readOnly value={link} aria-label="Link to the billing form" onFocus={(event) => event.target.select()} className="hr-control" />
            <button type="button" className="hr-secondary" onClick={() => copy(link)}>{copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? "Copied" : "Copy link"}</button>
          </div>
        </section>
        {data?.updatedAt && <p className="hr-form-side__saved">Questions last saved {formatWhen(data.updatedAt)}{data.updatedBy ? ` by ${data.updatedBy}` : ""}.</p>}
      </aside>
    </div>
  </div>;
}
