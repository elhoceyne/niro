import { startTransition, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { AuthLayout } from "@/Auth/AuthLayout";
import { GoogleSignInButton } from "@/Auth/GoogleSignInButton";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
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
  "w-full rounded-md border bg-canvas px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const inputClass = (hasError) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function Register() {
  const { t } = useTranslation();
  const { annex } = useParams();
  const [step, setStep] = useState(1);
  const [page, setPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    role: "student",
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
  });

  const [clientErrors, setClientErrors] = useState({});
  const [clientErrorMessage, setClientErrorMessage] = useState("");

  const { action, isPending, error: serverError, fieldErrors: serverFieldErrors } = useRegister();
  const { signInWithGoogle, isPending: isGooglePending, error: googleError } = useGoogleLogin();
  const { levels, lastPage } = useLevels({ page, search: levelSearch });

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
      });
    });
  };

  const branchLabel = annex
    ? `Enrolling in Niro ${annex.charAt(0).toUpperCase()}${annex.slice(1)}`
    : "";

  return (
    <AuthLayout
      title={t("authCreateTitle")}
      subtitle={t("authCreateSub")}
      branchLabel={branchLabel}
    >
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-elevated p-1">
        <Link
          to={annex ? `/login/${annex}` : "/login"}
          className="rounded-md py-2 text-center text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          {t("login")}
        </Link>
        <Link
          to={annex ? `/register/${annex}` : "/register"}
          className="rounded-md bg-surface py-2 text-center text-sm font-semibold text-foreground shadow-xs"
        >
          {t("register")}
        </Link>
      </div>

      {/* Step progress indicator */}
      <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated px-3.5 py-2.5 text-xs">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex items-center gap-2 font-semibold ${
            step === 1 ? "text-primary" : "text-foreground"
          }`}
        >
          <span
            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
              step === 1 ? "bg-primary text-on-primary" : "bg-success text-white"
            }`}
          >
            {step === 1 ? "1" : <i className="fa-solid fa-check text-[10px]" />}
          </span>
          <span>Personal details</span>
        </button>
        <span className="h-px flex-1 bg-border" />
        <span
          className={`flex items-center gap-2 font-semibold ${
            step === 2 ? "text-primary" : "text-muted"
          }`}
        >
          <span
            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
              step === 2 ? "bg-primary text-on-primary" : "bg-accent text-muted"
            }`}
          >
            2
          </span>
          <span>Account credentials</span>
        </span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        {hasServerStep1Error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs text-foreground">
            <span>Some details in Step 1 need attention.</span>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="shrink-0 font-semibold text-primary underline"
            >
              Review Step 1
            </button>
          </div>
        )}

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-role">
                  Sign up as
                </label>
                <select
                  id="reg-role"
                  name="role"
                  value={form.role}
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    updateField("role", nextRole);
                    if (nextRole !== "student") {
                      updateField("level_id", "");
                    }
                  }}
                  className={inputClass(fieldErrors.role)}
                >
                  <option value="student">Student</option>
                  <option value="supervisor">Parent</option>
                </select>
                <FieldError error={fieldErrors.role} />
              </div>

              {form.role === "student" && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">
                    Academic level
                  </label>
                  <SelectOption
                    value={form.level_id}
                    placeholder="Select level..."
                    onChange={(option) => updateField("level_id", option?.id ? String(option.id) : "")}
                    data={levels}
                    page={page}
                    setPage={setPage}
                    withPagination={true}
                    lastPage={lastPage}
                    setSearch={setLevelSearch}
                  />
                  <FieldError error={fieldErrors.level_id} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-firstname">
                  First name
                </label>
                <input
                  id="reg-firstname"
                  name="firstname"
                  type="text"
                  value={form.firstname}
                  onChange={(e) => updateField("firstname", e.target.value)}
                  className={inputClass(fieldErrors.firstname)}
                  placeholder="First name"
                />
                <FieldError error={fieldErrors.firstname} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-lastname">
                  Family name
                </label>
                <input
                  id="reg-lastname"
                  name="lastname"
                  type="text"
                  value={form.lastname}
                  onChange={(e) => updateField("lastname", e.target.value)}
                  className={inputClass(fieldErrors.lastname)}
                  placeholder="Family name"
                />
                <FieldError error={fieldErrors.lastname} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-phone">
                  Phone number
                </label>
                <input
                  id="reg-phone"
                  name="phone_numbers"
                  type="tel"
                  inputMode="tel"
                  value={form.phone_numbers}
                  onChange={(e) => updateField("phone_numbers", e.target.value)}
                  className={inputClass(fieldErrors.phone_numbers)}
                  placeholder="0550 00 00 00"
                />
                <FieldError error={fieldErrors.phone_numbers} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-gender">
                  Gender
                </label>
                <select
                  id="reg-gender"
                  name="gender"
                  value={form.gender}
                  onChange={(e) => updateField("gender", e.target.value)}
                  className={inputClass(fieldErrors.gender)}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
                <FieldError error={fieldErrors.gender} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-birthdate">
                  Date of birth
                </label>
                <input
                  id="reg-birthdate"
                  name="birthdate"
                  type="date"
                  value={form.birthdate}
                  onChange={(e) => updateField("birthdate", e.target.value)}
                  className={inputClass(fieldErrors.birthdate)}
                />
                <FieldError error={fieldErrors.birthdate} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-birthplace">
                  Place of birth
                </label>
                <input
                  id="reg-birthplace"
                  name="birthplace"
                  type="text"
                  value={form.birthplace}
                  onChange={(e) => updateField("birthplace", e.target.value)}
                  className={inputClass(fieldErrors.birthplace)}
                  placeholder="City or wilaya"
                />
                <FieldError error={fieldErrors.birthplace} />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-address">
                Address <span className="text-xs font-normal text-muted">(optional)</span>
              </label>
              <input
                id="reg-address"
                name="address"
                type="text"
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                className={inputClass(fieldErrors.address)}
                placeholder="Neighborhood or street"
              />
              <FieldError error={fieldErrors.address} />
            </div>

            <ActionButton
              type="button"
              onClick={handleNextStep}
              className="w-full py-2.5 text-sm font-semibold"
            >
              Continue to credentials
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs text-muted">
              <span>
                Registering <strong className="text-foreground">{form.firstname} {form.lastname}</strong> ({form.role === "supervisor" ? "Parent" : "Student"})
              </span>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="font-semibold text-primary hover:underline"
              >
                Edit
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-email">
                Email address
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                className={inputClass(fieldErrors.email)}
                placeholder="you@example.com"
              />
              <FieldError error={fieldErrors.email} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-password">
                {t("authPasswordLabel")}
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  className={`${inputClass(fieldErrors.password)} pe-10`}
                  placeholder={t("authPasswordMinPlaceholder")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t("authHidePassword") : t("authShowPassword")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
              <FieldError error={fieldErrors.password} />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground" htmlFor="reg-password-confirm">
                {t("authConfirmPassword")}
              </label>
              <input
                id="reg-password-confirm"
                name="password_confirmation"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={form.password_confirmation}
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
                disabled={isPending || isGooglePending}
                onClick={() => setStep(1)}
                className="w-full py-2.5"
              >
                {t("back")}
              </ActionButton>
              <ActionButton
                type="submit"
                loading={isPending}
                disabled={isPending || isGooglePending}
                loadingText={t("walkthroughSending")}
                className="w-full py-2.5 font-semibold"
              >
                {t("register")}
              </ActionButton>
            </div>
          </div>
        )}

        <GoogleSignInButton
          label="Sign up with Google"
          loading={isGooglePending}
          disabled={isPending || isGooglePending}
          onClick={() => signInWithGoogle({ role: form.role })}
        />

        <p className="pt-2 text-center text-xs leading-relaxed text-muted">
          By creating an account, you agree to the Niro{" "}
          <Link className="font-medium text-foreground underline underline-offset-2 hover:text-primary" to="/contact">
            Terms of Service
          </Link>{" "}
          and Niro{" "}
          <Link className="font-medium text-foreground underline underline-offset-2 hover:text-primary" to="/contact">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthLayout>
  );
}
