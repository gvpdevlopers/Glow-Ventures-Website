import ServiceAccessEditor from "../../components/ServiceAccessEditor";
import { defaultServiceAccess } from "../../utils/serviceAccess";
import FormFeedback from "../../components/FormFeedback";
import ModuleAccessEditor from "../../components/ModuleAccessEditor";
import InviteLinkBox from "../../components/InviteLinkBox";
import { useState } from "react";

import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";

import { useNavigate } from "react-router-dom";

import adminUserService from "../../services/adminUserService";

import CustomSelect from "../../components/CustomSelect";
import { BackLink, PageHeader } from "../../components/dash";
import { FieldError, FormSection } from "../../components/dash/form";
import { matchField, useFieldErrors } from "../../components/dash/formState";
import { toast } from "sonner";

const labelClass = "mb-2 block text-sm font-medium text-text-body";
const hintClass = "mt-1.5 text-xs leading-5 text-text-muted";
const inputClass = "w-full rounded-xl border border-border bg-surface-soft px-4 py-3.5 text-sm text-text-primary outline-none transition-colors duration-200 placeholder:text-text-subtle hover:border-border-strong hover:bg-white focus:border-zinc-400 focus:bg-white focus:ring-2 focus:ring-zinc-900/5";

const AdminCreateUser = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    username: "",
    password: "",
    role: "client",
    allowMonthEndPayment: false,
  });

  const [serviceAccess, setServiceAccess] = useState(defaultServiceAccess);
  // New staff start with day-to-day Content access, as before Glow Hub.
  const [modules, setModules] = useState([{ key: "content", level: "edit" }]);
  const [sendInvite, setSendInvite] = useState(false);
  const [created, setCreated] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { errors, formRef, fieldProps, showError, clearError, clearErrors } = useFieldErrors();

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "role" && value !== "client" ? { allowMonthEndPayment: false } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");
      clearErrors();

      const client = formData.role === "client";
      const response = await adminUserService.createUser({
        ...formData,
        ...(sendInvite ? { password: undefined, invite: true } : {}),
        ...(client ? { serviceAccess } : { modules: modules.filter((entry) => !(formData.role === "admin" && entry.key === "content")) }),
      });

      toast.success("User created successfully.");

      if (response.inviteLink) {
        setCreated({ name: response.user?.name, id: response.user?.id, link: response.inviteLink, expiresAt: response.inviteExpiresAt });
        return;
      }

      setTimeout(() => {
        navigate("/admin/users");
      }, 700);
    } catch (error) {
      const message = error.response?.data?.message || "Unable to create user.";
      // A message about one field goes under that field; anything else shows above the buttons.
      const field = matchField(message, { email: /email/i, username: /username/i, password: /password/i });
      if (field) showError(field, message);
      else { setError(message); toast.error(message); }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-(--page-read)">

      <BackLink to="/admin/users">Accounts</BackLink>
      <PageHeader title="Add user" />

      {/* =====================================================
          FORM
      ====================================================== */}

      {created ? (
        <section className="dash-section">
          <h2 className="text-lg font-medium text-text-primary">{created.name || "The account"} is ready</h2>
          <p className="mt-1 text-sm leading-6 text-text-muted">Send them the link below so they can set a password and log in.</p>
          <div className="mt-5"><InviteLinkBox link={created.link} expiresAt={created.expiresAt} /></div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            {created.id && <button type="button" onClick={() => navigate(`/admin/users/${created.id}`)}
              className="dashboard-action dashboard-action--secondary inline-flex items-center justify-center rounded-xl border border-border bg-white px-5 py-3 text-sm font-medium text-text-body transition hover:bg-surface-soft hover:text-text-primary">
              Open their profile
            </button>}
            <button type="button" onClick={() => navigate("/admin/users")}
              className="dashboard-action dashboard-action--primary inline-flex items-center justify-center rounded-xl bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800">
              Back to users
            </button>
          </div>
        </section>
      ) : (
      <form ref={formRef} onSubmit={handleSubmit} aria-busy={loading} className="dash-section">
        <FormSection title="Their details" description="Their name and email show on orders and in messages.">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className={labelClass}>Name</label>
              <input id="name" type="text" autoComplete="off" value={formData.name} onChange={handleChange} required
                data-error-missing="Enter their full name." placeholder="Full name" className={inputClass} {...fieldProps("name")} />
              <FieldError name="name" errors={errors} />
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>Email</label>
              <input id="email" type="email" autoComplete="off" value={formData.email} onChange={handleChange} required
                data-error-missing="Enter their email address." placeholder="name@example.com" className={inputClass} {...fieldProps("email")} />
              <FieldError name="email" errors={errors} />
            </div>
            <div>
              <label htmlFor="username" className={labelClass}>Username</label>
              <input id="username" type="text" autoComplete="off" value={formData.username} onChange={handleChange} required
                data-error-missing="Choose a username." placeholder="e.g. priya.nair" className={inputClass} {...fieldProps("username", "username-hint")} />
              <FieldError name="username" errors={errors} />
              {!errors.username && <p id="username-hint" className={hintClass}>They can sign in with this or their email.</p>}
            </div>
          </div>
        </FormSection>

        <FormSection title="Sign-in" description="Choose how they get their password.">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-soft p-4">
            <input type="checkbox" checked={sendInvite} onChange={(event) => { setSendInvite(event.target.checked); clearError("password"); }} disabled={loading} className="dash-check mt-0.5" />
            <span>
              <span className="block text-sm font-medium text-text-primary">Send an invite link instead of a password</span>
              <span className="mt-1 block text-xs leading-5 text-text-muted">You get a link to send them. They choose their own password. The link works once and lasts 7 days.</span>
            </span>
          </label>
          {!sendInvite && <div className="mt-5 sm:max-w-[calc(50%-0.625rem)]">
            <label htmlFor="password" className={labelClass}>Password</label>
            <div className="relative">
              <input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={formData.password} onChange={handleChange}
                required minLength={8} data-error-missing="Set a password, or send an invite link instead." placeholder="At least 8 characters"
                className={`${inputClass} pr-12`} {...fieldProps("password")} />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-3 flex items-center text-text-subtle transition hover:text-text-secondary">
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <FieldError name="password" errors={errors} />
          </div>}
        </FormSection>

        <FormSection title="Role and access" description={formData.role === "client"
          ? "Clients order services and see only their own work."
          : formData.role === "employee"
            ? "Staff open only the Glow Hub modules you tick below."
            : "Admins manage Content and people. Only an owner can create an admin."}>
          <div className="sm:max-w-[calc(50%-0.625rem)]">
            <CustomSelect label="Role" value={formData.role}
              onChange={(value) => handleChange({ target: { name: "role", value } })}
              options={[{ value: "client", label: "Client" }, { value: "employee", label: "Staff" }, { value: "admin", label: "Admin" }]} />
          </div>

          {formData.role !== "client" && <div className="mt-6"><ModuleAccessEditor role={formData.role} value={modules} onChange={setModules} disabled={loading} /></div>}

          {formData.role === "client" && <div className="mt-6"><ServiceAccessEditor value={serviceAccess} onChange={setServiceAccess} disabled={loading} /></div>}

          {formData.role === "client" && (
            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface-soft p-4">
              <input type="checkbox" checked={formData.allowMonthEndPayment}
                onChange={(event) => setFormData((current) => ({ ...current, allowMonthEndPayment: event.target.checked }))}
                disabled={loading} className="dash-check mt-0.5" />
              <span>
                <span className="block text-sm font-medium text-text-primary">Allow pay at month end</span>
                <span className="mt-1 block text-xs leading-5 text-text-muted">Payment is due at the end of the month.</span>
              </span>
            </label>
          )}
        </FormSection>

        <FormFeedback message={error} />

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-border pt-7 sm:flex-row sm:items-center sm:justify-end">
          <button type="button" onClick={() => navigate("/admin/users")} disabled={loading} className="dashboard-action dashboard-action--secondary">Cancel</button>
          <button type="submit" disabled={loading} className="dashboard-action dashboard-action--primary">
            {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
            {loading ? "Creating…" : sendInvite ? "Create and get link" : "Create user"}
          </button>
        </div>
      </form>
      )}
    </div>
  );
};

export default AdminCreateUser;