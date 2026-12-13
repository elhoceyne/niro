import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import ReactCodeInput from "react-code-input";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useEmailVerification } from "@/hooks/useAuth.js";
import { emailSchema, requiredString, validateSchema } from "@/utils/validation.js";

const verifySchema = z.object({
  email: emailSchema,
  code: requiredString("Verification code").min(6, "Enter the 6-digit code"),
});

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function EmailVerification() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } =
    useEmailVerification();

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors;
  const bannerError = clientErrorMessage || (!hasClientErrors ? serverError : "");

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateSchema(verifySchema, { email, code });
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientErrorMessage(validation.message);
      return;
    }

    setClientErrors({});
    setClientErrorMessage("");
    startTransition(() => {
      action(validation.data);
    });
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Enter your email address and the 6-digit verification code from your inbox."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="verify-email">
            Email address
          </label>
          <input
            id="verify-email"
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
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="verify-code">
            Verification code
          </label>
          <div dir="ltr" className="flex justify-center">
            <ReactCodeInput
              id="verify-code"
              type="text"
              value={code}
              fields={6}
              onChange={(val) => {
                setCode(val);
                if (clientErrors.code) {
                  setClientErrors((prev) => ({ ...prev, code: undefined }));
                }
              }}
              className="flex! w-full justify-between gap-2"
              inputStyle={{
                width: "44px",
                height: "46px",
                fontSize: "20px",
                fontWeight: 600,
                textAlign: "center",
                borderRadius: "12px",
                border: fieldErrors.code ? "1px solid var(--danger)" : "1px solid var(--border)",
                backgroundColor: "var(--canvas)",
                color: "var(--foreground)",
              }}
            />
          </div>
          <FieldError error={fieldErrors.code} />
        </div>

        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Verifying..."
          className="w-full py-2.5 text-sm font-semibold"
        >
          Verify email
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
        <Link to="/login" className="font-medium text-muted hover:text-foreground hover:underline">
          Back to sign in
        </Link>
        <Link to="/email.resent.code" className="font-medium text-primary hover:underline">
          Resend verification code
        </Link>
      </div>
    </AuthLayout>
  );
}
