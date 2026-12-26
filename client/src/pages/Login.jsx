import { useId, useState } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/authSessionContext";
import { homePathFor } from "../utils/hubAccess";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { ButtonWithIcon } from "../components/ui/button-witn-icon";
import { infinityPaths, infinityViewBox } from "../assets/glow-infinity-paths";
import "../styles/public-fonts.css";
import "../styles/login.css";

// The website's home: the website and this sign-in page are served from the same domain.
const WEBSITE_URL = "/";

const Login = () => {
  useDocumentTitle("Log in · Glow Ventures");
  const navigate = useNavigate();
  const { login, user, loading: checkingSession } = useAuth();
  const markId = useId();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!identifier.trim() || !password) {
      setError("Please enter your username/email and password.");
      return;
    }

    try {
      setLoading(true);

      const data = await login(identifier.trim(), password);

      navigate(homePathFor(data.user), { replace: true });
    } catch (error) {
      const message =
        error.response?.data?.message || "Unable to login. Please try again.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  // Already signed in: go straight to your own home instead of the form.
  if (!checkingSession && user && !loading) return <Navigate to={homePathFor(user)} replace />;

  return (
    <main className="gl-login">
      {/* Brand side: the real Glow mark, the brand line and nothing else. */}
      <aside className="gl-login__brand" aria-label="Glow Ventures">
        <svg className="gl-login__mark" viewBox={infinityViewBox} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`gl-mark-${markId}`} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#fff" stopOpacity=".11" />
              <stop offset="1" stopColor="#fff" stopOpacity=".03" />
            </linearGradient>
          </defs>
          <path d={infinityPaths.join(" ")} fill={`url(#gl-mark-${markId})`} fillRule="evenodd" />
        </svg>

        <a href={WEBSITE_URL} className="gl-login__logo" aria-label="Glow Ventures website">
          <img src="/Logo.webp" alt="Glow Ventures" width="200" height="54" />
        </a>

        <div className="gl-login__statement">
          <p className="gl-login__line">
            Good ideas.
            <br />
            <span>Made to move.</span>
          </p>
          <p className="gl-login__lead">
            Your client workspace for services, orders and progress, kept in one place.
          </p>
        </div>

        <p className="gl-login__meta">Ahmedabad &amp; Palanpur · Since 2017</p>
      </aside>

      {/* Form side */}
      <section className="gl-login__panel" aria-labelledby="login-title">
        <div className="gl-login__inner">
          <a href={WEBSITE_URL} className="gl-login__mobile-logo" aria-label="Glow Ventures website">
            <img src="/Logo.webp" alt="Glow Ventures" width="160" height="43" />
          </a>

          <header className="gl-login__head">
            <h1 id="login-title">Log in to your workspace</h1>
          </header>

          <form className="gl-login__form" onSubmit={handleSubmit} noValidate>
            {/* The error area is always in the layout and opens smoothly, so the form never jumps. */}
            <div className="gl-login__error" data-open={error ? "true" : "false"}>
              <div>
                <p role="alert">
                  {error && <><AlertCircle aria-hidden="true" />{error}</>}
                </p>
              </div>
            </div>

            <div className="gl-field">
              <label htmlFor="login-identifier">Email or username</label>
              <input
                id="login-identifier"
                type="text"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                aria-invalid={Boolean(error) && !identifier.trim() ? true : undefined}
              />
            </div>

            <div className="gl-field">
              <label htmlFor="login-password">Password</label>
              <div className="gl-field__control">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  aria-invalid={Boolean(error) && !password ? true : undefined}
                />
                <button
                  type="button"
                  className="gl-field__toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  <span className="gl-field__icon" data-active={!showPassword}><Eye aria-hidden="true" /></span>
                  <span className="gl-field__icon" data-active={showPassword}><EyeOff aria-hidden="true" /></span>
                </button>
              </div>
            </div>

            <ButtonWithIcon type="submit" fullWidth disabled={loading} aria-busy={loading || undefined} className="gl-login__submit">
              {loading ? "Logging in…" : "Log in"}
            </ButtonWithIcon>
          </form>

          <a href={WEBSITE_URL} className="gl-login__back">
            <ArrowLeft aria-hidden="true" />
            Back to website
          </a>
        </div>
      </section>
    </main>
  );
};

export default Login;
