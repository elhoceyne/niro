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
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { translateStatus } from "@/utils/i18nDynamic.js";
import { validateSchema } from "@/utils/validation.js";

const DEPARTMENT_TYPES = [
  { value: "school", labelKey: "saasDeptType_school", icon: "fa-solid fa-school", tone: "primary" },
  { value: "academy", labelKey: "saasDeptType_academy", icon: "fa-solid fa-graduation-cap", tone: "info" },
  { value: "profession", labelKey: "saasDeptType_profession", icon: "fa-solid fa-briefcase", tone: "success" },
  { value: "dawarat", labelKey: "saasDeptType_dawarat", icon: "fa-solid fa-chalkboard-user", tone: "warning" },
  { value: "library", labelKey: "saasDeptType_library", icon: "fa-solid fa-book", tone: "neutral" },
  { value: "custom", labelKey: "saasDeptType_custom", icon: "fa-solid fa-layer-group", tone: "neutral" },
];

const TYPE_META = Object.fromEntries(DEPARTMENT_TYPES.map((item) => [item.value, item]));

const ICON_PRESETS = [
  { icon: "fa-solid fa-school", labelKey: "saasIconSchool", defaultLabel: "School" },
  { icon: "fa-solid fa-graduation-cap", labelKey: "saasIconAcademy", defaultLabel: "Graduation cap" },
  { icon: "fa-solid fa-briefcase", labelKey: "saasIconBriefcase", defaultLabel: "Briefcase" },
  { icon: "fa-solid fa-chalkboard-user", labelKey: "saasIconClassroom", defaultLabel: "Classroom" },
  { icon: "fa-solid fa-book", labelKey: "saasIconBook", defaultLabel: "Book" },
  { icon: "fa-solid fa-flask", labelKey: "saasIconFlask", defaultLabel: "Science flask" },
  { icon: "fa-solid fa-laptop-code", labelKey: "saasIconLaptop", defaultLabel: "Laptop code" },
  { icon: "fa-solid fa-layer-group", labelKey: "saasIconLayers", defaultLabel: "Layers" },
];

function buildDepartmentFormSchema(t) {
  return z.object({
    name: z
      .string({ error: t("saasDeptNameRequired") })
      .trim()
      .min(1, t("saasDeptNameRequired"))
      .max(255, t("saasDeptNameTooLong")),
    slug: z
      .string()
      .trim()
      .max(120, t("saasSlugMaxLength"))
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
        t("saasSlugInvalidChars")
      ),
    type: z.enum(["school", "academy", "profession", "dawarat", "library", "custom"]),
    description: z.string().trim(),
    icon: z.string().trim().max(100, t("saasIconClassMaxLength")),
    accent_color: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || /^#[0-9A-Fa-f]{3,8}$/.test(val),
        t("saasInvalidHexPrimary")
      ),
    is_active: z.boolean(),
    location_type: z.enum(["physical", "virtual"]).default("physical"),
    is_default: z.boolean().default(false),
    seed_landing_page: z.boolean().optional(),
  });
}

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
    location_type: department?.location_type || "physical",
    is_default: Boolean(department?.is_default),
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
  const { t } = useTranslation();
  const isEdit = action === "edit";
  const departmentFormSchema = useMemo(() => buildDepartmentFormSchema(t), [t]);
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
      location_type: v.location_type || "physical",
      is_default: Boolean(v.is_default),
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
            {t("saasDeptNameLabel")} <span className="text-danger">*</span>
          </label>
          <input
            id="dept-name"
            data-label="dept-name-input"
            type="text"
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder={t("saasDeptNamePlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.name} />
        </div>

        <div>
          <label htmlFor="dept-slug" className={labelClass}>
            {t("saasUrlSlug")}
          </label>
          <input
            id="dept-slug"
            data-label="dept-slug-input"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder={t("saasAutoGenerated")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="dept-type" className={labelClass}>
            {t("saasDeptTypeLabel")}
          </label>
          <select
            id="dept-type"
            data-label="dept-type-select"
            value={form.type}
            onChange={(e) => updateField("type", e.target.value)}
            className={inputClass}
          >
            {DEPARTMENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {t(item.labelKey)}
              </option>
            ))}
          </select>
          <FieldError error={mergedFieldErrors.type} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="dept-description" className={labelClass}>
            {t("saasDescription")}
          </label>
          <textarea
            id="dept-description"
            data-label="dept-description-input"
            rows={2}
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder={t("saasDeptDescPlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.description} />
        </div>

        <div>
          <label htmlFor="dept-accent-color" className={labelClass}>
            {t("saasAccentColor")}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label={t("saasAccentColorPicker")}
              value={/^#[0-9A-Fa-f]{6}$/.test(form.accent_color) ? form.accent_color : "#1d4ed8"}
              onChange={(e) => updateField("accent_color", e.target.value)}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-xl border border-md-outline-variant bg-md-surface-lowest p-1 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <input
              id="dept-accent-color"
              data-label="dept-accent-input"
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
            {t("saasIconClass")}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-md-outline-variant bg-md-primary-container leading-none text-md-on-primary-container">
              <i className={form.icon || "fa-solid fa-layer-group"} aria-hidden="true" />
            </span>
            <input
              id="dept-icon"
              data-label="dept-icon-input"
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
          <p className="text-xs font-medium text-muted">{t("saasQuickIconPresets")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ICON_PRESETS.map((preset) => {
              const selected = form.icon === preset.icon;
              const presetLabel = t(preset.labelKey, { defaultValue: preset.defaultLabel });
              return (
                <ActionButton
                  key={preset.icon}
                  type="button"
                  size="icon"
                  variant={selected ? "primary" : "secondary"}
                  aria-pressed={selected}
                  aria-label={t("saasSelectIconAria", { icon: presetLabel })}
                  onClick={() => updateField("icon", preset.icon)}
                >
                  <i className={preset.icon} aria-hidden="true" />
                </ActionButton>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="dept-location-type" className={labelClass}>
            {t("saasDeptLocationType", { defaultValue: "Department Mode (Physical / Virtual)" })}
          </label>
          <select
            id="dept-location-type"
            data-label="dept-location-type-select"
            value={form.location_type || "physical"}
            onChange={(e) => updateField("location_type", e.target.value)}
            className={inputClass}
          >
            <option value="physical">{t("deptPhysical", { defaultValue: "Physical Branch" })}</option>
            <option value="virtual">{t("deptVirtual", { defaultValue: "Virtual Division" })}</option>
          </select>
        </div>
        <div className="flex items-end">
          <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5">
            <input
              type="checkbox"
              data-label="dept-is-default-toggle"
              checked={Boolean(form.is_default)}
              onChange={(e) => updateField("is_default", e.target.checked)}
              className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
            />
            <span className="text-sm font-medium text-foreground">
              {t("saasDefaultDepartment", { defaultValue: "Default Department" })}
            </span>
          </label>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-3">
          <input
            type="checkbox"
            data-label="dept-is-active-toggle"
            checked={Boolean(form.is_active)}
            onChange={(e) => updateField("is_active", e.target.checked)}
            className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
          />
          <span className="text-sm font-medium text-foreground">
            {t("saasActiveDeptVisibleLabel")}
          </span>
        </label>

        {!isEdit && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-3">
            <input
              type="checkbox"
              data-label="dept-seed-landing-toggle"
              checked={Boolean(form.seed_landing_page)}
              onChange={(e) => updateField("seed_landing_page", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
            />
            <div>
              <span className="block text-sm font-medium text-foreground">
                {t("saasSeedStarterPageLabel")}
              </span>
              <span className="block text-xs text-muted">
                {t("saasSeedStarterPageDesc")}
              </span>
            </div>
          </label>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-4">
        <ActionButton
          variant="secondary"
          data-label="dept-form-cancel-btn"
          onClick={onClose}
          disabled={isPending}
        >
          {t("builderCancel")}
        </ActionButton>
        <ActionButton
          type="submit"
          data-label="dept-form-submit-btn"
          loading={isPending}
          loadingText={isEdit ? t("builderSaving") : t("saasCreating")}
        >
          {isEdit ? t("saasSaveChanges") : t("saasCreateDepartment")}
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
  const [modeFilter, setModeFilter] = useState("all");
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
    search.trim() || typeFilter !== "all" || modeFilter !== "all" || statusFilter !== "all"
  );

  const filteredDepartments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return sortedDepartments.filter((dept) => {
      if (typeFilter !== "all" && (dept.type || "custom") !== typeFilter) {
        return false;
      }
      if (modeFilter !== "all" && (dept.location_type || "physical") !== modeFilter) {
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
  }, [sortedDepartments, search, typeFilter, modeFilter, statusFilter]);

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
      header: t("saasColOrder"),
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
              data-label={`dept-move-up-${dept.slug}`}
              disabled={!canMoveUp}
              onClick={() => handleMove(dept.id, -1)}
              aria-label={t("saasMoveDeptUp", { name: dept.name })}
              tooltip={isFiltered ? t("saasClearFiltersReorder") : t("saasMoveDeptUp", { name: dept.name })}
            >
              <i className="fa-solid fa-chevron-up text-xs" aria-hidden="true" />
            </IconButton>
            <span className="font-mono-num min-w-[1.75rem] text-center text-xs font-semibold text-muted">
              #{orderIndex + 1}
            </span>
            <IconButton
              tone="neutral"
              size="sm"
              data-label={`dept-move-down-${dept.slug}`}
              disabled={!canMoveDown}
              onClick={() => handleMove(dept.id, 1)}
              aria-label={t("saasMoveDeptDown", { name: dept.name })}
              tooltip={isFiltered ? t("saasClearFiltersReorder") : t("saasMoveDeptDown", { name: dept.name })}
            >
              <i className="fa-solid fa-chevron-down text-xs" aria-hidden="true" />
            </IconButton>
          </div>
        );
      },
    },
    {
      key: "name",
      header: t("department"),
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
                    {dept.landing_pages_count === 1
                      ? t("saasPageCountOne", { count: dept.landing_pages_count })
                      : t("saasPageCountMany", { count: dept.landing_pages_count })}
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
      header: t("builderType"),
      skeletonWidth: "w-20",
      render: (dept) => {
        const typeInfo = TYPE_META[dept.type] || TYPE_META.custom;
        return (
          <StatusBadge tone={typeInfo.tone}>
            <i className={`${typeInfo.icon} text-xs`} aria-hidden="true" />
            <span>{t(typeInfo.labelKey)}</span>
          </StatusBadge>
        );
      },
    },
    {
      key: "mode",
      header: t("saasDeptModeCol", { defaultValue: "Mode" }),
      skeletonWidth: "w-28",
      render: (dept) => {
        const isVirtual = dept.location_type === "virtual";
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge
              tone={isVirtual ? "warning" : "info"}
              data-label={`dept-mode-badge-${dept.slug}`}
            >
              {isVirtual
                ? t("deptVirtual", { defaultValue: "Virtual Division" })
                : t("deptPhysical", { defaultValue: "Physical Branch" })}
            </StatusBadge>
            {dept.is_default ? (
              <StatusBadge tone="primary" data-label={`dept-default-badge-${dept.slug}`}>
                {t("saasDefaultBadge", { defaultValue: "Default" })}
              </StatusBadge>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("saasStatus"),
      skeletonWidth: "w-20",
      render: (dept) => (
        <StatusBadge
          tone={dept.is_active ? "success" : "neutral"}
          data-label={`dept-status-badge-${dept.slug}`}
        >
          {dept.is_active ? translateStatus("active") : t("saasStatusInactive")}
        </StatusBadge>
      ),
    },
    {
      key: "accent",
      header: t("saasColAccent"),
      skeletonWidth: "w-24",
      render: (dept) => {
        const accent = dept.accent_color || currentSchool?.primary_color || "#1d4ed8";
        return (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 font-mono text-xs text-foreground"
            title={t("saasAccentColorValue", { color: accent })}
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
      header: t("commonActions"),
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
              data-label={`dept-edit-page-${dept.slug}`}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <i className="fa-solid fa-wand-magic-sparkles text-xs" aria-hidden="true" />
              <span>{t("saasEditLandingPage")}</span>
            </Link>

            {liveUrl ? (
              <ActionTooltip label={t("saasViewLive")}>
                <Link
                  to={liveUrl}
                  data-label={`dept-view-live-${dept.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("saasViewDeptLiveAria", { name: dept.name })}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-xs leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs" aria-hidden="true" />
                </Link>
              </ActionTooltip>
            ) : null}

            <IconButton
              tone="warning"
              size="md"
              data-label={`dept-edit-${dept.slug}`}
              aria-label={t("saasEditItemAria", { name: dept.name })}
              tooltip={t("saasEdit")}
              disabled={deletingId !== null}
              onClick={() => openEditModal(dept)}
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
            </IconButton>

            <IconButton
              tone="danger"
              size="md"
              data-label={`dept-delete-${dept.slug}`}
              aria-label={t("saasDeleteItemAria", { name: dept.name })}
              tooltip={t("builderDelete")}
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
    <SafeBoundary variant="section" title={t("saasDeptsManagerError")}>
      <div className="space-y-6">
        <Dialog
          open={Boolean(modalState.open && effectiveSchoolId)}
          onClose={closeModal}
          size="md"
          dataLabel="department-form-dialog"
          closeLabel={t("close")}
          title={modalState.action === "edit" ? t("saasEditDepartment") : t("saasNewDepartment")}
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
              {t("saasDeptsHeaderSubtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {schoolList.length > 1 && (
              <select
                aria-label={t("saasSelectSchoolComplex")}
                data-label="dept-school-selector"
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
                data-label="dept-all-pages-link"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <i className="fa-solid fa-file-lines text-xs text-primary" aria-hidden="true" />
                <span>{t("saasAllPages")}</span>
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
              {t("saasSelectSchoolFirstTitle")}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              {t("saasSelectSchoolFirstDesc")}
            </p>
            <Link
              to="/saas/schools"
              className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>{t("saasGoToSchoolComplexes")}</span>
            </Link>
          </div>
        ) : (
          <DataTable
            title={t("navDepartments")}
            dataLabel="departments-table"
            subtitle={
              currentSchool?.name
                ? t("saasDeptsTableSubtitleWithSchool", { school: currentSchool.name })
                : t("saasDeptsTableSubtitleDefault")
            }
            headerActions={
              <div className="flex flex-wrap items-center gap-2">
                {currentSchool?.max_departments != null && (
                  <StatusBadge
                    tone={
                      sortedDepartments.length >= currentSchool.max_departments
                        ? "warning"
                        : "neutral"
                    }
                    data-label="dept-quota-badge"
                  >
                    {t("saasDeptQuota", {
                      used: sortedDepartments.length,
                      max: currentSchool.max_departments,
                    })}
                  </StatusBadge>
                )}
                {isReordering && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-md-primary-container px-3 py-1 text-xs font-medium text-md-on-primary-container">
                    <InlineSpinner className="h-3.5 w-3.5" />
                    <span>{t("saasSavingOrder")}</span>
                  </span>
                )}
                <ActionButton
                  variant="primary"
                  size="sm"
                  data-label="dept-new-btn"
                  onClick={openCreateModal}
                  disabled={!effectiveSchoolId}
                >
                  <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                  <span>{t("saasNewDepartment")}</span>
                </ActionButton>
              </div>
            }
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t("saasSearchDepartments")}
            searchId="departments-search"
            toolbar={
              <>
                <div>
                  <label
                    htmlFor="departments-type-filter"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    {t("saasDeptTypeLabel")}
                  </label>
                  <select
                    id="departments-type-filter"
                    data-label="dept-type-filter"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className={selectClass}
                  >
                    <option value="all">{t("saasAllTypes")}</option>
                    {DEPARTMENT_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {t(item.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="departments-mode-filter"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    {t("saasDeptModeCol", { defaultValue: "Mode" })}
                  </label>
                  <select
                    id="departments-mode-filter"
                    data-label="dept-mode-filter"
                    value={modeFilter}
                    onChange={(e) => setModeFilter(e.target.value)}
                    className={selectClass}
                  >
                    <option value="all">{t("saasAllModes", { defaultValue: "All modes" })}</option>
                    <option value="physical">{t("deptPhysical", { defaultValue: "Physical Branch" })}</option>
                    <option value="virtual">{t("deptVirtual", { defaultValue: "Virtual Division" })}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="departments-status-filter"
                    className="mb-1 block text-xs font-medium text-muted"
                  >
                    {t("saasStatus")}
                  </label>
                  <select
                    id="departments-status-filter"
                    data-label="dept-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={selectClass}
                  >
                    <option value="all">{t("saasAllStatuses")}</option>
                    <option value="active">{t("active")}</option>
                    <option value="inactive">{t("saasStatusInactive")}</option>
                  </select>
                </div>
              </>
            }
            error={pageError}
            onRetry={reload}
            retryLabel={t("retry")}
            loading={(isLoading || isLoadingSchools) && sortedDepartments.length === 0}
            skeletonRows={5}
            columns={columns}
            data={filteredDepartments}
            rowKey={(dept, idx) => dept.id ?? idx}
            emptyTitle={isFiltered ? t("saasNoMatchingDepts") : t("saasNoDeptsYet")}
            emptyDescription={
              isFiltered
                ? t("saasTryAdjustingFilters")
                : t("saasNoDeptsEmptyDesc", {
                    school: currentSchool?.name || t("saasThisComplexFallback"),
                  })
            }
            emptyActionLabel={!isFiltered ? t("saasNewDepartment") : undefined}
            onEmptyAction={!isFiltered ? openCreateModal : undefined}
          />
        )}
      </div>
    </SafeBoundary>
  );
}

export default DepartmentsManager;
