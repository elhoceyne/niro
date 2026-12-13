import { startTransition, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { GoogleSignInButton } from "@/Auth/GoogleSignInButton";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useGoogleLogin, useLogin, useVerifyTokenGuard } from "@/hooks/useAuth.js";
import { emailSchema, requiredString, validateSchema } from "@/utils/validation.js";

const loginFormSchema = z.object({
  email: emailSchema,
  password: requiredString("Password"),
});

const INPUT_BASE =
  "w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const inputClass = (hasError) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function Login() {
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
    ? `Niro ${annex.charAt(0).toUpperCase()}${annex.slice(1)}`
    : "";

  return (
    <AuthLayout
      title="Sign in to Niro"
      subtitle="Access your classes, schedules, attendance, and academic records."
      branchLabel={branchLabel}
    >
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-elevated p-1">
        <Link
          to={annex ? `/login/${annex}` : "/login"}
          className="rounded-lg bg-surface py-2 text-center text-sm font-semibold text-foreground shadow-xs"
        >
          Sign in
        </Link>
        <Link
          to={annex ? `/register/${annex}` : "/register"}
          className="rounded-lg py-2 text-center text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          Create account
        </Link>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="login-email">
            Email address
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (clientErrors.email) {
                setClientErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            className={inputClass(fieldErrors.email)}
            placeholder="you@example.com"
          />
          <FieldError error={fieldErrors.email} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-sm font-medium text-foreground" htmlFor="login-password">
              Password
            </label>
            <Link
              to="/forgot.password"
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (clientErrors.password) {
                  setClientErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              className={`${inputClass(fieldErrors.password)} pe-10`}
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              <i className={`fa-solid ${showPassword ? "fa-eye-slash" : "fa-eye"} text-sm`} />
            </button>
          </div>
          <FieldError error={fieldErrors.password} />
        </div>

        <ActionButton
          type="submit"
          loading={isPending}
          disabled={isPending || isGooglePending}
          loadingText="Signing in..."
          className="w-full py-2.5 text-sm font-semibold"
        >
          Sign in
        </ActionButton>

        <GoogleSignInButton
          loading={isGooglePending}
          disabled={isPending || isGooglePending}
          onClick={() => signInWithGoogle({ location })}
        />
      </form>
    </AuthLayout>
  );
}
