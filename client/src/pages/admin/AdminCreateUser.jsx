import ServiceAccessEditor from "../../components/ServiceAccessEditor";
import { defaultServiceAccess } from "../../utils/serviceAccess";
import FormFeedback from "../../components/FormFeedback";
import ModuleAccessEditor from "../../components/ModuleAccessEditor";
import InviteLinkBox from "../../components/InviteLinkBox";
import { useState } from "react";

import {
  Eye,
  EyeOff,
  UserPlus,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import adminUserService from "../../services/adminUserService";

import CustomSelect from "../../components/CustomSelect";
import { BackLink, PageHeader } from "../../components/dash";
import { toast } from "sonner";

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
      console.error("Create user error:", error);

      setError(
        error.response?.data?.message ||
          "Unable to create user."
      );
      toast.error(
        error.response?.data?.message || "Unable to create user.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1000px]">

      <BackLink to="/admin/users">Accounts</BackLink>
      <PageHeader title="Add user" />

      {/* =====================================================
          FORM
      ====================================================== */}

      {created ? (
        <section className="dash-section">
          <h2 className="text-lg font-medium text-zinc-900">{created.name || "The account"} is ready</h2>
          <p className="mt-1 text-sm leading-6 text-zinc-500">Send them the link below so they can set a password and log in.</p>
          <div className="mt-5"><InviteLinkBox link={created.link} expiresAt={created.expiresAt} /></div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            {created.id && <button type="button" onClick={() => navigate(`/admin/users/${created.id}`)}
              className="dashboard-action dashboard-action--secondary inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-5 py-3 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900">
              Open their profile
            </button>}
            <button type="button" onClick={() => navigate("/admin/users")}
              className="dashboard-action dashboard-action--primary inline-flex items-center justify-center rounded-xl bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800">
              Back to users
            </button>
          </div>
        </section>
      ) : (
      <form
        onSubmit={handleSubmit}
        aria-busy={loading}
        className="dash-section"
      >

        <div className="relative">

          {/* =================================================
              FIELDS
          ================================================== */}

          <div className="grid gap-5 sm:grid-cols-2">

            {/* Name */}

            <div>
              <label
                htmlFor="name"
                className="
                  mb-2.5
                  block
                  text-sm
                  font-medium
                  text-zinc-600
                "
              >
                Name
              </label>

              <input
                id="name"
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Full name"
                className="
                  w-full
                  rounded-xl
                  border border-zinc-200
                  bg-zinc-50
                  px-4
                  py-3.5
                  text-sm
                  text-zinc-900
                  outline-none
                  transition-all
                  duration-200
                  placeholder:text-zinc-400
                  hover:border-zinc-300
                  hover:bg-white
                  focus:border-zinc-400
                  focus:bg-white
                  focus:ring-2
                  focus:ring-zinc-900/5
                "
              />
            </div>

            {/* Email */}

            <div>
              <label
                htmlFor="email"
                className="
                  mb-2.5
                  block
                  text-sm
                  font-medium
                  text-zinc-600
                "
              >
                Email
              </label>

              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="user@example.com"
                className="
                  w-full
                  rounded-xl
                  border border-zinc-200
                  bg-zinc-50
                  px-4
                  py-3.5
                  text-sm
                  text-zinc-900
                  outline-none
                  transition-all
                  duration-200
                  placeholder:text-zinc-400
                  hover:border-zinc-300
                  hover:bg-white
                  focus:border-zinc-400
                  focus:bg-white
                  focus:ring-2
                  focus:ring-zinc-900/5
                "
              />
            </div>

            {/* Username */}

            <div>
              <label
                htmlFor="username"
                className="
                  mb-2.5
                  block
                  text-sm
                  font-medium
                  text-zinc-600
                "
              >
                Username
              </label>

              <input
                id="username"
                type="text"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
                placeholder="username"
                className="
                  w-full
                  rounded-xl
                  border border-zinc-200
                  bg-zinc-50
                  px-4
                  py-3.5
                  text-sm
                  text-zinc-900
                  outline-none
                  transition-all
                  duration-200
                  placeholder:text-zinc-400
                  hover:border-zinc-300
                  hover:bg-white
                  focus:border-zinc-400
                  focus:bg-white
                  focus:ring-2
                  focus:ring-zinc-900/5
                "
              />
            </div>

            {/* Password */}

            <div>
              <label
                htmlFor="password"
                className="
                  mb-2.5
                  block
                  text-sm
                  font-medium
                  text-zinc-600
                "
              >
                Password
              </label>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required={!sendInvite}
                  disabled={sendInvite}
                  minLength={6}
                  placeholder={sendInvite ? "They will set their own" : "Minimum 6 characters"}
                  className="
                    w-full
                    rounded-xl
                    border border-zinc-200
                    bg-zinc-50
                    px-4
                    py-3.5
                    pr-12
                    text-sm
                    text-zinc-900
                    outline-none
                    transition-all
                    duration-200
                    placeholder:text-zinc-400
                    hover:border-zinc-300
                    hover:bg-white
                    focus:border-zinc-400
                    focus:bg-white
                    focus:ring-2
                    focus:ring-zinc-900/5
                    disabled:cursor-not-allowed
                    disabled:opacity-60
                  "
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-3 flex items-center text-zinc-400 transition hover:text-zinc-700"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Role */}

            <div className="sm:col-span-2">

              <label
                className="
                  mb-2.5
                  block
                  text-sm
                  font-medium
                  text-zinc-600
                "
              >
                Role
              </label>

              <CustomSelect aria-label="User role"
                value={formData.role}
                onChange={(value) =>
                  handleChange({
                    target: {
                      name: "role",
                      value,
                    },
                  })
                }
                options={[
                  {
                    value: "client",
                    label: "Client",
                  },
                  {
                    value: "employee",
                    label: "Staff",
                  },
                  {
                    value: "admin",
                    label: "Admin",
                  },
                ]}
              />

              <p className="mt-2 text-xs leading-5 text-zinc-400">
                {formData.role === "client"
                  ? "Clients order services and see only their own work."
                  : formData.role === "employee"
                    ? "Staff open only the Glow Hub modules you tick below."
                    : "Admins manage Content and people. Only an owner can create an admin."}
              </p>
            </div>
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
            <input
              type="checkbox"
              checked={sendInvite}
              onChange={(event) => setSendInvite(event.target.checked)}
              disabled={loading}
              className="mt-0.5 h-4 w-4 accent-zinc-900"
            />
            <span>
              <span className="block text-sm font-medium text-zinc-900">Send an invite link instead of a password</span>
              <span className="mt-1 block text-xs leading-5 text-zinc-500">You get a link to send them. They choose their own password. The link works once and lasts 7 days.</span>
            </span>
          </label>

          {formData.role !== "client" && <div className="mt-6"><ModuleAccessEditor role={formData.role} value={modules} onChange={setModules} disabled={loading} /></div>}

          {formData.role === "client" && <div className="mt-6"><ServiceAccessEditor value={serviceAccess} onChange={setServiceAccess} disabled={loading} /></div>}

          {formData.role === "client" && (
            <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <input
                type="checkbox"
                checked={formData.allowMonthEndPayment}
                onChange={(event) => setFormData((current) => ({ ...current, allowMonthEndPayment: event.target.checked }))}
                disabled={loading}
                className="mt-0.5 h-4 w-4 accent-zinc-900"
              />
              <span>
                <span className="block text-sm font-medium text-zinc-900">Allow pay at month end</span>
                <span className="mt-1 block text-xs leading-5 text-zinc-500">Payment is due at the end of the month.</span>
              </span>
            </label>
          )}

          {/* =================================================
              MESSAGES
          ================================================== */}

          <FormFeedback message={error} />

          {/* =================================================
              SUBMIT
          ================================================== */}

          <div
            className="
              mt-8
              flex
              flex-col-reverse
              gap-3
              border-t
              border-zinc-200
              pt-7
              sm:flex-row
              sm:items-center
              sm:justify-end
            "
          >
            <button
              type="button"
              onClick={() => navigate("/admin/users")}
              disabled={loading}
              className="dashboard-action dashboard-action--secondary
                inline-flex
                items-center
                justify-center
                rounded-xl
                border border-zinc-200
                bg-white
                px-5
                py-3
                text-sm
                font-medium
                text-zinc-600
                transition-all
                duration-200
                hover:border-zinc-300
                hover:bg-zinc-50
                hover:text-zinc-900
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="dashboard-action dashboard-action--primary
                group
                inline-flex
                items-center
                justify-center
                gap-2
                rounded-xl
                bg-zinc-900
                px-5
                py-3
                text-sm
                font-medium
                text-white
                transition-all
                duration-200
                hover:bg-zinc-800
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              <UserPlus
                size={17}
                className="
                  transition-transform
                  duration-200
                  group-hover:scale-105
                "
              />

              {loading ? "Creating..." : "Create User"}
            </button>
          </div>
        </div>
      </form>
      )}
    </div>
  );
};

export default AdminCreateUser;