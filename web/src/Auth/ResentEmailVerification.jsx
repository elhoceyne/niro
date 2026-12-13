import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useResentVerification } from "@/hooks/useAuth.js";
import { emailSchema, validateSchema } from "@/utils/validation.js";

const resendSchema = z.object({
  email: emailSchema,
});

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function ResentEmailVerification() {
  const [email, setEmail] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } =
    useResentVerification();

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors;
  const bannerError = clientErrorMessage || (!hasClientErrors ? serverError : "");

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateSchema(resendSchema, { email });
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientErrorMessage(validation.message);
      return;
    }

    setClientErrors({});
    setClientErrorMessage("");
    startTransition(() => {
      action({ email: validation.data.email });
    });
  };

  const senderHint = import.meta.env.VITE_EMAIL;

  return (
    <AuthLayout
      title="Resend verification code"
      subtitle={
        senderHint
          ? `Enter your email address to receive a new verification code from ${senderHint}.`
          : "Enter your email address to receive a new 6-digit verification code."
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="resend-email">
            Email address
          </label>
          <input
            id="resend-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (clientErrors.email) {
                setClientErrors({});
                setClientErrorMessage("");
              }
            }}
            className={inputClass(fieldErrors.email)}
            placeholder="you@example.com"
          />
          <FieldError error={fieldErrors.email} />
        </div>

        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Sending code..."
          className="w-full py-2.5 text-sm font-semibold"
        >
          Send verification code
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
        <Link to="/login" className="font-medium text-muted hover:text-foreground hover:underline">
          Back to sign in
        </Link>
        <Link to="/email.verify" className="font-medium text-primary hover:underline">
          Already have a code? Verify now
        </Link>
      </div>
    </AuthLayout>
  );
}
