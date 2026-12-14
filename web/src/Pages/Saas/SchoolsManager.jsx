import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import {
  useDeleteSchool,
  useSchoolMutation,
  useSchools,
  useSwitchSchool,
} from "@/hooks/useSchools.js";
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
import { requiredString, validateSchema } from "@/utils/validation.js";

const PLAN_TONES = {
  starter: "neutral",
  pro: "primary",
  enterprise: "warning",
};

const STATUS_TONES = {
  active: "success",
  trial: "info",
  suspended: "danger",
};

const schoolFormSchema = z.object({
  name: requiredString("School name").max(255, "School name is too long"),
  slug: z
    .string()
    .trim()
    .max(120, "Slug must be 120 characters or fewer")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
      "Slug may only contain letters, numbers, dashes, and underscores"
    ),
  domain: z.string().trim().max(255, "Domain must be 255 characters or fewer"),
  tagline: z.string().trim().max(255, "Tagline must be 255 characters or fewer"),
  description: z.string().trim(),
  primary_color: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
      "Enter a valid hex color (e.g. #1d4ed8)"
    ),
  secondary_color: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
      "Enter a valid hex color (e.g. #f59e0b)"
    ),
  plan: z.enum(["starter", "pro", "enterprise"]),
  max_departments: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || (/^\d+$/.test(val) && Number(val) >= 1 && Number(val) <= 200),
      "Max departments must be a whole number between 1 and 200"
    ),
  seed_defaults: z.boolean().optional(),
  module_scopes: z
    .object({
      groups: z.enum(["department", "global"]),
      teachers: z.enum(["department", "global"]),
      library: z.enum(["department", "global"]),
      dawarat: z.enum(["department", "global"]),
    })
    .optional(),
});

const MODULE_SCOPE_OPTIONS = [
  { key: "groups", label: "Groups & Levels", help: "Academic cohorts, schedules & levels" },
  { key: "teachers", label: "Teachers", help: "Faculty roster & assignment splits" },
  { key: "library", label: "Library & Bookstore", help: "Catalog, stock SKUs & POS orders" },
  { key: "dawarat", label: "Dawarat", help: "Workshops, amphitheaters & QR tickets" },
];

function resolveModuleScopes(school) {
  const src = school?.module_scopes || school?.settings?.module_scopes || {};
  return {
    groups: src.groups === "global" ? "global" : "department",
    teachers: src.teachers === "global" ? "global" : "department",
    library: src.library === "department" ? "department" : "global",
    dawarat: src.dawarat === "department" ? "department" : "global",
  };
}

function buildInitialValues(school) {
  return {
    name: school?.name || "",
    slug: school?.slug || "",
    domain: school?.domain || "",
    tagline: school?.tagline || "",
    description: school?.description || "",
    primary_color: school?.primary_color || "#1d4ed8",
    secondary_color: school?.secondary_color || "#f59e0b",
    plan: school?.plan || "pro",
    max_departments:
      school?.max_departments !== undefined && school?.max_departments !== null
        ? String(school.max_departments)
        : "20",
    seed_defaults: true,
    module_scopes: resolveModuleScopes(school),
  };
}

function SchoolForm({ action, school, onClose }) {
  const isEdit = action === "edit";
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
      max_departments: v.max_departments ? Number(v.max_departments) : null,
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
            School name <span className="text-danger">*</span>
          </label>
          <input
            id="school-name"
            type="text"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="e.g. Al-Noor Educational Complex"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.name} />
        </div>

        <div>
          <label htmlFor="school-slug" className={labelClass}>
            URL slug
          </label>
          <input
            id="school-slug"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder="auto-generated-from-name"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="school-domain" className={labelClass}>
            Custom domain
          </label>
          <input
            id="school-domain"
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
            Tagline
          </label>
          <input
            id="school-tagline"
            type="text"
            value={form.tagline}
            onChange={(e) => updateField("tagline", e.target.value)}
            placeholder="Empowering learners from primary school to professional mastery"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.tagline} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="school-description" className={labelClass}>
            Description
          </label>
          <textarea
            id="school-description"
            rows={3}
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Overview of your school complex, mission, and programs..."
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.description} />
        </div>

        <div>
          <label htmlFor="school-primary-color" className={labelClass}>
            Primary color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label="Primary color picker"
              value={/^#[0-9A-Fa-f]{6}$/.test(form.primary_color) ? form.primary_color : "#1d4ed8"}
              onChange={(e) => updateField("primary_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-canvas p-1"
            />
            <input
              id="school-primary-color"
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
            Secondary color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label="Secondary color picker"
              value={/^#[0-9A-Fa-f]{6}$/.test(form.secondary_color) ? form.secondary_color : "#f59e0b"}
              onChange={(e) => updateField("secondary_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-canvas p-1"
            />
            <input
              id="school-secondary-color"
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
            Plan
          </label>
          <select
            id="school-plan"
            value={form.plan}
            onChange={(e) => updateField("plan", e.target.value)}
            className={inputClass}
          >
            <option value="starter">Starter</option>
            <option value="pro">Pro</option>
            <option value="enterprise">Enterprise</option>
          </select>
          <FieldError error={mergedFieldErrors.plan} />
        </div>

        <div>
          <label htmlFor="school-max-departments" className={labelClass}>
            Max departments
          </label>
          <input
            id="school-max-departments"
            type="number"
            min={1}
            max={200}
            value={form.max_departments}
            onChange={(e) => updateField("max_departments", e.target.value)}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.max_departments} />
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border pt-4">
        <div>
          <span className="block text-xs font-semibold text-foreground">
            Module Sharing Preferences
          </span>
          <span className="block text-xs text-muted">
            Choose whether each resource is isolated per department or shared globally across all departments in this complex.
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
                  <div className="text-xs font-medium text-foreground">{mod.label}</div>
                  <div className="text-xs text-muted">{mod.help}</div>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
                  <button
                    type="button"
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
                    Per Department
                  </button>
                  <button
                    type="button"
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
                    Global Shared
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!isEdit && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
          <input
            type="checkbox"
            checked={Boolean(form.seed_defaults)}
            onChange={(e) => updateField("seed_defaults", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <div>
            <span className="block text-sm font-medium text-foreground">
              Seed default departments &amp; starter landing pages
            </span>
            <span className="block text-xs text-muted">
              Automatically creates School, Academy, Profession, Dawarat, and Library departments with published Elementor starter pages.
            </span>
          </div>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <ActionButton variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </ActionButton>
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText={isEdit ? "Saving..." : "Creating..."}
        >
          {isEdit ? "Save Changes" : "Create School Complex"}
        </ActionButton>
      </div>
    </form>
  );
}

export function SchoolsManager() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [modalState, setModalState] = useState({ open: false, action: "add", school: null });
  const [switchingSchoolId, setSwitchingSchoolId] = useState(null);

  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const { schools, isLoading, error, reload } = useSchools({ perPage: "all" });
  const { deleteSchool, deletingId, error: deleteError } = useDeleteSchool();
  const { switchSchool, isPending: isSwitching, error: switchError } = useSwitchSchool();
  const pageError = error || deleteError || switchError;

  const schoolList = useMemo(
    () => (Array.isArray(schools) ? schools : schools?.data ?? []),
    [schools]
  );

  const filteredSchools = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return schoolList;
    return schoolList.filter((school) => {
      const haystack = [school.name, school.slug, school.tagline, school.domain, school.plan]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [schoolList, search]);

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

  return (
    <SafeBoundary variant="section" title="Schools Manager error">
      <div className="space-y-6">
        <Dialog
          open={modalState.open}
          onClose={closeModal}
          size="md"
          title={modalState.action === "edit" ? "Edit School Complex" : "New School Complex"}
          subtitle={
            modalState.action === "edit"
              ? "Update school branding, custom domain, and plan limits."
              : "Configure a new multi-tenant school complex."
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
            <ActionButton onClick={openCreateModal} className="shrink-0">
              <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
              <span>New School Complex</span>
            </ActionButton>
          }
        />

        <div className="flex flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            id="schools-search"
            value={search}
            onChange={(val) => setSearch(val)}
            placeholder="Search by school name, slug, domain, or plan..."
            className="flex-1 bg-md-surface-lowest"
          />
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="font-mono-num">
              {filteredSchools.length} of {schoolList.length} complexes
            </span>
          </div>
        </div>

        {pageError && (
          <div className="flex flex-col gap-3 rounded-lg border border-danger/30 bg-danger/10 p-3 sm:flex-row sm:items-center sm:justify-between">
            <FormErrorBanner message={pageError} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload} className="shrink-0">
              <i className="fa-solid fa-rotate-right text-xs" aria-hidden="true" />
              <span>Retry</span>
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
            title={search ? "No matching school complexes" : "No school complexes yet"}
            description={
              search
                ? "Try adjusting your search query to find the school complex you are looking for."
                : "Create your first school complex to organize departments and build landing pages."
            }
            actionLabel={!search ? "New School Complex" : undefined}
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
                              Active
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
                          tone={PLAN_TONES[planKey] || "neutral"}
                          className="capitalize"
                        >
                          {school.plan || "starter"}
                        </StatusBadge>
                        <StatusBadge
                          tone={STATUS_TONES[statusKey] || "success"}
                          className="capitalize"
                        >
                          {school.status || "active"}
                        </StatusBadge>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted">
                      {school.tagline || school.description || "No tagline provided."}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-border/80 py-2.5 text-xs text-muted">
                      <span className="font-mono-num inline-flex items-center gap-1.5 font-medium text-foreground">
                        <i className="fa-solid fa-sitemap text-primary" aria-hidden="true" />
                        {deptCount} {deptCount === 1 ? "Department" : "Departments"}
                      </span>
                      <span className="truncate text-xs text-muted">
                        {(() => {
                          const s = resolveModuleScopes(school);
                          const globals = MODULE_SCOPE_OPTIONS.filter((m) => s[m.key] === "global").map(
                            (m) => m.label.split(" ")[0]
                          );
                          return globals.length
                            ? `Global: ${globals.join(", ")}`
                            : "All modules per-department";
                        })()}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <ActionButton
                        variant={isActive ? "secondary" : "primary"}
                        size="sm"
                        disabled={isActive || isSwitching}
                        loading={isSwitchingThis}
                        loadingText="Switching..."
                        onClick={() => handleSwitchActive(school.id)}
                      >
                        <i className="fa-solid fa-right-left text-xs" aria-hidden="true" />
                        <span>{isActive ? "Current Active" : "Switch Active"}</span>
                      </ActionButton>

                      <Link
                        to={`/saas/schools/${school.id}/departments`}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <i className="fa-solid fa-sitemap text-xs text-primary" aria-hidden="true" />
                        <span>Departments</span>
                      </Link>

                      <Link
                        to={`/saas/pages?school_id=${school.id}`}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <i className="fa-solid fa-file-lines text-xs text-primary" aria-hidden="true" />
                        <span>Pages</span>
                      </Link>

                      <Link
                        to={`/s/${school.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span>Live Site</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-xs text-muted" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3">
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        disabled={deletingId !== null}
                        onClick={() => openEditModal(school)}
                      >
                        <i className="fa-solid fa-pen-to-square text-xs" aria-hidden="true" />
                        <span>Edit</span>
                      </ActionButton>
                      <ActionButton
                        variant="danger-subtle"
                        size="sm"
                        disabled={deletingId !== null}
                        loading={isDeleting}
                        loadingText="Deleting..."
                        onClick={() => deleteSchool(school.id)}
                      >
                        <i className="fa-solid fa-trash text-xs" aria-hidden="true" />
                        <span>Delete</span>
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
