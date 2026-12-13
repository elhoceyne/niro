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
import FormModal from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  CardGridSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { requiredString, validateSchema } from "@/utils/validation.js";

const PLAN_BADGE_CLASSES = {
  starter: "border-border bg-surface-elevated text-muted",
  pro: "border-primary/30 bg-primary/10 text-primary",
  enterprise: "border-warning/30 bg-warning/10 text-warning",
};

const STATUS_BADGE_CLASSES = {
  active: "bg-success/15 text-success",
  trial: "bg-info/15 text-info",
  suspended: "bg-danger/15 text-danger",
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
});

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
      ...(isEdit ? {} : { seed_defaults: Boolean(v.seed_defaults) }),
    };

    await dispatch(payload);
  };

  const inputClass =
    "mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 max-w-2xl space-y-4 sm:min-w-[420px]">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="school-name" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            School Name <span className="text-danger">*</span>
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
          <label htmlFor="school-slug" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            URL Slug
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
          <label htmlFor="school-domain" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Custom Domain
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
          <label htmlFor="school-tagline" className="block text-xs font-semibold uppercase tracking-wide text-muted">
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
          <label htmlFor="school-description" className="block text-xs font-semibold uppercase tracking-wide text-muted">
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
          <label htmlFor="school-primary-color" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Primary Color
          </label>
          <div className="mt-1 flex items-center gap-2">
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
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.primary_color} />
        </div>

        <div>
          <label htmlFor="school-secondary-color" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Secondary Color
          </label>
          <div className="mt-1 flex items-center gap-2">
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
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.secondary_color} />
        </div>

        <div>
          <label htmlFor="school-plan" className="block text-xs font-semibold uppercase tracking-wide text-muted">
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
          <label htmlFor="school-max-departments" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Max Departments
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

      {!isEdit && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-elevated/60 p-3">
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

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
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
        {modalState.open && (
          <FormModal
            hide={closeModal}
            title={modalState.action === "edit" ? "Edit School Complex" : "New School Complex"}
          >
            <SchoolForm
              action={modalState.action}
              school={modalState.school}
              onClose={closeModal}
            />
          </FormModal>
        )}

        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {t("schoolComplexes")}
            </h1>
            <p className="text-sm text-muted">
              {t("noSchoolsDesc")}
            </p>
          </div>
          <ActionButton onClick={openCreateModal} className="shrink-0">
            <i className="fa-solid fa-plus text-xs" />
            <span>New School Complex</span>
          </ActionButton>
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-xs text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by school name, slug, domain, or plan..."
              className="w-full rounded-md border border-border bg-canvas py-2 ps-9 pe-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              >
                <i className="fa-solid fa-xmark text-xs" />
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>
              {filteredSchools.length} of {schoolList.length} complexes
            </span>
          </div>
        </div>

        {pageError && (
          <div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 sm:flex-row sm:items-center sm:justify-between">
            <FormErrorBanner message={pageError} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" onClick={reload} className="shrink-0">
              <i className="fa-solid fa-rotate-right text-xs" />
              <span>Retry</span>
            </ActionButton>
          </div>
        )}

        {isLoading && schoolList.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : filteredSchools.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <i className="fa-solid fa-school text-lg" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              {search ? "No matching school complexes" : "No school complexes yet"}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              {search
                ? "Try adjusting your search query to find the school complex you are looking for."
                : "Create your first school complex to organize departments and build landing pages."}
            </p>
            {!search && (
              <ActionButton onClick={openCreateModal} className="mt-5">
                <i className="fa-solid fa-plus text-xs" />
                <span>New School Complex</span>
              </ActionButton>
            )}
          </div>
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
                  className={`flex flex-col overflow-hidden rounded-lg border bg-surface transition-colors ${
                    isActive ? "border-primary ring-1 ring-primary/30" : "border-border"
                  }`}
                >
                  <div
                    className="h-2 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${
                        school.primary_color || "#1d4ed8"
                      } 0%, ${school.secondary_color || "#f59e0b"} 100%)`,
                    }}
                  />

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-display text-lg font-bold text-foreground">
                            {school.name}
                          </h2>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-primary">
                              <i className="fa-solid fa-check text-[9px]" />
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-muted">
                          <span dir="ltr" className="inline-block">/{school.slug}</span>
                          {school.domain ? ` · ${school.domain}` : ""}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            PLAN_BADGE_CLASSES[planKey] || PLAN_BADGE_CLASSES.starter
                          }`}
                        >
                          {school.plan || "starter"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                            STATUS_BADGE_CLASSES[statusKey] || STATUS_BADGE_CLASSES.active
                          }`}
                        >
                          {school.status || "active"}
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-muted">
                      {school.tagline || school.description || "No tagline provided."}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-border/80 py-2.5 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                        <i className="fa-solid fa-sitemap text-primary" />
                        {deptCount} {deptCount === 1 ? "Department" : "Departments"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-3 w-3 rounded-full border border-border"
                          style={{ backgroundColor: school.primary_color || "#1d4ed8" }}
                        />
                        <span
                          className="h-3 w-3 rounded-full border border-border"
                          style={{ backgroundColor: school.secondary_color || "#f59e0b" }}
                        />
                        <span>Brand Colors</span>
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <ActionButton
                        variant={isActive ? "secondary" : "primary"}
                        disabled={isActive || isSwitching}
                        loading={isSwitchingThis}
                        loadingText="Switching..."
                        onClick={() => handleSwitchActive(school.id)}
                        className="px-3 py-1.5 text-xs"
                      >
                        <i className="fa-solid fa-right-left text-[11px]" />
                        <span>{isActive ? "Current Active" : "Switch Active"}</span>
                      </ActionButton>

                      <Link
                        to={`/saas/schools/${school.id}/departments`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        <i className="fa-solid fa-sitemap text-[11px] text-primary" />
                        <span>Departments</span>
                      </Link>

                      <Link
                        to={`/saas/pages?school_id=${school.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        <i className="fa-solid fa-file-lines text-[11px] text-primary" />
                        <span>Pages</span>
                      </Link>

                      <Link
                        to={`/s/${school.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        <span>Live Site</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-muted" />
                      </Link>
                    </div>

                    <div className="mt-3 flex items-center justify-end gap-2 border-t border-border/60 pt-3">
                      <ActionButton
                        variant="ghost"
                        disabled={deletingId !== null}
                        onClick={() => openEditModal(school)}
                        className="px-2.5 py-1.5 text-xs"
                      >
                        <i className="fa-solid fa-pen-to-square text-[11px]" />
                        <span>Edit</span>
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        disabled={deletingId !== null}
                        loading={isDeleting}
                        loadingText="Deleting..."
                        onClick={() => deleteSchool(school.id)}
                        className="px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10"
                      >
                        <i className="fa-solid fa-trash text-[11px]" />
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
