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
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { requiredString, validateSchema } from "@/utils/validation.js";

const DEPARTMENT_TYPES = [
  { value: "school", label: "School", icon: "fa-solid fa-school", tone: "primary" },
  { value: "academy", label: "Academy", icon: "fa-solid fa-graduation-cap", tone: "info" },
  { value: "profession", label: "Profession", icon: "fa-solid fa-briefcase", tone: "success" },
  { value: "dawarat", label: "Dawarat", icon: "fa-solid fa-chalkboard-user", tone: "warning" },
  { value: "library", label: "Library", icon: "fa-solid fa-book", tone: "neutral" },
  { value: "custom", label: "Custom", icon: "fa-solid fa-layer-group", tone: "neutral" },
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
    icon:
      department?.icon ||
      TYPE_META[department?.type || "school"]?.icon ||
      "fa-solid fa-school",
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
    "mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
  const labelClass = "block text-xs font-medium text-foreground";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 space-y-4">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="dept-name" className={labelClass}>
            Department name <span className="text-danger">*</span>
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
          <label htmlFor="dept-slug" className={labelClass}>
            URL slug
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
          <label htmlFor="dept-type" className={labelClass}>
            Department type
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
          <label htmlFor="dept-description" className={labelClass}>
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
          <label htmlFor="dept-accent-color" className={labelClass}>
            Accent color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label="Accent color picker"
              value={/^#[0-9A-Fa-f]{6}$/.test(form.accent_color) ? form.accent_color : "#1d4ed8"}
              onChange={(e) => updateField("accent_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-md-outline-variant bg-md-surface-lowest p-1 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <input
              id="dept-accent-color"
              type="text"
              value={form.accent_color}
              onChange={(e) => updateField("accent_color", e.target.value)}
              placeholder="#1d4ed8"
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 font-mono text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <FieldError error={mergedFieldErrors.accent_color} />
        </div>

        <div>
          <label htmlFor="dept-icon" className={labelClass}>
            Icon class
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-md-outline-variant bg-md-primary-container leading-none text-md-on-primary-container">
              <i className={form.icon || "fa-solid fa-layer-group"} aria-hidden="true" />
            </span>
            <input
              id="dept-icon"
              type="text"
              value={form.icon}
              onChange={(e) => updateField("icon", e.target.value)}
              placeholder="fa-solid fa-school"
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 font-mono text-xs text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <FieldError error={mergedFieldErrors.icon} />
        </div>

        <div className="sm:col-span-2">
          <p className="text-xs font-medium text-muted">Quick icon presets</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ICON_PRESETS.map((presetIcon) => {
              const selected = form.icon === presetIcon;
              return (
                <ActionButton
                  key={presetIcon}
                  type="button"
                  size="icon"
                  variant={selected ? "primary" : "secondary"}
                  aria-pressed={selected}
                  aria-label={`Select icon ${presetIcon}`}
                  title={presetIcon}
                  onClick={() => updateField("icon", presetIcon)}
                >
                  <i className={presetIcon} aria-hidden="true" />
                </ActionButton>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-3">
          <input
            type="checkbox"
            checked={Boolean(form.is_active)}
            onChange={(e) => updateField("is_active", e.target.checked)}
            className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
          />
          <span className="text-sm font-medium text-foreground">
            Active department (visible on public school portal)
          </span>
        </label>

        {!isEdit && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-3">
            <input
              type="checkbox"
              checked={Boolean(form.seed_landing_page)}
              onChange={(e) => updateField("seed_landing_page", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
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

      <div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-4">
        <ActionButton variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </ActionButton>
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText={isEdit ? "Saving..." : "Creating..."}
        >
          {isEdit ? "Save changes" : "Create department"}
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

  const effectiveSchoolId =
    routeSchoolId || fallbackSchoolId || activeSchoolId || schoolList[0]?.id || "";

  const currentSchool = useMemo(
    () => schoolList.find((s) => String(s.id) === String(effectiveSchoolId)) || null,
    [schoolList, effectiveSchoolId]
  );

  const { departments, isLoading, error, reload } = useDepartments(effectiveSchoolId);
  const {
    deleteDepartment,
    deletingId,
    error: deleteError,
  } = useDeleteDepartment(effectiveSchoolId);
  const {
    reorder,
    isPending: isReordering,
    error: reorderError,
  } = useReorderDepartments(effectiveSchoolId);
  const pageError = error || deleteError || reorderError;

  const [modalState, setModalState] = useState({
    open: false,
    action: "add",
    department: null,
  });
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const sortedDepartments = useMemo(() => {
    const list = Array.isArray(departments) ? [...departments] : [];
    return list.sort((a, b) => {
      const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.created_at || "").localeCompare(String(b.created_at || ""));
    });
  }, [departments]);

  const isFiltered = Boolean(
    search.trim() || typeFilter !== "all" || statusFilter !== "all"
  );

  const filteredDepartments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return sortedDepartments.filter((dept) => {
      if (typeFilter !== "all" && (dept.type || "custom") !== typeFilter) {
        return false;
      }
      if (statusFilter === "active" && !dept.is_active) {
        return false;
      }
      if (statusFilter === "inactive" && dept.is_active) {
        return false;
      }
      if (!term) return true;
      const haystack = [dept.name, dept.slug, dept.type, dept.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(term);
    });
  }, [sortedDepartments, search, typeFilter, statusFilter]);

  const orderIndexMap = useMemo(() => {
    const map = new Map();
    sortedDepartments.forEach((dept, idx) => {
      map.set(dept.id, idx);
    });
    return map;
  }, [sortedDepartments]);

  const handleSchoolChange = (nextSchoolId) => {
    setFallbackSchoolId(nextSchoolId);
    if (routeSchoolId) {
      navigate(`/saas/schools/${nextSchoolId}/departments`);
    }
  };

  const handleMove = async (deptId, direction) => {
    const index = orderIndexMap.get(deptId);
    if (index === undefined) return;
    const targetIndex = index + direction;
    if (
      isReordering ||
      isFiltered ||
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

  const columns = [
    {
      key: "order",
      header: "Order",
      align: "center",
      skeletonWidth: "w-16",
      render: (dept) => {
        const orderIndex = orderIndexMap.get(dept.id) ?? 0;
        const canMoveUp = !isReordering && !isFiltered && orderIndex > 0;
        const canMoveDown =
          !isReordering && !isFiltered && orderIndex < sortedDepartments.length - 1;
        return (
          <div className="inline-flex items-center justify-center gap-1">
            <IconButton
              tone="neutral"
              size="sm"
              disabled={!canMoveUp}
              onClick={() => handleMove(dept.id, -1)}
              aria-label={`Move ${dept.name} up`}
              title={isFiltered ? "Clear filters to reorder" : `Move ${dept.name} up`}
            >
              <i className="fa-solid fa-chevron-up text-xs" aria-hidden="true" />
            </IconButton>
            <span className="font-mono-num min-w-[1.75rem] text-center text-xs font-semibold text-muted">
              #{orderIndex + 1}
            </span>
            <IconButton
              tone="neutral"
              size="sm"
              disabled={!canMoveDown}
              onClick={() => handleMove(dept.id, 1)}
              aria-label={`Move ${dept.name} down`}
              title={isFiltered ? "Clear filters to reorder" : `Move ${dept.name} down`}
            >
              <i className="fa-solid fa-chevron-down text-xs" aria-hidden="true" />
            </IconButton>
          </div>
        );
      },
    },
    {
      key: "name",
      header: "Department",
      nowrap: false,
      skeletonWidth: "w-56",
      render: (dept) => {
        const typeInfo = TYPE_META[dept.type] || TYPE_META.custom;
        const accent = dept.accent_color || currentSchool?.primary_color || "#1d4ed8";
        return (
          <div className="flex min-w-[220px] items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-md-outline-variant leading-none text-white"
              style={{ backgroundColor: accent }}
            >
              <i className={dept.icon || typeInfo.icon} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-sm font-semibold text-foreground">
                {dept.name}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-muted">
                <span dir="ltr" className="truncate">/{dept.slug}</span>
                {dept.landing_pages_count !== undefined && (
                  <span className="font-mono-num">
                    {dept.landing_pages_count}{" "}
                    {dept.landing_pages_count === 1 ? "page" : "pages"}
                  </span>
                )}
              </div>
              {dept.description ? (
                <p className="mt-1 line-clamp-1 text-xs text-muted">
                  {dept.description}
                </p>
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      key: "type",
      header: "Type",
      skeletonWidth: "w-20",
      render: (dept) => {
        const typeInfo = TYPE_META[dept.type] || TYPE_META.custom;
        return (
          <StatusBadge tone={typeInfo.tone}>
            <i className={`${typeInfo.icon} text-xs`} aria-hidden="true" />
            <span>{typeInfo.label}</span>
          </StatusBadge>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      skeletonWidth: "w-20",
      render: (dept) => (
        <StatusBadge tone={dept.is_active ? "success" : "neutral"}>
          {dept.is_active ? "Active" : "Inactive"}
        </StatusBadge>
      ),
    },
    {
      key: "accent",
      header: "Accent",
      skeletonWidth: "w-24",
      render: (dept) => {
        const accent = dept.accent_color || currentSchool?.primary_color || "#1d4ed8";
        return (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 font-mono text-xs text-foreground"
            title={`Accent color: ${accent}`}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-md-outline-variant/60"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            <span>{accent}</span>
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      type: "actions",
      align: "end",
      skeletonActions: 4,
      render: (dept) => {
        const isDeleting = deletingId === dept.id;
        const editPageUrl = resolveEditPageTarget(effectiveSchoolId, dept);
        const liveUrl =
          currentSchool?.slug && dept.slug
            ? `/s/${currentSchool.slug}/${dept.slug}`
            : null;

        return (
          <>
            <Link
              to={editPageUrl}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <i className="fa-solid fa-wand-magic-sparkles text-xs" aria-hidden="true" />
              <span>Edit landing page</span>
            </Link>

            {liveUrl ? (
              <Link
                to={liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`View ${dept.name} live`}
                title="View live"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-xs leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <i className="fa-solid fa-arrow-up-right-from-square text-xs" aria-hidden="true" />
              </Link>
            ) : null}

            <IconButton
              tone="warning"
              size="md"
              aria-label={`Edit ${dept.name}`}
              title="Edit"
              disabled={deletingId !== null}
              onClick={() => openEditModal(dept)}
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
            </IconButton>

            <IconButton
              tone="danger"
              size="md"
              aria-label={`Delete ${dept.name}`}
              title="Delete"
              loading={isDeleting}
              disabled={deletingId !== null}
              onClick={() => deleteDepartment(dept.id)}
            >
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </IconButton>
          </>
        );
      },
    },
  ];

  const selectClass =
    "h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

  return (
    <SafeBoundary variant="section" title="Departments Manager error">
      <div className="space-y-6">
        <Dialog
          open={Boolean(modalState.open && effectiveSchoolId)}
          onClose={closeModal}
          size="md"
          title={modalState.action === "edit" ? "Edit department" : "New department"}
          subtitle={currentSchool?.name || undefined}
        >
          <DepartmentForm
            schoolId={effectiveSchoolId}
            fallbackColor={currentSchool?.primary_color}
            action={modalState.action}
            department={modalState.department}
            onClose={closeModal}
          />
        </Dialog>

        <div className="flex flex-col justify-between gap-4 border-b border-md-outline-variant pb-5 lg:flex-row lg:items-end">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Link to="/saas/schools" className="font-medium hover:text-primary">
                {t("schoolComplexes")}
              </Link>
              <i
                className="fa-solid fa-chevron-right text-xs opacity-70 rtl:rotate-180"
                aria-hidden="true"
              />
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
                className={selectClass}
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
                className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <i className="fa-solid fa-file-lines text-xs text-primary" aria-hidden="true" />
                <span>All pages</span>
              </Link>
            )}
          </div>
        </div>

        {!effectiveSchoolId && !isLoadingSchools ? (
          <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
              <i className="fa-solid fa-building-columns text-lg" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              Select or create a school complex first
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Departments belong to a school complex. Head to School Complexes to create or choose one.
            </p>
            <Link
              to="/saas/schools"
              className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>Go to school complexes</span>
            </Link>
          </div>
        ) : (
          <DataTable
            title="Departments"
            subtitle={
              currentSchool?.name
                ? `Divisions and navigation order for ${currentSchool.name}`
                : "School complex divisions and landing page entry points"
            }
            headerActions={
              <div className="flex flex-wrap items-center gap-2">
                {isReordering && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-md-primary-container px-3 py-1 text-xs font-medium text-md-on-primary-container">
                    <InlineSpinner className="h-3.5 w-3.5" />
                    <span>Saving order...</span>
                  </span>
                )}
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={openCreateModal}
                  disabled={!effectiveSchoolId}
                >
                  <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                  <span>New department</span>
                </ActionButton>
              </div>
            }
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search departments..."
            searchId="departments-search"
            toolbar={
              <>
                <div>
                  <label
                    htmlFor="departments-type-filter"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    Department type
                  </label>
                  <select
                    id="departments-type-filter"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className={selectClass}
                  >
                    <option value="all">All types</option>
                    {DEPARTMENT_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="departments-status-filter"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    Status
                  </label>
                  <select
                    id="departments-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={selectClass}
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </>
            }
            error={pageError}
            onRetry={reload}
            loading={(isLoading || isLoadingSchools) && sortedDepartments.length === 0}
            skeletonRows={5}
            columns={columns}
            data={filteredDepartments}
            rowKey={(dept, idx) => dept.id ?? idx}
            emptyTitle={isFiltered ? "No matching departments" : "No departments yet"}
            emptyDescription={
              isFiltered
                ? "Try adjusting your search or filter criteria."
                : `Create your first department (School, Academy, Dawarat, Profession, or Library) for ${
                    currentSchool?.name || "this complex"
                  }.`
            }
            emptyActionLabel={!isFiltered ? "New department" : undefined}
            onEmptyAction={!isFiltered ? openCreateModal : undefined}
          />
        )}
      </div>
    </SafeBoundary>
  );
}

export default DepartmentsManager;
