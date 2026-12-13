import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { useEmailVerification } from "@/hooks/useAuth.js";
import { emailSchema, requiredString, validateSchema } from "@/utils/validation.js";

const verifySchema = z.object({
  email: emailSchema,
  code: requiredString("Verification code").min(6, "Enter the 6-digit code"),
});

const inputClass = (hasError) =>
  `w-full rounded-md border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function EmailVerification() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } =
    useEmailVerification();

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
      title={t("authVerifyTitle")}
      subtitle={t("authVerifySub")}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="verify-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="verify-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError("email");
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
          <OtpCodeInput
            id="verify-code"
            value={code}
            hasError={Boolean(fieldErrors.code)}
            onChange={(val) => {
              setCode(val);
              clearFieldError("code");
            }}
          />
          <FieldError error={fieldErrors.code} />
        </div>

        <ActionButton
          type="submit"
          loading={isPending}
          loadingText={t("authSigningIn")}
          className="w-full py-2.5 text-sm font-semibold"
        >
          {t("authVerifyTitle")}
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
        <Link to="/login" className="font-medium text-muted hover:text-foreground hover:underline">
          {t("login")}
        </Link>
        <Link to="/email.resent.code" className="font-medium text-primary hover:underline">
          {t("authResendTitle")}
        </Link>
      </div>
    </AuthLayout>
  );
}
