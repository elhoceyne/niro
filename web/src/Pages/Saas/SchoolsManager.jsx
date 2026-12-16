import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import {
  useDeleteSchool,
  useSchoolMutation,
  useSchools,
  useSwitchSchool,
} from "@/hooks/useSchools.js";
import { validateSchool } from "@/services/schools.js";
import { exportGlobalSaasCsv } from "@/services/saasGlobal.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  ActionButton,
  CardGridSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { translatePlan, translateStatus } from "@/utils/i18nDynamic.js";
import { validateSchema } from "@/utils/validation.js";

const PLAN_TONES = {
  starter: "neutral",
  pro: "primary",
  elearn: "info",
  enterprise: "warning",
};

const STATUS_TONES = {
  active: "success",
  trial: "info",
  pending: "warning",
  suspended: "danger",
  rejected: "danger",
};

const VALIDATION_STATUS_FILTERS = ["all", "pending", "active", "trial", "suspended", "rejected"];

const PLAN_VALIDATION_DEFAULTS = {
  starter: { monthly: 14500, yearly: 139200, max_departments: 1, max_students: 150 },
  pro: { monthly: 32000, yearly: 307200, max_departments: 3, max_students: 600 },
  elearn: { monthly: 44000, yearly: 422400, max_departments: 3, max_students: 600 },
  enterprise: { monthly: 45000, yearly: 432000, max_departments: 10, max_students: 2000 },
};

const MODULE_SCOPE_OPTIONS = [
  { key: "groups", labelKey: "saasScopeGroupsLabel", shortKey: "saasScopeGroupsShort", helpKey: "saasScopeGroupsHelp" },
  { key: "teachers", labelKey: "teachers", shortKey: "teachers", helpKey: "saasScopeTeachersHelp" },
  { key: "library", labelKey: "navLibraryStore", shortKey: "library", helpKey: "saasScopeLibraryHelp" },
  { key: "dawarat", labelKey: "dawarat", shortKey: "dawarat", helpKey: "saasScopeDawaratHelp" },
  { key: "elearn", labelKey: "elearn", shortKey: "elearn", helpKey: "saasScopeELearnHelp" },
];

function buildSchoolFormSchema(t) {
  return z.object({
    name: z
      .string({ error: t("saasSchoolNameRequired") })
      .trim()
      .min(1, t("saasSchoolNameRequired"))
      .max(255, t("saasSchoolNameTooLong")),
    slug: z
      .string()
      .trim()
      .max(120, t("saasSlugMaxLength"))
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
        t("saasSlugInvalidChars")
      ),
    domain: z.string().trim().max(255, t("saasDomainMaxLength")),
    tagline: z.string().trim().max(255, t("saasTaglineMaxLength")),
    description: z.string().trim(),
    primary_color: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
        t("saasInvalidHexPrimary")
      ),
    secondary_color: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
        t("saasInvalidHexSecondary")
      ),
    plan: z.enum(["starter", "pro", "elearn", "enterprise"]),
    status: z.enum(["pending", "trial", "active", "suspended", "rejected"]).optional(),
    elearn_enabled: z.boolean().optional(),
    max_departments: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || (/^\d+$/.test(val) && Number(val) >= 1 && Number(val) <= 200),
        t("saasMaxDeptsRange")
      ),
    max_students: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || (/^\d+$/.test(val) && Number(val) >= 10 && Number(val) <= 100000),
        t("saasMaxStudentsRange", { defaultValue: "Max students must be between 10 and 100,000" })
      ),
    seed_defaults: z.boolean().optional(),
    module_scopes: z
      .object({
        groups: z.enum(["department", "global"]),
        teachers: z.enum(["department", "global"]),
        library: z.enum(["department", "global"]),
        dawarat: z.enum(["department", "global"]),
        elearn: z.enum(["department", "global"]).optional(),
      })
      .optional(),
  });
}

function resolveModuleScopes(school) {
  const src = school?.module_scopes || school?.settings?.module_scopes || {};
  return {
    groups: src.groups === "global" ? "global" : "department",
    teachers: src.teachers === "global" ? "global" : "department",
    library: src.library === "department" ? "department" : "global",
    dawarat: src.dawarat === "department" ? "department" : "global",
    elearn: src.elearn === "department" ? "department" : "global",
  };
}

function buildInitialValues(school) {
  const initialPlan = school?.plan || "pro";
  const srcFlags = school?.feature_flags || school?.settings?.feature_flags || {};
  return {
    name: school?.name || "",
    slug: school?.slug || "",
    domain: school?.domain || "",
    tagline: school?.tagline || "",
    description: school?.description || "",
    primary_color: school?.primary_color || "#1d4ed8",
    secondary_color: school?.secondary_color || "#f59e0b",
    plan: initialPlan,
    status: (school?.status || "active").toLowerCase(),
    elearn_enabled:
      school?.elearn_enabled !== undefined
        ? Boolean(school.elearn_enabled)
        : initialPlan === "elearn" || initialPlan === "enterprise",
    feature_flags: {
      online_exams: srcFlags.online_exams !== undefined ? Boolean(srcFlags.online_exams) : true,
      elearn: srcFlags.elearn !== undefined ? Boolean(srcFlags.elearn) : (initialPlan === "elearn" || initialPlan === "enterprise"),
      library: srcFlags.library !== undefined ? Boolean(srcFlags.library) : true,
      dawarat: srcFlags.dawarat !== undefined ? Boolean(srcFlags.dawarat) : true,
      ai_agent: srcFlags.ai_agent !== undefined ? Boolean(srcFlags.ai_agent) : true,
      parent_portal: srcFlags.parent_portal !== undefined ? Boolean(srcFlags.parent_portal) : true,
    },
    max_departments:
      school?.max_departments !== undefined && school?.max_departments !== null
        ? String(school.max_departments)
        : "20",
    max_students:
      school?.max_students !== undefined && school?.max_students !== null
        ? String(school.max_students)
        : "600",
    seed_defaults: true,
    module_scopes: resolveModuleScopes(school),
  };
}

function SchoolForm({ action, school, onClose }) {
  const { t } = useTranslation();
  const isEdit = action === "edit";
  const schoolFormSchema = useMemo(() => buildSchoolFormSchema(t), [t]);
  const [form, setForm] = useState(() => buildInitialValues(school));
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    reset,
  } = useSchoolMutation(action, school, onClose);

  useEffect(() => {
    setForm(buildInitialValues(school));
    setClientErrors({});
    setClientBanner("");
    reset?.();
  }, [school, action, reset]);

  const mergedFieldErrors = {
    ...(serverFieldErrors || {}),
    ...clientErrors,
  };
  const bannerMessage = clientBanner || serverError || "";

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (clientBanner) setClientBanner("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateSchema(schoolFormSchema, form);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    const v = validation.data;
    const payload = {
      name: v.name,
      slug: v.slug || null,
      domain: v.domain || null,
      tagline: v.tagline || null,
      description: v.description || null,
      primary_color: v.primary_color || "#1d4ed8",
      secondary_color: v.secondary_color || "#f59e0b",
      plan: v.plan,
      ...(isEdit && v.status ? { status: v.status } : {}),
      elearn_enabled: Boolean(v.elearn_enabled),
      feature_flags: {
        ...(form.feature_flags || {}),
        elearn: Boolean(v.elearn_enabled),
      },
      max_departments: v.max_departments ? Number(v.max_departments) : null,
      max_students: v.max_students ? Number(v.max_students) : null,
      module_scopes: v.module_scopes || resolveModuleScopes(school),
      ...(isEdit ? {} : { seed_defaults: Boolean(v.seed_defaults) }),
    };

    await dispatch(payload);
  };

  const labelClass = "block text-xs font-medium text-foreground";
  const inputClass =
    "mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 space-y-4">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="school-name" className={labelClass}>
            {t("saasSchoolNameLabel")} <span className="text-danger">*</span>
          </label>
          <input
            id="school-name"
            data-label="school-name-input"
            type="text"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder={t("saasSchoolNamePlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.name} />
        </div>

        <div>
          <label htmlFor="school-slug" className={labelClass}>
            {t("saasUrlSlug")}
          </label>
          <input
            id="school-slug"
            data-label="school-slug-input"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder={t("saasAutoSlugFromName")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="school-domain" className={labelClass}>
            {t("saasCustomDomain")}
          </label>
          <input
            id="school-domain"
            data-label="school-domain-input"
            type="text"
            value={form.domain}
            onChange={(e) => updateField("domain", e.target.value)}
            placeholder="portal.yourschool.edu"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.domain} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="school-tagline" className={labelClass}>
            {t("saasTagline")}
          </label>
          <input
            id="school-tagline"
            data-label="school-tagline-input"
            type="text"
            value={form.tagline}
            onChange={(e) => updateField("tagline", e.target.value)}
            placeholder={t("saasTaglinePlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.tagline} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="school-description" className={labelClass}>
            {t("saasDescription")}
          </label>
          <textarea
            id="school-description"
            data-label="school-description-input"
            rows={3}
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder={t("saasSchoolDescPlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.description} />
        </div>

        <div>
          <label htmlFor="school-primary-color" className={labelClass}>
            {t("saasPrimaryColor")}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              data-label="school-primary-color-picker"
              aria-label={t("saasPrimaryColorPicker")}
              value={/^#[0-9A-Fa-f]{6}$/.test(form.primary_color) ? form.primary_color : "#1d4ed8"}
              onChange={(e) => updateField("primary_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-canvas p-1"
            />
            <input
              id="school-primary-color"
              data-label="school-primary-color-input"
              type="text"
              value={form.primary_color}
              onChange={(e) => updateField("primary_color", e.target.value)}
              placeholder="#1d4ed8"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.primary_color} />
        </div>

        <div>
          <label htmlFor="school-secondary-color" className={labelClass}>
            {t("saasSecondaryColor")}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              data-label="school-secondary-color-picker"
              aria-label={t("saasSecondaryColorPicker")}
              value={/^#[0-9A-Fa-f]{6}$/.test(form.secondary_color) ? form.secondary_color : "#f59e0b"}
              onChange={(e) => updateField("secondary_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-canvas p-1"
            />
            <input
              id="school-secondary-color"
              data-label="school-secondary-color-input"
              type="text"
              value={form.secondary_color}
              onChange={(e) => updateField("secondary_color", e.target.value)}
              placeholder="#f59e0b"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.secondary_color} />
        </div>

        <div>
          <label htmlFor="school-plan" className={labelClass}>
            {t("saasPlan")}
          </label>
          <select
            id="school-plan"
            data-label="school-plan-select"
            value={form.plan}
            onChange={(e) => {
              const nextPlan = e.target.value;
              setForm((prev) => ({
                ...prev,
                plan: nextPlan,
                elearn_enabled: nextPlan === "elearn" || nextPlan === "enterprise" ? true : prev.elearn_enabled,
              }));
            }}
            className={inputClass}
          >
            <option value="starter">{t("tier1Name")}</option>
            <option value="pro">{t("saasPlanPro")}</option>
            <option value="elearn">{t("tierELearnName", { defaultValue: "E-Learn Smart Campus" })}</option>
            <option value="enterprise">{t("tier3Name")}</option>
          </select>
          <FieldError error={mergedFieldErrors.plan} />
        </div>

        <div>
          <label htmlFor="school-max-departments" className={labelClass}>
            {t("saasMaxDepartments")}
          </label>
          <input
            id="school-max-departments"
            data-label="school-max-departments-input"
            type="number"
            min={1}
            max={200}
            value={form.max_departments}
            onChange={(e) => updateField("max_departments", e.target.value)}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.max_departments} />
        </div>

        <div>
          <label htmlFor="school-max-students" className={labelClass}>
            {t("saasMaxStudents", { defaultValue: "Max Students" })}
          </label>
          <input
            id="school-max-students"
            data-label="school-max-students-input"
            type="number"
            min={10}
            max={100000}
            value={form.max_students}
            onChange={(e) => updateField("max_students", e.target.value)}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.max_students} />
        </div>

        {isEdit && (
          <div>
            <label htmlFor="school-form-status" className={labelClass}>
              {t("status", { defaultValue: "Status" })}
            </label>
            <select
              id="school-form-status"
              data-label="school-form-status"
              value={form.status}
              onChange={(e) => updateField("status", e.target.value)}
              className={inputClass}
            >
              <option value="pending">{translateStatus("pending")}</option>
              <option value="trial">{translateStatus("trial")}</option>
              <option value="active">{translateStatus("active")}</option>
              <option value="suspended">{translateStatus("suspended")}</option>
              <option value="rejected">{translateStatus("rejected")}</option>
            </select>
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t border-border pt-4">
        <div>
          <span className="block text-xs font-semibold text-foreground">
            {t("saasModuleSharingPrefs")}
          </span>
          <span className="block text-xs text-muted">
            {t("saasModuleSharingPrefsDesc")}
          </span>
        </div>
        <div className="divide-y divide-md-outline-variant overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest">
          {MODULE_SCOPE_OPTIONS.map((mod) => {
            const currentScope = form.module_scopes?.[mod.key] || "department";
            return (
              <div
                key={mod.key}
                className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-foreground">{t(mod.labelKey)}</div>
                  <div className="text-xs text-muted">{t(mod.helpKey)}</div>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
                  <button
                    type="button"
                    data-label={`school-scope-${mod.key}-department`}
                    onClick={() =>
                      updateField("module_scopes", {
                        ...form.module_scopes,
                        [mod.key]: "department",
                      })
                    }
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      currentScope === "department"
                        ? "bg-md-secondary-container text-md-on-secondary-container"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("saasPerDepartment")}
                  </button>
                  <button
                    type="button"
                    data-label={`school-scope-${mod.key}-global`}
                    onClick={() =>
                      updateField("module_scopes", {
                        ...form.module_scopes,
                        [mod.key]: "global",
                      })
                    }
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      currentScope === "global"
                        ? "bg-primary text-on-primary"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("saasGlobalShared")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
        <input
          type="checkbox"
          checked={Boolean(form.elearn_enabled)}
          onChange={(e) => updateField("elearn_enabled", e.target.checked)}
          data-label="school-elearn-enabled-toggle"
          className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
        />
        <div>
          <span className="block text-sm font-medium text-foreground">
            {t("saasActivateELearnLabel", { defaultValue: "Activate E-Learn Portal (Whiteboards, WebRTC & Courses)" })}
          </span>
          <span className="block text-xs text-muted">
            {t("saasActivateELearnDesc", {
              defaultValue: "Enables Miro-style collaborative whiteboards, WebRTC meetings, and step-by-step courses for this school.",
            })}
          </span>
        </div>
      </label>

      <div className="space-y-2 border-t border-border pt-3">
        <span className="block text-xs font-semibold text-foreground">
          {t("saasOptionalModules", { defaultValue: "Enabled Portals & Optional Features" })}
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            { key: "online_exams", label: t("exams", { defaultValue: "Online Exams" }) },
            { key: "library", label: t("library", { defaultValue: "Library" }) },
            { key: "dawarat", label: t("dawarat", { defaultValue: "Dawarat" }) },
            { key: "ai_agent", label: t("aiAgent", { defaultValue: "AI Assistant" }) },
            { key: "parent_portal", label: t("parentPortal", { defaultValue: "Parent Portal" }) },
          ].map((feat) => (
            <label
              key={feat.key}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-md-outline-variant bg-md-surface-low px-3 py-2 text-xs text-foreground"
            >
              <input
                type="checkbox"
                data-label={`school-flag-${feat.key}`}
                checked={Boolean(form.feature_flags?.[feat.key])}
                onChange={(e) =>
                  updateField("feature_flags", {
                    ...(form.feature_flags || {}),
                    [feat.key]: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-border text-primary"
              />
              <span className="truncate">{feat.label}</span>
            </label>
          ))}
        </div>
      </div>

      {!isEdit && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
          <input
            type="checkbox"
            data-label="school-seed-defaults-toggle"
            checked={Boolean(form.seed_defaults)}
            onChange={(e) => updateField("seed_defaults", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <div>
            <span className="block text-sm font-medium text-foreground">
              {t("saasSeedDefaultsLabel")}
            </span>
            <span className="block text-xs text-muted">
              {t("saasSeedDefaultsDesc")}
            </span>
          </div>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <ActionButton variant="secondary" dataLabel="school-form-cancel" onClick={onClose} disabled={isPending}>
          {t("builderCancel")}
        </ActionButton>
        <ActionButton
          type="submit"
          dataLabel="school-form-submit"
          loading={isPending}
          loadingText={isEdit ? t("builderSaving") : t("saasCreating")}
        >
          {isEdit ? t("saasSaveChanges") : t("saasCreateSchoolComplex")}
        </ActionButton>
      </div>
    </form>
  );
}

export function SchoolsManager() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAtomValue(userAtom);
  const isSuperAdmin = (user?.role || window.localStorage.getItem("role")) === "admin";
  const initialStatusParam = (searchParams.get("status") || "all").toLowerCase();
  const [statusFilter, setStatusFilter] = useState(
    VALIDATION_STATUS_FILTERS.includes(initialStatusParam) ? initialStatusParam : "all"
  );
  const [search, setSearch] = useState("");
  const [modalState, setModalState] = useState({ open: false, action: "add", school: null });
  const [validateTarget, setValidateTarget] = useState(null);
  const [valPlan, setValPlan] = useState("pro");
  const [valCycle, setValCycle] = useState("yearly");
  const [valMaxDepts, setValMaxDepts] = useState("3");
  const [valMaxStudents, setValMaxStudents] = useState("600");
  const [valRecordPayment, setValRecordPayment] = useState(false);
  const [valAmount, setValAmount] = useState("307200");
  const [valMethod, setValMethod] = useState("bank_transfer");
  const [valDiscount, setValDiscount] = useState("20");
  const [valReason, setValReason] = useState("");
  const [valSaving, setValSaving] = useState(false);
  const [valError, setValError] = useState("");
  const [switchingSchoolId, setSwitchingSchoolId] = useState(null);
  const [statusBusyId, setStatusBusyId] = useState(null);
  const [exportingCsv, setExportingCsv] = useState(false);

  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const { schools, isLoading, error, reload } = useSchools({ perPage: "all" });
  const { deleteSchool, deletingId, error: deleteError } = useDeleteSchool();
  const { switchSchool, isPending: isSwitching, error: switchError } = useSwitchSchool();
  const pageError = error || deleteError || switchError;

  useEffect(() => {
    const paramStatus = (searchParams.get("status") || "").toLowerCase();
    if (paramStatus && VALIDATION_STATUS_FILTERS.includes(paramStatus)) {
      setStatusFilter(paramStatus);
    }
  }, [searchParams]);

  const schoolList = useMemo(
    () => (Array.isArray(schools) ? schools : schools?.data ?? []),
    [schools]
  );

  const statusCounts = useMemo(() => {
    const counts = { all: schoolList.length, pending: 0, active: 0, trial: 0, suspended: 0, rejected: 0 };
    for (const s of schoolList) {
      const k = (s.status || "active").toLowerCase();
      if (Object.prototype.hasOwnProperty.call(counts, k)) {
        counts[k] += 1;
      }
    }
    return counts;
  }, [schoolList]);

  const filteredSchools = useMemo(() => {
    const query = search.trim().toLowerCase();
    return schoolList.filter((school) => {
      const sk = (school.status || "active").toLowerCase();
      if (statusFilter !== "all" && sk !== statusFilter) return false;
      if (!query) return true;
      const ownerName = school.owner
        ? `${school.owner.firstname || ""} ${school.owner.lastname || ""} ${school.owner.email || ""}`
        : "";
      const haystack = [school.name, school.slug, school.tagline, school.domain, school.plan, ownerName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [schoolList, search, statusFilter]);

  const openValidateModal = (school) => {
    const initialPlan = (school.plan || "pro").toLowerCase();
    const initialCycle = (school.billing_cycle || "yearly").toLowerCase() === "monthly" ? "monthly" : "yearly";
    const defaults = PLAN_VALIDATION_DEFAULTS[initialPlan] || PLAN_VALIDATION_DEFAULTS.pro;
    setValidateTarget(school);
    setValPlan(initialPlan);
    setValCycle(initialCycle);
    setValMaxDepts(String(school.max_departments ?? defaults.max_departments));
    setValMaxStudents(String(school.max_students ?? defaults.max_students));
    setValRecordPayment(false);
    setValAmount(String(defaults[initialCycle]));
    setValMethod("bank_transfer");
    setValDiscount(initialCycle === "yearly" ? "20" : "0");
    setValReason("");
    setValError("");
  };

  const handleValidatePlanChange = (nextPlan) => {
    const normalized = String(nextPlan || "pro").toLowerCase();
    const defaults = PLAN_VALIDATION_DEFAULTS[normalized] || PLAN_VALIDATION_DEFAULTS.pro;
    const cycleKey = valCycle === "monthly" ? "monthly" : "yearly";
    setValPlan(normalized);
    setValMaxDepts(String(defaults.max_departments));
    setValMaxStudents(String(defaults.max_students));
    setValAmount(String(defaults[cycleKey]));
  };

  const handleValidateCycleChange = (nextCycle) => {
    const cycleKey = nextCycle === "monthly" ? "monthly" : "yearly";
    const defaults = PLAN_VALIDATION_DEFAULTS[valPlan] || PLAN_VALIDATION_DEFAULTS.pro;
    setValCycle(cycleKey);
    setValAmount(String(defaults[cycleKey]));
    setValDiscount(cycleKey === "yearly" ? "20" : "0");
  };

  const handleValidationDecision = async (decision) => {
    if (!validateTarget || valSaving) return;
    const willRecordPayment = (decision === "approve" || decision === "trial") && valRecordPayment;
    const parsedAmount = Number(valAmount);
    if (willRecordPayment && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      const msg = t("validatePaymentAmountPositive", {
        defaultValue: "Payment amount must be greater than 0 when recording a payment.",
      });
      setValError(msg);
      return;
    }
    setValSaving(true);
    setValError("");
    try {
      await validateSchool(validateTarget.id, {
        decision,
        plan: valPlan,
        billing_cycle: valCycle,
        max_departments: Number(valMaxDepts || 1),
        max_students: Number(valMaxStudents || 50),
        record_payment: willRecordPayment,
        amount: willRecordPayment ? parsedAmount : undefined,
        payment_method: willRecordPayment ? valMethod : undefined,
        applied_discount_percent: Number(valDiscount || 0),
        rejection_reason: decision === "reject" ? valReason.trim() || "Did not meet verification criteria." : undefined,
        notes: valReason.trim() || undefined,
      });
      notifySuccess(
        t("schoolValidatedToast", {
          defaultValue: "School validation decision applied.",
        })
      );
      setValidateTarget(null);
      await reload();
    } catch (err) {
      const msg = err?.response?.data?.message || t("validationActionFailed", { defaultValue: "Failed to validate school." });
      setValError(msg);
      notifyError(msg);
    } finally {
      setValSaving(false);
    }
  };

  const handleQuickStatusChange = async (school, decision) => {
    if (statusBusyId) return;
    setStatusBusyId(school.id);
    try {
      await validateSchool(school.id, { decision });
      notifySuccess(t("schoolValidatedToast", { defaultValue: "School validation decision applied." }));
      await reload();
    } catch (err) {
      notifyError(err?.response?.data?.message || t("validationActionFailed", { defaultValue: "Failed to update school status." }));
    } finally {
      setStatusBusyId(null);
    }
  };

  const openCreateModal = () => setModalState({ open: true, action: "add", school: null });
  const openEditModal = (school) => setModalState({ open: true, action: "edit", school });
  const closeModal = () => setModalState({ open: false, action: "add", school: null });

  const handleSwitchActive = async (schoolId) => {
    if (isSwitching || !schoolId) return;
    setSwitchingSchoolId(schoolId);
    try {
      await switchSchool(schoolId);
    } finally {
      setSwitchingSchoolId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      await exportGlobalSaasCsv();
      notifySuccess(t("globalCsvExported"));
    } catch {
      notifyError(t("globalCsvExportFailed"));
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <SafeBoundary variant="section" title={t("saasSchoolsManagerError")}>
      <div className="space-y-6">
        <Dialog
          open={modalState.open}
          onClose={closeModal}
          size="md"
          dataLabel="school-form-dialog"
          closeLabel={t("close")}
          title={modalState.action === "edit" ? t("saasEditSchoolComplex") : t("saasNewSchoolComplex")}
          subtitle={
            modalState.action === "edit"
              ? t("saasEditSchoolSubtitle")
              : t("saasNewSchoolSubtitle")
          }
        >
          <SchoolForm
            action={modalState.action}
            school={modalState.school}
            onClose={closeModal}
          />
        </Dialog>

        <SectionHeader
          title={t("schoolComplexes")}
          subtitle={t("noSchoolsDesc")}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin ? (
                <>
                  <Link
                    to="/dashboard"
                    data-label="schools-global-hub-link"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
                  >
                    <i className="fa-solid fa-globe text-xs text-primary" aria-hidden="true" />
                    <span>{t("globalNiroPlatform")}</span>
                  </Link>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={exportingCsv}
                    data-label="schools-export-csv-btn"
                    onClick={handleExportCsv}
                  >
                    <i className="fa-solid fa-file-csv text-xs" aria-hidden="true" />
                    <span>{t("exportAllSchoolsCsv")}</span>
                  </ActionButton>
                </>
              ) : null}
              <ActionButton onClick={openCreateModal} dataLabel="schools-new-btn" className="shrink-0">
                <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                <span>{t("saasNewSchoolComplex")}</span>
              </ActionButton>
            </div>
          }
        />

        <Dialog
          open={Boolean(validateTarget)}
          onClose={() => !valSaving && setValidateTarget(null)}
          size="md"
          dataLabel="validate-school-dialog"
          title={t("validateSchoolTitle", { defaultValue: "Validate School Application" })}
          subtitle={validateTarget ? `${validateTarget.name} (/${validateTarget.slug})` : ""}
          closeLabel={t("close")}
        >
          {validateTarget && (
            <div className="space-y-4 text-xs">
              <FormErrorBanner message={valError} />

              <div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    {validateTarget.owner
                      ? `${validateTarget.owner.firstname || ""} ${validateTarget.owner.lastname || ""} (${validateTarget.owner.email})`
                      : validateTarget.name}
                  </span>
                  <StatusBadge tone={STATUS_TONES[(validateTarget.status || "pending").toLowerCase()] || "warning"}>
                    {translateStatus(validateTarget.status || "pending")}
                  </StatusBadge>
                </div>
                {validateTarget.settings?.registration_request?.phone && (
                  <div className="font-mono text-[11px] text-muted">
                    {t("validatePhoneLabel", { defaultValue: "Phone" })}: {validateTarget.settings.registration_request.phone}
                    {validateTarget.settings.registration_request.notes
                      ? ` · ${t("notes", { defaultValue: "Notes" })}: ${validateTarget.settings.registration_request.notes}`
                      : ""}
                  </div>
                )}
                {validateTarget.settings?.registration_request?.enterprise_preferences && (
                  <div className="font-mono text-[11px] text-primary">
                    {t("validateEnterpriseReqLabel", { defaultValue: "Enterprise Request" })}:{" "}
                    {JSON.stringify(validateTarget.settings.registration_request.enterprise_preferences)}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="block font-medium text-foreground">{t("saasPlan")}</span>
                  <select
                    data-label="validate-plan-select"
                    value={valPlan}
                    onChange={(e) => handleValidatePlanChange(e.target.value)}
                    className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                  >
                    <option value="starter">{translatePlan("starter")}</option>
                    <option value="pro">{translatePlan("pro")}</option>
                    <option value="elearn">{translatePlan("elearn")}</option>
                    <option value="enterprise">{translatePlan("enterprise")}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-medium text-foreground">{t("billingCycle", { defaultValue: "Billing Cycle" })}</span>
                  <select
                    data-label="validate-cycle-select"
                    value={valCycle}
                    onChange={(e) => handleValidateCycleChange(e.target.value)}
                    className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                  >
                    <option value="monthly">{t("billingMonthly")}</option>
                    <option value="yearly">{t("billingAnnual")}</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block font-medium text-foreground">{t("saasMaxDepartments")}</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    data-label="validate-max-depts"
                    value={valMaxDepts}
                    onChange={(e) => setValMaxDepts(e.target.value)}
                    className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                  />
                </label>

                <label className="space-y-1">
                  <span className="block font-medium text-foreground">{t("studentsLabel")}</span>
                  <input
                    type="number"
                    min={10}
                    data-label="validate-max-students"
                    value={valMaxStudents}
                    onChange={(e) => setValMaxStudents(e.target.value)}
                    className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
                <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
                  <input
                    type="checkbox"
                    data-label="validate-record-payment"
                    checked={valRecordPayment}
                    onChange={(e) => setValRecordPayment(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-primary"
                  />
                  <span>{t("validateRecordPaymentLabel", { defaultValue: "Record initial subscription payment into Platform Wallet" })}</span>
                </label>

                {valRecordPayment && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="space-y-1">
                      <span className="block text-[11px] text-muted">{t("amount")} (DZD)</span>
                      <input
                        type="number"
                        min={1}
                        data-label="validate-payment-amount"
                        value={valAmount}
                        onChange={(e) => {
                          setValAmount(e.target.value);
                          if (valError) setValError("");
                        }}
                        className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-muted">{t("paymentMethodLabel")}</span>
                      <select
                        data-label="validate-payment-method"
                        value={valMethod}
                        onChange={(e) => setValMethod(e.target.value)}
                        className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                      >
                        <option value="bank_transfer">{t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" })}</option>
                        <option value="ccp">{t("paymentMethodCcp", { defaultValue: "CCP" })}</option>
                        <option value="baridimob">{t("paymentMethodBaridimob", { defaultValue: "BaridiMob" })}</option>
                        <option value="cash">{t("paymentMethodCash", { defaultValue: "Cash" })}</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="block text-[11px] text-muted">{t("discountPercent", { defaultValue: "Discount %" })}</span>
                      <input
                        type="number"
                        min={0}
                        max={90}
                        data-label="validate-discount-percent"
                        value={valDiscount}
                        onChange={(e) => setValDiscount(e.target.value)}
                        className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3"
                      />
                    </label>
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="block font-medium text-foreground">
                  {t("validationReasonLabel", { defaultValue: "Notes / Rejection Reason" })}
                </span>
                <textarea
                  rows={2}
                  data-label="validate-reason-input"
                  value={valReason}
                  onChange={(e) => setValReason(e.target.value)}
                  placeholder={t("validationReasonPlaceholder", { defaultValue: "Optional approval note or rejection reason..." })}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-md-outline-variant pt-3">
                <ActionButton
                  type="button"
                  variant="danger-subtle"
                  size="sm"
                  dataLabel="validate-reject-btn"
                  loading={valSaving}
                  onClick={() => handleValidationDecision("reject")}
                >
                  {t("rejectSchoolBtn", { defaultValue: "Reject" })}
                </ActionButton>

                <div className="flex flex-wrap items-center gap-2">
                  <ActionButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    dataLabel="validate-cancel-btn"
                    onClick={() => setValidateTarget(null)}
                    disabled={valSaving}
                  >
                    {t("cancel")}
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="outline"
                    size="sm"
                    dataLabel="validate-trial-btn"
                    loading={valSaving}
                    onClick={() => handleValidationDecision("trial")}
                  >
                    {t("approveTrialBtn", { defaultValue: "14-Day Trial" })}
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="primary"
                    size="sm"
                    dataLabel="validate-approve-btn"
                    loading={valSaving}
                    onClick={() => handleValidationDecision("approve")}
                  >
                    {t("approveActivateBtn", { defaultValue: "Approve & Activate" })}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}
        </Dialog>

        <div className="space-y-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SearchInput
              id="schools-search"
              data-label="schools-search-input"
              value={search}
              onChange={(val) => setSearch(val)}
              placeholder={t("saasSearchSchoolsPlaceholder")}
              className="flex-1 bg-md-surface-lowest"
            />
            <div className="flex items-center gap-2 text-xs text-muted">
              <span className="font-mono-num">
                {t("saasComplexesCountSummary", {
                  shown: filteredSchools.length,
                  total: schoolList.length,
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {VALIDATION_STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  data-label={`schools-filter-${st}`}
                  onClick={() => {
                    setStatusFilter(st);
                    if (st === "all") {
                      searchParams.delete("status");
                      setSearchParams(searchParams, { replace: true });
                    } else {
                      setSearchParams({ status: st }, { replace: true });
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-primary bg-primary text-on-primary"
                      : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                  }`}
                >
                  <span>{st === "all" ? t("all", { defaultValue: "All" }) : translateStatus(st)}</span>
                  <span className="font-mono-num opacity-80">({statusCounts[st] ?? 0})</span>
                </button>
              );
            })}
          </div>
        </div>

        {pageError && (
          <div className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <FormErrorBanner message={pageError} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload} className="shrink-0">
              <i className="fa-solid fa-rotate-right text-xs" aria-hidden="true" />
              <span>{t("retry")}</span>
            </ActionButton>
          </div>
        )}

        {isLoading && schoolList.length === 0 ? (
          <CardGridSkeleton
            count={6}
            columns={3}
            className="gap-5 md:grid-cols-2 xl:grid-cols-3"
          />
        ) : filteredSchools.length === 0 ? (
          <EmptyState
            title={search ? t("saasNoMatchingSchools") : t("saasNoSchoolsTitle")}
            description={
              search
                ? t("saasNoMatchingSchoolsDesc")
                : t("saasNoSchoolsEmptyDesc")
            }
            actionLabel={!search ? t("saasNewSchoolComplex") : undefined}
            onAction={!search ? openCreateModal : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredSchools.map((school) => {
              const isActive = String(school.id) === String(activeSchoolId);
              const isDeleting = deletingId === school.id;
              const isSwitchingThis = switchingSchoolId === school.id;
              const deptCount =
                school.departments_count ??
                (Array.isArray(school.departments) ? school.departments.length : 0);
              const planKey = (school.plan || "starter").toLowerCase();
              const statusKey = (school.status || "active").toLowerCase();

              return (
                <article
                  key={school.id}
                  data-label={`school-card-${school.id}`}
                  className={`flex flex-col overflow-hidden rounded-[24px] border transition-colors ${
                    isActive
                      ? "border-primary bg-md-primary-container/25"
                      : "border-md-outline-variant bg-md-surface-lowest"
                  }`}
                >
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-display text-lg font-bold text-foreground">
                            {school.name}
                          </h2>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-on-primary">
                              <i className="fa-solid fa-check text-xs" aria-hidden="true" />
                              {t("active")}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-muted">
                          <span dir="ltr" className="inline-block truncate">/{school.slug}</span>
                          {school.domain ? (
                            <span className="truncate">{school.domain}</span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <StatusBadge
                          data-label={`school-plan-badge-${school.id}`}
                          tone={PLAN_TONES[planKey] || "neutral"}
                        >
                          {translatePlan(school.plan || "starter")}
                        </StatusBadge>
                        <StatusBadge
                          data-label={`school-status-badge-${school.id}`}
                          tone={STATUS_TONES[statusKey] || "success"}
                        >
                          {translateStatus(school.status || "active")}
                        </StatusBadge>
                        {school.elearn_enabled ? (
                          <StatusBadge tone="info">E-Learn</StatusBadge>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted">
                      {school.tagline || school.description || (school.owner ? `${school.owner.firstname || ""} ${school.owner.lastname || ""} · ${school.owner.email || ""}` : t("saasNoTaglineProvided"))}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-border/80 py-2.5 text-xs text-muted">
                      <span className="font-mono-num inline-flex items-center gap-1.5 font-medium text-foreground">
                        <i className="fa-solid fa-sitemap text-primary" aria-hidden="true" />
                        {deptCount === 1
                          ? t("saasDeptCountOne", { count: deptCount })
                          : t("saasDeptCountMany", { count: deptCount })}
                      </span>
                      <span className="truncate text-xs text-muted">
                        {(() => {
                          const s = resolveModuleScopes(school);
                          const globals = MODULE_SCOPE_OPTIONS.filter((m) => s[m.key] === "global").map(
                            (m) => t(m.shortKey)
                          );
                          return globals.length
                            ? t("saasGlobalModulesList", { list: globals.join(", ") })
                            : t("saasAllModulesPerDept");
                        })()}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <ActionButton
                        variant={isActive ? "secondary" : "primary"}
                        size="sm"
                        dataLabel={`school-switch-btn-${school.id}`}
                        disabled={isActive || isSwitching}
                        loading={isSwitchingThis}
                        loadingText={t("saasSwitching")}
                        onClick={() => handleSwitchActive(school.id)}
                      >
                        <i className="fa-solid fa-right-left text-xs" aria-hidden="true" />
                        <span>{isActive ? t("saasCurrentActive") : t("saasSwitchActive")}</span>
                      </ActionButton>

                      <Link
                        to={`/saas/schools/${school.id}/departments`}
                        data-label={`school-departments-link-${school.id}`}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <i className="fa-solid fa-sitemap text-xs text-primary" aria-hidden="true" />
                        <span>{t("navDepartments")}</span>
                      </Link>

                      <Link
                        to={`/saas/pages?school_id=${school.id}`}
                        data-label={`school-pages-link-${school.id}`}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <i className="fa-solid fa-file-lines text-xs text-primary" aria-hidden="true" />
                        <span>{t("pages")}</span>
                      </Link>

                      <Link
                        to={`/s/${school.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-label={`school-live-link-${school.id}`}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span>{t("saasLiveSite")}</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-xs text-muted" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
                      {isSuperAdmin && statusKey === "pending" && (
                        <ActionButton
                          variant="primary"
                          size="sm"
                          dataLabel={`school-validate-btn-${school.id}`}
                          onClick={() => openValidateModal(school)}
                        >
                          <i className="fa-solid fa-shield-halved text-xs" aria-hidden="true" />
                          <span>{t("validateSchoolAction", { defaultValue: "Validate" })}</span>
                        </ActionButton>
                      )}
                      {isSuperAdmin && (statusKey === "active" || statusKey === "trial") && (
                        <ActionButton
                          variant="outline"
                          size="sm"
                          dataLabel={`school-suspend-btn-${school.id}`}
                          loading={statusBusyId === school.id}
                          onClick={() => handleQuickStatusChange(school, "suspend")}
                        >
                          <span>{t("suspendBtn", { defaultValue: "Suspend" })}</span>
                        </ActionButton>
                      )}
                      {isSuperAdmin && (statusKey === "suspended" || statusKey === "rejected") && (
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          dataLabel={`school-reactivate-btn-${school.id}`}
                          loading={statusBusyId === school.id}
                          onClick={() => handleQuickStatusChange(school, "reactivate")}
                        >
                          <span>{t("reactivateBtn", { defaultValue: "Reactivate" })}</span>
                        </ActionButton>
                      )}
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        dataLabel={`school-edit-btn-${school.id}`}
                        disabled={deletingId !== null}
                        onClick={() => openEditModal(school)}
                      >
                        <i className="fa-solid fa-pen-to-square text-xs" aria-hidden="true" />
                        <span>{t("saasEdit")}</span>
                      </ActionButton>
                      <ActionButton
                        variant="danger-subtle"
                        size="sm"
                        dataLabel={`school-delete-btn-${school.id}`}
                        disabled={deletingId !== null}
                        loading={isDeleting}
                        loadingText={t("saasDeleting")}
                        onClick={() => deleteSchool(school.id)}
                      >
                        <i className="fa-solid fa-trash text-xs" aria-hidden="true" />
                        <span>{t("builderDelete")}</span>
                      </ActionButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}

export default SchoolsManager;
