import { startTransition, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { GoogleSignInButton } from "@/Auth/GoogleSignInButton";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useGoogleLogin, useLogin, useVerifyTokenGuard } from "@/hooks/useAuth.js";
import { emailSchema, requiredString, validateSchema } from "@/utils/validation.js";

const loginFormSchema = z.object({
  email: emailSchema,
  password: requiredString("Password"),
});

const INPUT_BASE =
  "w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const inputClass = (hasError) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

export function Login() {
  const { t } = useTranslation();
  const { annex } = useParams();
  const [location, setLocation] = useState("unknown");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } = useLogin();
  const { signInWithGoogle, isPending: isGooglePending, error: googleError } = useGoogleLogin();

  useVerifyTokenGuard();

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation(`${pos.coords.latitude},${pos.coords.longitude}`),
      () => setLocation("unknown")
    );
  }, []);

  const clearFieldError = (field) => {
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (clientErrorMessage) {
      setClientErrorMessage("");
    }
  };

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors;
  const bannerError = clientErrorMessage || (!hasClientErrors ? serverError || googleError : "");

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateSchema(loginFormSchema, { email, password });
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientErrorMessage(validation.message);
      return;
    }

    setClientErrors({});
    setClientErrorMessage("");
    startTransition(() => {
      action({
        email: validation.data.email,
        password: validation.data.password,
        location,
      });
    });
  };

  const branchLabel = annex
    ? t("authSchoolPortalBranch", {
        defaultValue: "School Portal — {{branch}}",
        branch: `${annex.charAt(0).toUpperCase()}${annex.slice(1)}`,
      })
    : "";

  return (
    <AuthLayout
      title={t("authSignInTitle")}
      subtitle={t("authSignInSub")}
      branchLabel={branchLabel}
    >
      {annex ? (
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1">
          <Link
            to={`/login/${annex}`}
            aria-current="page"
            data-label="auth-tab-login"
            className="rounded-full border border-md-outline-variant/60 bg-md-secondary-container py-2 text-center text-sm font-semibold text-md-on-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("login")}
          </Link>
          <Link
            to={`/register/${annex}`}
            data-label="auth-tab-register"
            className="rounded-full border border-transparent py-2 text-center text-sm font-medium text-muted transition-colors hover:bg-md-surface-high hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("register")}
          </Link>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="login-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="login-email"
            name="email"
            data-label="login-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError("email");
            }}
            className={inputClass(fieldErrors.email)}
            placeholder={t("authEmailPlaceholder", { defaultValue: "you@example.com" })}
          />
          <FieldError error={fieldErrors.email} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="block text-sm font-medium text-foreground" htmlFor="login-password">
              {t("authPasswordLabel")}
            </label>
            <Link
              to="/forgot.password"
              data-label="login-forgot-password"
              className="rounded-xs text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("authForgotLink")}
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              data-label="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError("password");
              }}
              className={`${inputClass(fieldErrors.password)} pe-11`}
              placeholder={t("authPasswordPlaceholder")}
            />
            <IconButton
              tone="neutral"
              size="sm"
              data-label="login-toggle-password"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t("authHidePassword") : t("authShowPassword")}
              aria-pressed={showPassword}
              className="absolute end-2 top-1/2 -translate-y-1/2"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </IconButton>
          </div>
          <FieldError error={fieldErrors.password} />
        </div>

        <ActionButton
          type="submit"
          size="lg"
          dataLabel="login-submit"
          loading={isPending}
          disabled={isPending || isGooglePending}
          loadingText={t("authSigningIn")}
          className="w-full font-semibold"
        >
          {t("login")}
        </ActionButton>

        <GoogleSignInButton
          loading={isGooglePending}
          disabled={isPending || isGooglePending}
          onClick={() => signInWithGoogle({ location })}
        />

        {!annex ? (
          <div className="space-y-1.5 border-t border-md-outline-variant pt-4 text-center text-xs text-muted">
            <p>
              {t("authSubscribingPrompt", { defaultValue: "Subscribing a school to Niro?" })}{" "}
              <Link
                to="/#niro-contact"
                data-label="login-request-school"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("authRequestSchoolSetup", { defaultValue: "Request school setup" })}
              </Link>
            </p>
            <p>
              {t("authInvitedPrompt", { defaultValue: "Invited by a school?" })}{" "}
              <Link
                to="/register"
                data-label="login-portal-register"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("authPortalRegistration", { defaultValue: "Portal registration" })}
              </Link>
            </p>
          </div>
        ) : null}
      </form>
    </AuthLayout>
  );
}
