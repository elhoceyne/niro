import { startTransition, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Building2, Check, Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import api from "@/config/axios.js";
import { fetchPublicSchool } from "@/services/schools.js";
import { AuthLayout } from "@/Auth/AuthLayout";
import { GoogleSignInButton } from "@/Auth/GoogleSignInButton";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useGoogleLogin, useLevels, useRegister } from "@/hooks/useAuth.js";
import {
  dateSchema,
  emailSchema,
  passwordSchema,
  phoneSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

const step1Schema = z
  .object({
    role: z.enum(["student", "supervisor"]),
    level_id: z.string().optional(),
    firstname: requiredString("First name"),
    lastname: requiredString("Last name"),
    phone_numbers: phoneSchema,
    gender: z.enum(["male", "female"]),
    birthdate: dateSchema("Birthdate"),
    birthplace: requiredString("Birthplace"),
  })
  .superRefine((vals, ctx) => {
    if (vals.role === "student" && !String(vals.level_id || "").trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["level_id"],
        message: "Select your academic level",
      });
    }
  });

const step2Schema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    password_confirmation: requiredString("Password confirmation"),
  })
  .refine((vals) => vals.password === vals.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

const INPUT_BASE =
  "h-10 w-full rounded-xl border bg-md-surface-lowest px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const LABEL_BASE = "mb-1.5 block text-xs font-medium text-foreground";

const inputClass = (hasError) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

function resolveInitialRole(roleParam) {
  const normalized = String(roleParam || "").trim().toLowerCase();
  return normalized === "supervisor" || normalized === "parent" ? "supervisor" : "student";
}

function formatSlugLabel(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

export function Register() {
  const { t } = useTranslation();
  const { annex } = useParams();
  const [searchParams] = useSearchParams();
  const schoolSlug = (searchParams.get("school") || "").trim();
  const roleParam = (searchParams.get("role") || "").trim().toLowerCase();

  const [step, setStep] = useState(1);
  const [page, setPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [schoolInfo, setSchoolInfo] = useState(null);

  const [form, setForm] = useState(() => ({
    role: resolveInitialRole(roleParam),
    level_id: "",
    firstname: "",
    lastname: "",
    phone_numbers: "",
    gender: "male",
    birthdate: "",
    birthplace: "",
    address: "",
    email: "",
    password: "",
    password_confirmation: "",
  }));

  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  useEffect(() => {
    if (!roleParam) return;
    const resolved = resolveInitialRole(roleParam);
    setForm((prev) => ({
      ...prev,
      role: resolved,
      level_id: resolved === "student" ? prev.level_id : "",
    }));
  }, [roleParam]);

  useEffect(() => {
    if (!schoolSlug || !api?.defaults?.headers?.common) return undefined;
    api.defaults.headers.common["X-School-Slug"] = schoolSlug;
    return () => {
      if (api.defaults.headers.common["X-School-Slug"] === schoolSlug) {
        delete api.defaults.headers.common["X-School-Slug"];
      }
    };
  }, [schoolSlug]);

  useEffect(() => {
    if (!schoolSlug) {
      setSchoolInfo(null);
      return undefined;
    }
    let cancelled = false;
    fetchPublicSchool(schoolSlug)
      .then((data) => {
        if (!cancelled) setSchoolInfo(data || null);
      })
      .catch(() => {
        if (!cancelled) setSchoolInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [schoolSlug]);

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } = useRegister();
  const { signInWithGoogle, isPending: isGooglePending, error: googleError } = useGoogleLogin();
  const { levels, lastPage } = useLevels({ page, search: levelSearch, schoolSlug });

  useEffect(() => {
    setPage(1);
    setLevelSearch("");
    setForm((prev) => (prev.level_id ? { ...prev, level_id: "" } : prev));
  }, [schoolSlug]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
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

  const step1FieldKeys = [
    "role",
    "level_id",
    "firstname",
    "lastname",
    "phone_numbers",
    "gender",
    "birthdate",
    "birthplace",
  ];
  const hasServerStep1Error =
    !hasClientErrors &&
    step === 2 &&
    step1FieldKeys.some((key) => Boolean(serverFieldErrors?.[key]));

  const handleNextStep = () => {
    const validation = validateSchema(step1Schema, {
      role: form.role,
      level_id: form.level_id,
      firstname: form.firstname,
      lastname: form.lastname,
      phone_numbers: form.phone_numbers,
      gender: form.gender,
      birthdate: form.birthdate,
      birthplace: form.birthplace,
    });

    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientErrorMessage(validation.message);
      return;
    }

    setClientErrors({});
    setClientErrorMessage("");
    setStep(2);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    if (step === 1) {
      handleNextStep();
      return;
    }

    const step1Check = validateSchema(step1Schema, {
      role: form.role,
      level_id: form.level_id,
      firstname: form.firstname,
      lastname: form.lastname,
      phone_numbers: form.phone_numbers,
      gender: form.gender,
      birthdate: form.birthdate,
      birthplace: form.birthplace,
    });

    if (!step1Check.success) {
      setStep(1);
      setClientErrors(step1Check.fieldErrors);
      setClientErrorMessage(step1Check.message);
      return;
    }

    const step2Check = validateSchema(step2Schema, {
      email: form.email,
      password: form.password,
      password_confirmation: form.password_confirmation,
    });

    if (!step2Check.success) {
      setClientErrors(step2Check.fieldErrors);
      setClientErrorMessage(step2Check.message);
      return;
    }

    setClientErrors({});
    setClientErrorMessage("");

    startTransition(() => {
      action({
        role: form.role,
        level_id: form.role === "student" ? form.level_id : "",
        firstname: form.firstname.trim(),
        lastname: form.lastname.trim(),
        phone_numbers: form.phone_numbers.trim(),
        gender: form.gender,
        birthdate: form.birthdate,
        birthplace: form.birthplace.trim(),
        address: form.address.trim(),
        email: form.email.trim(),
        password: form.password,
        password_confirmation: form.password_confirmation,
        ...(schoolSlug ? { headers: { "X-School-Slug": schoolSlug } } : {}),
      });
    });
  };

  const portalName = schoolInfo?.name || (schoolSlug ? formatSlugLabel(schoolSlug) : "");
  const branchLabel = schoolSlug
    ? t("authSchoolPortalBranch", {
        defaultValue: "School Portal — {{branch}}",
        branch: portalName,
      })
    : annex
      ? t("authSchoolPortalBranch", {
          defaultValue: "School Portal — {{branch}}",
          branch: `${annex.charAt(0).toUpperCase()}${annex.slice(1)}`,
        })
      : "";

  const loginLink = annex
    ? `/login/${annex}`
    : schoolSlug
      ? `/login?school=${encodeURIComponent(schoolSlug)}`
      : "/login";
  const registerLink = annex
    ? `/register/${annex}`
    : schoolSlug
      ? `/register?school=${encodeURIComponent(schoolSlug)}${roleParam ? `&role=${encodeURIComponent(roleParam)}` : ""}`
      : "/register";

  return (
    <AuthLayout
      title={t("authCreateTitle")}
      subtitle={t("authCreateSub")}
      branchLabel={branchLabel}
    >
      {schoolSlug ? (
        <div
          role="status"
          data-label="School portal registration banner"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-primary/25 bg-md-primary-container/45 p-4 text-xs"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">
                {t("regSchoolPortalBannerTitle", {
                  defaultValue: "Registering under {{school}}",
                  school: portalName,
                })}
              </p>
              <p className="mt-0.5 text-muted">
                {form.role === "supervisor"
                  ? t("regSchoolPortalParentSub", {
                      defaultValue: "Parent account linked directly to this school portal.",
                    })
                  : t("regSchoolPortalStudentSub", {
                      defaultValue: "Student account linked directly to this school portal.",
                    })}
              </p>
            </div>
          </div>
          <Link
            to={`/s/${encodeURIComponent(schoolSlug)}`}
            data-label="Back to school portal"
            className="shrink-0 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
          >
            {t("backToSchoolPortal", { defaultValue: "View portal" })}
          </Link>
        </div>
      ) : !annex ? (
        <div className="mb-5 rounded-[20px] border border-md-outline-variant bg-md-surface-container p-4 text-xs leading-relaxed text-muted">
          {t("regTenantNotice", {
            defaultValue:
              "Student and parent accounts are managed individually by each school subscribed to Niro.",
          })}{" "}
          <Link
            to="/#niro-contact"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t("regTenantNoticeCta", {
              defaultValue: "Want Niro for your school? Request setup",
            })}
          </Link>
          .
        </div>
      ) : null}

      <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1">
        <Link
          to={loginLink}
          data-label="auth-tab-login"
          className="rounded-full py-2 text-center text-sm font-medium text-muted transition-colors hover:bg-md-surface-high hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("login")}
        </Link>
        <Link
          to={registerLink}
          aria-current="page"
          data-label="auth-tab-register"
          className="rounded-full border border-md-outline-variant/60 bg-md-secondary-container py-2 text-center text-sm font-semibold text-md-on-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("register")}
        </Link>
      </div>

      {/* Step progress indicator */}
      <nav
        aria-label={t("regStepsAria", { defaultValue: "Registration steps" })}
        className="mb-5 flex flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-md-outline-variant bg-md-surface-container/60 px-2.5 py-2 text-xs sm:flex-nowrap sm:gap-2.5 sm:rounded-full sm:px-3.5"
      >
        <ActionButton
          type="button"
          variant="ghost"
          size="sm"
          dataLabel="register-step-1"
          onClick={() => setStep(1)}
          aria-current={step === 1 ? "step" : undefined}
          className={`min-w-0 px-2! whitespace-normal! text-start hover:bg-surface! ${
            step === 1 ? "font-semibold text-primary" : "font-semibold text-foreground"
          }`}
        >
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none ${
              step === 1 ? "bg-primary text-on-primary" : "bg-success text-white"
            }`}
          >
            {step === 1 ? "1" : <Check className="h-3 w-3" aria-hidden="true" />}
          </span>
          <span className="min-w-0">{t("regStepPersonal", { defaultValue: "Personal details" })}</span>
        </ActionButton>
        <span className="hidden h-px flex-1 bg-border sm:block" aria-hidden="true" />
        <span
          aria-current={step === 2 ? "step" : undefined}
          className={`inline-flex min-w-0 items-center gap-2 px-2 py-1 font-semibold ${
            step === 2 ? "text-primary" : "text-muted"
          }`}
        >
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none ${
              step === 2
                ? "bg-primary text-on-primary"
                : "border border-border bg-surface text-muted"
            }`}
          >
            2
          </span>
          <span className="min-w-0">{t("regStepCredentials", { defaultValue: "Account credentials" })}</span>
        </span>
      </nav>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        {hasServerStep1Error && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-warning/35 bg-warning/10 px-3.5 py-2.5 text-xs text-foreground">
            <span className="font-medium">
              {t("regStep1Attention", { defaultValue: "Some details in Step 1 need attention." })}
            </span>
            <ActionButton
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setStep(1)}
              className="shrink-0"
            >
              {t("regReviewStep1", { defaultValue: "Review Step 1" })}
            </ActionButton>
          </div>
        )}

        {step === 1 ? (
          <div className="space-y-4">
            <div className={`grid grid-cols-1 gap-3 ${form.role === "student" ? "sm:grid-cols-2" : ""}`}>
              <div>
                <label className={LABEL_BASE} htmlFor="reg-role">
                  {t("regSignUpAs", { defaultValue: "Sign up as" })}
                </label>
                <select
                  id="reg-role"
                  name="role"
                  data-label="reg-role"
                  value={form.role}
                  aria-invalid={Boolean(fieldErrors.role) || undefined}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    updateField("role", nextRole);
                    if (nextRole !== "student") {
                      updateField("level_id", "");
                    }
                  }}
                  className={inputClass(fieldErrors.role)}
                >
                  <option value="student">{t("roleStudent")}</option>
                  <option value="supervisor">{t("roleParent", { defaultValue: "Parent" })}</option>
                </select>
                <FieldError error={fieldErrors.role} />
              </div>

              {form.role === "student" && (
                <div>
                  <label className={LABEL_BASE}>
                    {t("regAcademicLevel", { defaultValue: "Academic level" })}
                  </label>
                  <SelectOption
                    value={form.level_id}
                    dataLabel="reg-level"
                    placeholder={t("regSelectLevel", { defaultValue: "Select level..." })}
                    onChange={(option) => updateField("level_id", option?.id ? String(option.id) : "")}
                    data={levels}
                    page={page}
                    setPage={setPage}
                    withPagination={true}
                    lastPage={lastPage}
                    setSearch={(val) => {
                      setLevelSearch(val);
                      setPage(1);
                    }}
                  />
                  <FieldError error={fieldErrors.level_id} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_BASE} htmlFor="reg-firstname">
                  {t("contactFirstName")}
                </label>
                <input
                  id="reg-firstname"
                  name="firstname"
                  data-label="reg-firstname"
                  type="text"
                  value={form.firstname}
                  aria-invalid={Boolean(fieldErrors.firstname) || undefined}
                  onChange={(e) => updateField("firstname", e.target.value)}
                  className={inputClass(fieldErrors.firstname)}
                  placeholder={t("contactFirstName")}
                />
                <FieldError error={fieldErrors.firstname} />
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="reg-lastname">
                  {t("contactFamilyName")}
                </label>
                <input
                  id="reg-lastname"
                  name="lastname"
                  data-label="reg-lastname"
                  type="text"
                  value={form.lastname}
                  aria-invalid={Boolean(fieldErrors.lastname) || undefined}
                  onChange={(e) => updateField("lastname", e.target.value)}
                  className={inputClass(fieldErrors.lastname)}
                  placeholder={t("contactFamilyName")}
                />
                <FieldError error={fieldErrors.lastname} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className={LABEL_BASE} htmlFor="reg-phone">
                  {t("contactPhoneNumber")}
                </label>
                <input
                  id="reg-phone"
                  name="phone_numbers"
                  data-label="reg-phone"
                  type="tel"
                  inputMode="tel"
                  value={form.phone_numbers}
                  aria-invalid={Boolean(fieldErrors.phone_numbers) || undefined}
                  onChange={(e) => updateField("phone_numbers", e.target.value)}
                  className={inputClass(fieldErrors.phone_numbers)}
                  placeholder="0550 00 00 00"
                />
                <FieldError error={fieldErrors.phone_numbers} />
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="reg-gender">
                  {t("colGender")}
                </label>
                <select
                  id="reg-gender"
                  name="gender"
                  data-label="reg-gender"
                  value={form.gender}
                  aria-invalid={Boolean(fieldErrors.gender) || undefined}
                  onChange={(e) => updateField("gender", e.target.value)}
                  className={inputClass(fieldErrors.gender)}
                >
                  <option value="male">{t("genderMale", { defaultValue: "Male" })}</option>
                  <option value="female">{t("genderFemale", { defaultValue: "Female" })}</option>
                </select>
                <FieldError error={fieldErrors.gender} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_BASE} htmlFor="reg-birthdate">
                  {t("regDateOfBirth", { defaultValue: "Date of birth" })}
                </label>
                <input
                  id="reg-birthdate"
                  name="birthdate"
                  data-label="reg-birthdate"
                  type="date"
                  value={form.birthdate}
                  aria-invalid={Boolean(fieldErrors.birthdate) || undefined}
                  onChange={(e) => updateField("birthdate", e.target.value)}
                  className={inputClass(fieldErrors.birthdate)}
                />
                <FieldError error={fieldErrors.birthdate} />
              </div>
              <div>
                <label className={LABEL_BASE} htmlFor="reg-birthplace">
                  {t("regPlaceOfBirth", { defaultValue: "Place of birth" })}
                </label>
                <input
                  id="reg-birthplace"
                  name="birthplace"
                  data-label="reg-birthplace"
                  type="text"
                  value={form.birthplace}
                  aria-invalid={Boolean(fieldErrors.birthplace) || undefined}
                  onChange={(e) => updateField("birthplace", e.target.value)}
                  className={inputClass(fieldErrors.birthplace)}
                  placeholder={t("regCityPlaceholder", { defaultValue: "City or wilaya" })}
                />
                <FieldError error={fieldErrors.birthplace} />
              </div>
            </div>

            <div>
              <label className={LABEL_BASE} htmlFor="reg-address">
                {t("regAddressLabel", { defaultValue: "Address" })}{" "}
                <span className="font-normal text-muted">
                  ({t("commonOptional", { defaultValue: "optional" })})
                </span>
              </label>
              <input
                id="reg-address"
                name="address"
                data-label="reg-address"
                type="text"
                value={form.address}
                aria-invalid={Boolean(fieldErrors.address) || undefined}
                onChange={(e) => updateField("address", e.target.value)}
                className={inputClass(fieldErrors.address)}
                placeholder={t("regAddressPlaceholder", { defaultValue: "Neighborhood or street" })}
              />
              <FieldError error={fieldErrors.address} />
            </div>

            <ActionButton
              type="button"
              size="lg"
              dataLabel="register-continue"
              disabled={isGooglePending}
              onClick={handleNextStep}
              className="w-full font-semibold"
            >
              <span>{t("regContinueCredentials", { defaultValue: "Continue to credentials" })}</span>
              <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3 text-xs text-muted">
              <span className="min-w-0 truncate">
                {t("regRegisteringPrefix", { defaultValue: "Registering" })}{" "}
                <strong className="font-semibold text-foreground">
                  {form.firstname} {form.lastname}
                </strong>{" "}
                (
                {form.role === "supervisor"
                  ? t("roleParent", { defaultValue: "Parent" })
                  : t("roleStudent")}
                )
              </span>
              <ActionButton
                type="button"
                variant="outline"
                size="xs"
                dataLabel="register-edit-step1"
                onClick={() => setStep(1)}
                className="shrink-0"
              >
                {t("commonEdit", { defaultValue: "Edit" })}
              </ActionButton>
            </div>

            <div>
              <label className={LABEL_BASE} htmlFor="reg-email">
                {t("authEmailLabel")}
              </label>
              <input
                id="reg-email"
                name="email"
                data-label="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                aria-invalid={Boolean(fieldErrors.email) || undefined}
                onChange={(e) => updateField("email", e.target.value)}
                className={inputClass(fieldErrors.email)}
                placeholder={t("authEmailPlaceholder", { defaultValue: "you@example.com" })}
              />
              <FieldError error={fieldErrors.email} />
            </div>

            <div>
              <label className={LABEL_BASE} htmlFor="reg-password">
                {t("authPasswordLabel")}
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  name="password"
                  data-label="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.password}
                  aria-invalid={Boolean(fieldErrors.password) || undefined}
                  onChange={(e) => updateField("password", e.target.value)}
                  className={`${inputClass(fieldErrors.password)} pe-10`}
                  placeholder={t("authPasswordMinPlaceholder")}
                />
                <IconButton
                  tone="neutral"
                  size="sm"
                  data-label="reg-toggle-password"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t("authHidePassword") : t("authShowPassword")}
                  aria-pressed={showPassword}
                  className="absolute end-1 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </IconButton>
              </div>
              <FieldError error={fieldErrors.password} />
            </div>

            <div>
              <label className={LABEL_BASE} htmlFor="reg-password-confirm">
                {t("authConfirmPassword")}
              </label>
              <input
                id="reg-password-confirm"
                name="password_confirmation"
                data-label="reg-password-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={form.password_confirmation}
                aria-invalid={Boolean(fieldErrors.password_confirmation) || undefined}
                onChange={(e) => updateField("password_confirmation", e.target.value)}
                className={inputClass(fieldErrors.password_confirmation)}
                placeholder={t("authReenterPasswordPlaceholder")}
              />
              <FieldError error={fieldErrors.password_confirmation} />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <ActionButton
                type="button"
                variant="secondary"
                size="lg"
                dataLabel="register-back"
                disabled={isPending || isGooglePending}
                onClick={() => setStep(1)}
                className="w-full"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span>{t("back")}</span>
              </ActionButton>
              <ActionButton
                type="submit"
                size="lg"
                dataLabel="register-submit"
                loading={isPending}
                disabled={isPending || isGooglePending}
                loadingText={t("walkthroughSending")}
                className="w-full font-semibold"
              >
                {t("register")}
              </ActionButton>
            </div>
          </div>
        )}

        <GoogleSignInButton
          label={t("authSignUpWithGoogle", { defaultValue: "Sign up with Google" })}
          loading={isGooglePending}
          disabled={isPending || isGooglePending}
          onClick={() =>
            signInWithGoogle({
              role: form.role,
              ...(schoolSlug ? { headers: { "X-School-Slug": schoolSlug } } : {}),
            })
          }
        />

        <p className="pt-2 text-center text-xs leading-relaxed text-muted">
          {t("regTermsPrefix", { defaultValue: "By creating an account, you agree to the Niro" })}{" "}
          <Link
            className="rounded-xs font-medium text-foreground underline underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            to="/contact"
          >
            {t("regTermsOfService", { defaultValue: "Terms of Service" })}
          </Link>{" "}
          {t("regTermsAnd", { defaultValue: "and Niro" })}{" "}
          <Link
            className="rounded-xs font-medium text-foreground underline underline-offset-2 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            to="/contact"
          >
            {t("privacyPolicy")}
          </Link>
          .
        </p>
      </form>
    </AuthLayout>
  );
}
