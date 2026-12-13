import { startTransition, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { OtpCodeInput } from "@/Components/UI/OtpCodeInput";
import { useResetPassword } from "@/hooks/useAuth.js";
import {
  emailSchema,
  passwordSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

const resetSchema = z
  .object({
    code: requiredString("Verification code").min(6, "Enter the 6-digit code"),
    email: emailSchema,
    password: passwordSchema,
    password_confirmation: requiredString("Password confirmation"),
  })
  .refine((vals) => vals.password === vals.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

const inputClass = (hasError) =>
  `w-full rounded-md border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function ResetPassword() {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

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
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reset-code">
            Verification code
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
          <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reset-email">
            {t("authEmailLabel")}
          </label>
          <input
            id="reset-email"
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reset-password">
              New password
            </label>
            <input
              id="reset-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearFieldError("password");
              }}
              className={inputClass(fieldErrors.password)}
              placeholder="Min. 6 characters"
            />
            <FieldError error={fieldErrors.password} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reset-password-confirm">
              Confirm password
            </label>
            <input
              id="reset-password-confirm"
              name="password_confirmation"
              type="password"
              autoComplete="new-password"
              value={passwordConfirmation}
              onChange={(e) => {
                setPasswordConfirmation(e.target.value);
                clearFieldError("password_confirmation");
              }}
              className={inputClass(fieldErrors.password_confirmation)}
              placeholder="Repeat password"
            />
            <FieldError error={fieldErrors.password_confirmation} />
          </div>
        </div>

        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Updating password..."
          className="w-full py-2.5 text-sm font-semibold"
        >
          Update password
        </ActionButton>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs">
        <Link to="/login" className="font-medium text-muted hover:text-foreground hover:underline">
          {t("login")}
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/forgot.password" className="font-medium text-primary hover:underline">
            {t("authResendTitle")}
          </Link>
          <Link to="/contact" className="text-muted hover:text-foreground hover:underline">
            {t("contact")}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
