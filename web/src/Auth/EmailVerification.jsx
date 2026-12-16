import { startTransition, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { useEmailVerification } from "@/hooks/useAuth.js";
import { emailSchema, validateSchema } from "@/utils/validation.js";

const LABEL_CLASS = "mb-1.5 block text-start text-sm font-medium text-foreground";

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

export function EmailVerification() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const verifySchema = useMemo(
    () =>
      z.object({
        email: emailSchema,
        code: z
          .string({ error: t("authCodeRequired", { defaultValue: "Verification code is required" }) })
          .trim()
          .min(1, t("authCodeRequired", { defaultValue: "Verification code is required" }))
          .min(6, t("authSixDigitCodeError", { defaultValue: "Enter the 6-digit code" })),
      }),
    [t]
  );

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
          <label className={LABEL_CLASS} htmlFor="verify-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="verify-email"
            name="email"
            data-label="verify-email"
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
          <label className={LABEL_CLASS} htmlFor="verify-code">
            {t("authVerificationCodeLabel", { defaultValue: "Verification code" })}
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
          variant="primary"
          size="lg"
          dataLabel="verify-submit"
          loading={isPending}
          loadingText={t("authVerifyingEmail", { defaultValue: "Verifying email..." })}
          className="w-full font-semibold"
        >
          {t("authVerifyTitle")}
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
          to="/email.resent.code"
          data-label="auth-go-resend-code"
          className="rounded-xs font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-blue-400"
        >
          {t("authResendTitle")}
        </Link>
      </div>
    </AuthLayout>
  );
}
