import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Mail } from "lucide-react";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useResentVerification } from "@/hooks/useAuth.js";
import { emailSchema, validateSchema } from "@/utils/validation.js";

const resendSchema = z.object({
  email: emailSchema,
});

const LABEL_CLASS = "mb-1.5 block text-start text-sm font-medium text-foreground";

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

export function ResentEmailVerification() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } =
    useResentVerification();

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors;
  const bannerError = clientErrorMessage || (!hasClientErrors ? serverError : "");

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
      title={t("authResendTitle")}
      subtitle={t("authVerifySub")}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        {senderHint ? (
          <div className="flex items-center gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-start text-xs text-muted">
            <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-all font-medium text-foreground">
              {senderHint}
            </span>
          </div>
        ) : null}

        <div>
          <label className={LABEL_CLASS} htmlFor="resend-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="resend-email"
            name="email"
            data-label="resend-email"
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

        <ActionButton
          type="submit"
          variant="primary"
          size="lg"
          dataLabel="resend-submit"
          loading={isPending}
          loadingText={t("authSendingCode", { defaultValue: "Sending code..." })}
          className="w-full font-semibold"
        >
          {t("authSendVerificationCode", { defaultValue: "Send verification code" })}
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-md-outline-variant pt-4 text-xs">
        <Link
          to="/login"
          data-label="auth-back-to-login"
          className="inline-flex items-center justify-center gap-1.5 rounded-xs font-medium leading-none text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
          <span>{t("login")}</span>
        </Link>
        <Link
          to="/email.verify"
          data-label="auth-go-verify-email"
          className="rounded-xs font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-blue-400"
        >
          {t("authVerifyTitle")}
        </Link>
      </div>
    </AuthLayout>
  );
}
