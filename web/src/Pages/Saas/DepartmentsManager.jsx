import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { useSchools } from "@/hooks/useSchools.js";
import {
  useDeleteDepartment,
  useDepartmentMutation,
  useDepartments,
  useReorderDepartments,
} from "@/hooks/useDepartments.js";
import FormModal from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  CardGridSkeleton,
  FieldError,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import { requiredString, validateSchema } from "@/utils/validation.js";

const DEPARTMENT_TYPES = [
  { value: "school", label: "School", icon: "fa-solid fa-school", badge: "bg-primary/15 text-primary" },
  { value: "academy", label: "Academy", icon: "fa-solid fa-graduation-cap", badge: "bg-info/15 text-info" },
  { value: "profession", label: "Profession", icon: "fa-solid fa-briefcase", badge: "bg-success/15 text-success" },
  { value: "dawarat", label: "Dawarat", icon: "fa-solid fa-chalkboard-user", badge: "bg-warning/15 text-warning" },
  { value: "library", label: "Library", icon: "fa-solid fa-book", badge: "bg-secondary/15 text-foreground" },
  { value: "custom", label: "Custom", icon: "fa-solid fa-layer-group", badge: "bg-surface-elevated text-muted border border-border" },
];

const TYPE_META = Object.fromEntries(DEPARTMENT_TYPES.map((item) => [item.value, item]));

const ICON_PRESETS = [
  "fa-solid fa-school",
  "fa-solid fa-graduation-cap",
  "fa-solid fa-briefcase",
  "fa-solid fa-chalkboard-user",
  "fa-solid fa-book",
  "fa-solid fa-flask",
  "fa-solid fa-laptop-code",
  "fa-solid fa-layer-group",
];

const departmentFormSchema = z.object({
  name: requiredString("Department name").max(255, "Department name is too long"),
  slug: z
    .string()
    .trim()
    .max(120, "Slug must be 120 characters or fewer")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
      "Slug may only contain letters, numbers, dashes, and underscores"
    ),
  type: z.enum(["school", "academy", "profession", "dawarat", "library", "custom"]),
  description: z.string().trim(),
  icon: z.string().trim().max(100, "Icon class must be 100 characters or fewer"),
  accent_color: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
      "Enter a valid hex color (e.g. #1d4ed8)"
    ),
  is_active: z.boolean(),
  seed_landing_page: z.boolean().optional(),
});

function buildInitialValues(department, fallbackColor) {
  return {
    name: department?.name || "",
    slug: department?.slug || "",
    type: department?.type || "school",
    description: department?.description || "",
    icon: department?.icon || TYPE_META[department?.type || "school"]?.icon || "fa-solid fa-school",
    accent_color: department?.accent_color || fallbackColor || "#1d4ed8",
    is_active: department?.is_active !== undefined ? Boolean(department.is_active) : true,
    seed_landing_page: true,
  };
}

function resolveEditPageTarget(schoolId, dept) {
  if (dept?.home_page_id) {
    return `/builder/${dept.home_page_id}`;
  }
  if (Array.isArray(dept?.landing_pages) && dept.landing_pages.length > 0) {
    const homePage = dept.landing_pages.find((p) => p.is_home) || dept.landing_pages[0];
    if (homePage?.id) {
      return `/builder/${homePage.id}`;
    }
  }
  return `/saas/pages?school_id=${schoolId}&department_id=${dept.id}`;
}

function DepartmentForm({ schoolId, fallbackColor, action, department, onClose }) {
  const isEdit = action === "edit";
  const [form, setForm] = useState(() => buildInitialValues(department, fallbackColor));
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    reset,
  } = useDepartmentMutation(schoolId, action, department, onClose);

  useEffect(() => {
    setForm(buildInitialValues(department, fallbackColor));
    setClientErrors({});
    setClientBanner("");
    reset?.();
  }, [department, action, fallbackColor, reset]);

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
    const validation = validateSchema(departmentFormSchema, form);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    const v = validation.data;
    const payload = {
      name: v.name,
      slug: v.slug || null,
      type: v.type,
      description: v.description || null,
      icon: v.icon || null,
      accent_color: v.accent_color || fallbackColor || "#1d4ed8",
      is_active: Boolean(v.is_active),
      ...(isEdit ? {} : { seed_landing_page: Boolean(v.seed_landing_page) }),
    };

    await dispatch(payload);
  };

  const inputClass =
    "mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 max-w-xl space-y-4 sm:min-w-[360px]">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="dept-name" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Department Name <span className="text-danger">*</span>
          </label>
          <input
            id="dept-name"
            type="text"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="e.g. Science Academy"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.name} />
        </div>

        <div>
          <label htmlFor="dept-slug" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            URL Slug
          </label>
          <input
            id="dept-slug"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder="auto-generated"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="dept-type" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Department Type
          </label>
          <select
            id="dept-type"
            value={form.type}
            onChange={(e) => updateField("type", e.target.value)}
            className={inputClass}
          >
            {DEPARTMENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <FieldError error={mergedFieldErrors.type} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="dept-description" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Description
          </label>
          <textarea
            id="dept-description"
            rows={2}
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Describe what programs or services this department offers..."
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.description} />
        </div>

        <div>
          <label htmlFor="dept-accent-color" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Accent Color
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="color"
              aria-label="Accent color picker"
              value={/^#[0-9A-Fa-f]{6}$/.test(form.accent_color) ? form.accent_color : "#1d4ed8"}
              onChange={(e) => updateField("accent_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-canvas p-1"
            />
            <input
              id="dept-accent-color"
              type="text"
              value={form.accent_color}
              onChange={(e) => updateField("accent_color", e.target.value)}
              placeholder="#1d4ed8"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.accent_color} />
        </div>

        <div>
          <label htmlFor="dept-icon" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Icon Class
          </label>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-primary">
              <i className={form.icon || "fa-solid fa-layer-group"} />
            </span>
            <input
              id="dept-icon"
              type="text"
              value={form.icon}
              onChange={(e) => updateField("icon", e.target.value)}
              placeholder="fa-solid fa-school"
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <FieldError error={mergedFieldErrors.icon} />
        </div>

        <div className="sm:col-span-2">
          <p className="text-[11px] font-medium text-muted">Quick icon presets:</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ICON_PRESETS.map((presetIcon) => {
              const selected = form.icon === presetIcon;
              return (
                <button
                  key={presetIcon}
                  type="button"
                  onClick={() => updateField("icon", presetIcon)}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors ${
                    selected
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border bg-surface-elevated text-foreground hover:bg-accent"
                  }`}
                  title={presetIcon}
                >
                  <i className={presetIcon} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-elevated/50 px-3 py-2.5">
          <input
            type="checkbox"
            checked={Boolean(form.is_active)}
            onChange={(e) => updateField("is_active", e.target.checked)}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <span className="text-sm font-medium text-foreground">
            Active department (visible on public school portal)
          </span>
        </label>

        {!isEdit && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-elevated/50 px-3 py-2.5">
            <input
              type="checkbox"
              checked={Boolean(form.seed_landing_page)}
              onChange={(e) => updateField("seed_landing_page", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <div>
              <span className="block text-sm font-medium text-foreground">
                Seed starter landing page
              </span>
              <span className="block text-xs text-muted">
                Creates and publishes a starter Elementor landing page tailored to this department type.
              </span>
            </div>
          </label>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <ActionButton variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </ActionButton>
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText={isEdit ? "Saving..." : "Creating..."}
        >
          {isEdit ? "Save Changes" : "Create Department"}
        </ActionButton>
      </div>
    </form>
  );
}

export function DepartmentsManager() {
  const { t } = useTranslation();
  const { schoolId: routeSchoolId } = useParams();
  const navigate = useNavigate();
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);

  const { schools, isLoading: isLoadingSchools } = useSchools({ perPage: "all" });
  const schoolList = useMemo(
    () => (Array.isArray(schools) ? schools : schools?.data ?? []),
    [schools]
  );

  const [fallbackSchoolId, setFallbackSchoolId] = useState(
    () => routeSchoolId || activeSchoolId || ""
  );

  useEffect(() => {
    if (routeSchoolId) {
      setFallbackSchoolId(routeSchoolId);
    } else if (activeSchoolId) {
      setFallbackSchoolId(activeSchoolId);
    } else if (schoolList.length > 0) {
      setFallbackSchoolId((prev) => prev || schoolList[0].id);
    }
  }, [routeSchoolId, activeSchoolId, schoolList]);

  const effectiveSchoolId = routeSchoolId || fallbackSchoolId || activeSchoolId || schoolList[0]?.id || "";

  const currentSchool = useMemo(
    () => schoolList.find((s) => String(s.id) === String(effectiveSchoolId)) || null,
    [schoolList, effectiveSchoolId]
  );

  const { departments, isLoading, error, reload } = useDepartments(effectiveSchoolId);
  const { deleteDepartment, deletingId, error: deleteError } = useDeleteDepartment(effectiveSchoolId);
  const { reorder, isPending: isReordering, error: reorderError } = useReorderDepartments(effectiveSchoolId);
  const pageError = error || deleteError || reorderError;

  const [modalState, setModalState] = useState({ open: false, action: "add", department: null });

  const sortedDepartments = useMemo(() => {
    const list = Array.isArray(departments) ? [...departments] : [];
    return list.sort((a, b) => {
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.created_at || "").localeCompare(String(b.created_at || ""));
    });
  }, [departments]);

  const handleSchoolChange = (nextSchoolId) => {
    setFallbackSchoolId(nextSchoolId);
    if (routeSchoolId) {
      navigate(`/saas/schools/${nextSchoolId}/departments`);
    }
  };

  const handleMove = async (index, direction) => {
    const targetIndex = index + direction;
    if (
      isReordering ||
      targetIndex < 0 ||
      targetIndex >= sortedDepartments.length
    ) {
      return;
    }
    const nextList = [...sortedDepartments];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);
    await reorder(nextList.map((dept) => dept.id));
  };

  const openCreateModal = () =>
    setModalState({ open: true, action: "add", department: null });
  const openEditModal = (department) =>
    setModalState({ open: true, action: "edit", department });
  const closeModal = () =>
    setModalState({ open: false, action: "add", department: null });

  return (
    <SafeBoundary variant="section" title="Departments Manager error">
      <div className="space-y-6">
        {modalState.open && effectiveSchoolId && (
          <FormModal
            hide={closeModal}
            title={modalState.action === "edit" ? "Edit Department" : "New Department"}
          >
            <DepartmentForm
              schoolId={effectiveSchoolId}
              fallbackColor={currentSchool?.primary_color}
              action={modalState.action}
              department={modalState.department}
              onClose={closeModal}
            />
          </FormModal>
        )}

        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-end">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Link to="/saas/schools" className="font-medium hover:text-primary">
                {t("schoolComplexes")}
              </Link>
              <i className="fa-solid fa-chevron-right text-[9px] rtl:rotate-180" />
              <span className="font-semibold text-foreground">
                {currentSchool?.name || t("navDepartments")}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {t("navDepartments")}
            </h1>
            <p className="text-sm text-muted">
              Organize school divisions, reorder navigation sequence, and customize landing pages.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {schoolList.length > 1 && (
              <select
                aria-label="Select school complex"
                value={effectiveSchoolId}
                onChange={(e) => handleSchoolChange(e.target.value)}
                className="h-9 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-none"
              >
                {schoolList.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            )}

            {effectiveSchoolId && (
              <Link
                to={`/saas/pages?school_id=${effectiveSchoolId}`}
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <i className="fa-solid fa-file-lines text-xs text-primary" />
                <span>All Pages</span>
              </Link>
            )}

            <ActionButton
              onClick={openCreateModal}
              disabled={!effectiveSchoolId}
              className="h-9"
            >
              <i className="fa-solid fa-plus text-xs" />
              <span>New Department</span>
            </ActionButton>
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

        {!effectiveSchoolId && !isLoadingSchools ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <i className="fa-solid fa-building-columns text-lg" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              Select or create a school complex first
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Departments belong to a school complex. Head to School Complexes to create or choose one.
            </p>
            <Link
              to="/saas/schools"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>Go to School Complexes</span>
            </Link>
          </div>
        ) : (isLoading || isLoadingSchools) && sortedDepartments.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : sortedDepartments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <i className="fa-solid fa-sitemap text-lg" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              No departments yet
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Create your first department (School, Academy, Dawarat, Profession, or Library) for{" "}
              {currentSchool?.name || "this complex"}.
            </p>
            <ActionButton onClick={openCreateModal} className="mt-5">
              <i className="fa-solid fa-plus text-xs" />
              <span>New Department</span>
            </ActionButton>
          </div>
        ) : (
          <div className="space-y-3">
            {isReordering && (
              <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-medium text-primary">
                <InlineSpinner className="h-3.5 w-3.5" />
                <span>Saving department order...</span>
              </div>
            )}

            {sortedDepartments.map((dept, index) => {
              const typeInfo = TYPE_META[dept.type] || TYPE_META.custom;
              const accent = dept.accent_color || currentSchool?.primary_color || "#1d4ed8";
              const isDeleting = deletingId === dept.id;
              const editPageUrl = resolveEditPageTarget(effectiveSchoolId, dept);
              const liveUrl =
                currentSchool?.slug && dept.slug
                  ? `/s/${currentSchool.slug}/${dept.slug}`
                  : null;

              return (
                <div
                  key={dept.id}
                  className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/40 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <div className="flex flex-col items-center gap-1 pt-0.5">
                      <button
                        type="button"
                        disabled={isReordering || index === 0}
                        onClick={() => handleMove(index, -1)}
                        aria-label={`Move ${dept.name} up`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface-elevated text-xs text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <i className="fa-solid fa-chevron-up text-[10px]" />
                      </button>
                      <span className="text-[10px] font-semibold text-muted">
                        #{index + 1}
                      </span>
                      <button
                        type="button"
                        disabled={isReordering || index === sortedDepartments.length - 1}
                        onClick={() => handleMove(index, 1)}
                        aria-label={`Move ${dept.name} down`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface-elevated text-xs text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <i className="fa-solid fa-chevron-down text-[10px]" />
                      </button>
                    </div>

                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-white shadow-xs"
                      style={{ backgroundColor: accent }}
                    >
                      <i className={dept.icon || typeInfo.icon} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-base font-bold text-foreground">
                          {dept.name}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${typeInfo.badge}`}
                        >
                          {dept.type || "custom"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            dept.is_active
                              ? "bg-success/15 text-success"
                              : "bg-surface-elevated text-muted"
                          }`}
                        >
                          {dept.is_active ? "Active" : "Inactive"}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2 py-0.5 font-mono text-[10px] text-muted"
                          title={`Accent color: ${accent}`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: accent }}
                          />
                          {accent}
                        </span>
                      </div>

                      <p className="mt-0.5 truncate font-mono text-xs text-muted">
                        /{dept.slug}
                        {dept.landing_pages_count !== undefined
                          ? ` · ${dept.landing_pages_count} ${
                              dept.landing_pages_count === 1 ? "page" : "pages"
                            }`
                          : ""}
                      </p>

                      {dept.description ? (
                        <p className="mt-1.5 line-clamp-2 text-sm text-muted">
                          {dept.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-3 lg:border-t-0 lg:pt-0">
                    <Link
                      to={editPageUrl}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                    >
                      <i className="fa-solid fa-wand-magic-sparkles text-[11px]" />
                      <span>Edit Landing Page</span>
                    </Link>

                    {liveUrl && (
                      <Link
                        to={liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                      >
                        <span>View Live</span>
                        <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-muted" />
                      </Link>
                    )}

                    <ActionButton
                      variant="secondary"
                      disabled={deletingId !== null}
                      onClick={() => openEditModal(dept)}
                      className="px-3 py-1.5 text-xs"
                    >
                      <i className="fa-solid fa-pen-to-square text-[11px]" />
                      <span>Edit</span>
                    </ActionButton>

                    <ActionButton
                      variant="ghost"
                      disabled={deletingId !== null}
                      loading={isDeleting}
                      loadingText="Deleting..."
                      onClick={() => deleteDepartment(dept.id)}
                      className="px-3 py-1.5 text-xs text-danger hover:bg-danger/10"
                    >
                      <i className="fa-solid fa-trash text-[11px]" />
                      <span>Delete</span>
                    </ActionButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}

export default DepartmentsManager;
