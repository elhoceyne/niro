import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useForgotPassword } from "@/hooks/useAuth.js";
import { emailSchema, validateSchema } from "@/utils/validation.js";

const forgotSchema = z.object({
  email: emailSchema,
});

const inputClass = (hasError) =>
  `w-full rounded-md border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } = useForgotPassword();

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors;
  const bannerError = clientErrorMessage || (!hasClientErrors ? serverError : "");

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateSchema(forgotSchema, { email });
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

  return (
    <AuthLayout
      title={t("authForgotTitle")}
      subtitle={t("authForgotSub")}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="forgot-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="forgot-email"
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
          Send reset code
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
        <Link to="/login" className="font-medium text-muted hover:text-foreground hover:underline">
          {t("login")}
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/reset.password" className="font-medium text-primary hover:underline">
            {t("authResetTitle")}
          </Link>
          <Link to="/contact" className="text-muted hover:text-foreground hover:underline">
            {t("contact")}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
