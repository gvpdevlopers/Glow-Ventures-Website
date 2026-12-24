import { useEffect, useId, useState } from "react";
import { AlertCircle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import authService from "../services/authService";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { ButtonWithIcon } from "../components/ui/button-witn-icon";
import { infinityPaths, infinityViewBox } from "../assets/glow-infinity-paths";
import "../styles/public-fonts.css";
import "../styles/login.css";

// The website's home: the website and this sign-in page are served from the same domain.
const WEBSITE_URL = "/";
const INVALID = "This invite link is invalid or has expired. Ask your admin for a new one.";

const AcceptInvite = () => {
  useDocumentTitle("Accept your invite · Glow Hub");
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const markId = useId();

  const [state, setState] = useState(token ? "checking" : "invalid");
  const [name, setName] = useState("");
  const [minLength, setMinLength] = useState(8);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(token ? "" : INVALID);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    authService.checkInvite(token).then((data) => {
      if (cancelled) return;
      setName(data.name || "");
      setMinLength(data.minPasswordLength || 8);
      setState("ready");
    }).catch((failure) => {
      if (cancelled) return;
      setError(failure.response?.data?.message || INVALID);
      setState("invalid");
    });
    return () => { cancelled = true; };
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (password.length < minLength) return setError(`Use a password of at least ${minLength} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    try {
      setSaving(true);
      await authService.acceptInvite(token, password);
      setState("done");
    } catch (failure) {
      setError(failure.response?.data?.message || "Unable to set your password. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const firstName = name.trim().split(/\s+/)[0];

  return (
    <main className="gl-login">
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
          <p className="gl-login__lead">One login for every Glow Ventures tool you work with.</p>
        </div>

        <p className="gl-login__meta">Ahmedabad &amp; Palanpur · Since 2017</p>
      </aside>

      <section className="gl-login__panel" aria-labelledby="invite-title">
        <div className="gl-login__inner">
          <a href={WEBSITE_URL} className="gl-login__mobile-logo" aria-label="Glow Ventures website">
            <img src="/Logo.webp" alt="Glow Ventures" width="160" height="43" />
          </a>

          {state === "checking" && <header className="gl-login__head">
            <h1 id="invite-title">Checking your invite…</h1>
          </header>}

          {state === "invalid" && <>
            <header className="gl-login__head">
              <h1 id="invite-title">This link can't be used</h1>
              <p>{error || INVALID}</p>
            </header>
            <Link to="/login" className="gl-login__back"><ArrowLeft aria-hidden="true" />Go to login</Link>
          </>}

          {state === "done" && <>
            <header className="gl-login__head">
              <h1 id="invite-title">You're all set{firstName ? `, ${firstName}` : ""}</h1>
              <p>Your password is saved. Log in with your email or username and the new password.</p>
            </header>
            <ButtonWithIcon asChild fullWidth className="gl-login__submit"><Link to="/login">Log in</Link></ButtonWithIcon>
          </>}

          {state === "ready" && <>
            <header className="gl-login__head">
              <h1 id="invite-title">Welcome{firstName ? `, ${firstName}` : ""}</h1>
              <p>Choose a password to finish setting up your account.</p>
            </header>

            <form className="gl-login__form" onSubmit={handleSubmit} noValidate>
              <div className="gl-login__error" data-open={error ? "true" : "false"}>
                <div>
                  <p role="alert">{error && <><AlertCircle aria-hidden="true" />{error}</>}</p>
                </div>
              </div>

              <div className="gl-field">
                <label htmlFor="invite-password">New password</label>
                <div className="gl-field__control">
                  <input
                    id="invite-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={minLength}
                    aria-describedby="invite-password-hint"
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
                <p id="invite-password-hint" className="gl-field__hint">At least {minLength} characters.</p>
              </div>

              <div className="gl-field">
                <label htmlFor="invite-confirm">Type it again</label>
                <input
                  id="invite-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <ButtonWithIcon type="submit" fullWidth disabled={saving} aria-busy={saving || undefined} className="gl-login__submit">
                {saving ? "Saving…" : "Set password"}
              </ButtonWithIcon>
            </form>
          </>}
        </div>
      </section>
    </main>
  );
};

export default AcceptInvite;
