import { startTransition, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { useResetPassword } from "@/hooks/useAuth.js";
import {
  emailSchema,
  passwordSchema,
  validateSchema,
} from "@/utils/validation.js";

const LABEL_CLASS = "mb-1.5 block text-start text-sm font-medium text-foreground";

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

export function ResetPassword() {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const resetSchema = useMemo(
    () =>
      z
        .object({
          code: z
            .string({ error: t("authCodeRequired", { defaultValue: "Verification code is required" }) })
            .trim()
            .min(1, t("authCodeRequired", { defaultValue: "Verification code is required" }))
            .min(6, t("authSixDigitCodeError", { defaultValue: "Enter the 6-digit code" })),
          email: emailSchema,
          password: passwordSchema,
          password_confirmation: z
            .string({ error: t("authConfirmPasswordRequired", { defaultValue: "Password confirmation is required" }) })
            .trim()
            .min(1, t("authConfirmPasswordRequired", { defaultValue: "Password confirmation is required" })),
        })
        .refine((vals) => vals.password === vals.password_confirmation, {
          path: ["password_confirmation"],
          message: t("authPasswordsMismatch", { defaultValue: "Passwords do not match" }),
        }),
    [t]
  );

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } = useResetPassword();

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
    if (clientErrorMessage) setClientErrorMessage("");
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateSchema(resetSchema, {
      code,
      email,
      password,
      password_confirmation: passwordConfirmation,
    });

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
      title={t("authResetTitle")}
      subtitle={t("authResetSub")}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        <div>
          <label className={LABEL_CLASS} htmlFor="reset-code">
            {t("authVerificationCodeLabel", { defaultValue: "Verification code" })}
          </label>
          <OtpCodeInput
            id="reset-code"
            value={code}
            hasError={Boolean(fieldErrors.code)}
            onChange={(val) => {
              setCode(val);
              clearFieldError("code");
            }}
          />
          <FieldError error={fieldErrors.code} />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="reset-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="reset-email"
            name="email"
            data-label="reset-email"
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
          <label className={LABEL_CLASS} htmlFor="reset-password">
            {t("authNewPasswordLabel", { defaultValue: "New password" })}
          </label>
          <div className="relative">
            <input
              id="reset-password"
              name="password"
              data-label="reset-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError("password");
              }}
              className={`${inputClass(fieldErrors.password)} pe-11`}
              placeholder={t("authPasswordMinPlaceholder")}
            />
            <IconButton
              tone="neutral"
              size="sm"
              data-label="reset-toggle-password"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? t("authHidePassword") : t("authShowPassword")}
              aria-pressed={showPassword}
              className="absolute end-2 top-1/2 -translate-y-1/2"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </IconButton>
          </div>
          <FieldError error={fieldErrors.password} />
        </div>

        <div>
          <label className={LABEL_CLASS} htmlFor="reset-password-confirm">
            {t("authConfirmPassword")}
          </label>
          <input
            id="reset-password-confirm"
            name="password_confirmation"
            data-label="reset-password-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            aria-invalid={Boolean(fieldErrors.password_confirmation) || undefined}
            value={passwordConfirmation}
            onChange={(e) => {
              setPasswordConfirmation(e.target.value);
              clearFieldError("password_confirmation");
            }}
            className={inputClass(fieldErrors.password_confirmation)}
            placeholder={t("authReenterPasswordPlaceholder")}
          />
          <FieldError error={fieldErrors.password_confirmation} />
        </div>

        <ActionButton
          type="submit"
          variant="primary"
          size="lg"
          dataLabel="reset-submit"
          loading={isPending}
          loadingText={t("authUpdatingPassword", { defaultValue: "Updating password..." })}
          className="w-full font-semibold"
        >
          {t("authUpdatePassword", { defaultValue: "Update password" })}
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
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/forgot.password"
            data-label="auth-go-forgot-password"
            className="rounded-xs font-medium text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:text-blue-400"
          >
            {t("authResendTitle")}
          </Link>
          <Link
            to="/contact"
            data-label="auth-go-contact"
            className="rounded-xs font-medium text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("contact")}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
