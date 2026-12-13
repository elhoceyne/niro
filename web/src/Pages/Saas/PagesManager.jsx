import React, { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { z } from "zod";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { useSchools } from "@/hooks/useSchools.js";
import { useDepartments } from "@/hooks/useDepartments.js";
import {
  useBuilderTemplates,
  useLandingPageActions,
  useLandingPageMutation,
  useLandingPages,
} from "@/hooks/useLandingPages.js";
import FormModal from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  CardGridSkeleton,
  FieldError,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { requiredString, validateSchema } from "@/utils/validation.js";

const createPageSchema = z.object({
  title: requiredString("Page title").max(255, "Page title is too long"),
  slug: z
    .string()
    .trim()
    .max(120, "Slug must be 120 characters or fewer")
    .refine(
      (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
      "Slug may only contain letters, numbers, dashes, and underscores"
    ),
  department_id: z.string(),
  is_home: z.boolean(),
  template_selection: z.string(),
});

function buildLivePageUrl(schoolSlug, page) {
  if (!schoolSlug || !page) return null;
  const deptSlug = page.department?.slug || "";
  const base = `/s/${schoolSlug}${deptSlug ? `/${deptSlug}` : ""}`;
  return page.is_home ? base : `${base}/p/${page.slug}`;
}

function countTemplateSections(template) {
  const schema = template?.schema;
  if (Array.isArray(schema)) return schema.length;
  if (Array.isArray(schema?.sections)) return schema.sections.length;
  if (Array.isArray(schema?.blocks)) return schema.blocks.length;
  return 0;
}

function CreatePageForm({ schoolId, departments, defaultDepartmentId, onClose }) {
  const [form, setForm] = useState(() => ({
    title: "",
    slug: "",
    department_id:
      defaultDepartmentId && defaultDepartmentId !== "all" && defaultDepartmentId !== "none"
        ? defaultDepartmentId
        : "",
    is_home: false,
    template_selection: "",
  }));
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");

  const {
    templates,
    isLoading: isLoadingTemplates,
    error: templatesError,
  } = useBuilderTemplates(schoolId, { enabled: Boolean(schoolId) });

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    reset,
  } = useLandingPageMutation("add", null, onClose);

  useEffect(() => {
    reset?.();
  }, [reset]);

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
    const validation = validateSchema(createPageSchema, form);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    const v = validation.data;
    const payload = {
      school_id: schoolId,
      department_id: v.department_id || null,
      title: v.title,
      slug: v.slug || null,
      is_home: Boolean(v.is_home),
      status: "draft",
    };

    if (v.template_selection) {
      const selectedTemplate = (templates || []).find(
        (tpl) => String(tpl.id) === String(v.template_selection)
      );
      if (selectedTemplate) {
        if (
          selectedTemplate.is_preset ||
          String(selectedTemplate.id).startsWith("preset:")
        ) {
          payload.preset_key =
            selectedTemplate.preset_key ||
            String(selectedTemplate.id).replace(/^preset:/, "");
        } else {
          payload.template_id = selectedTemplate.id;
        }
      }
    }

    await dispatch(payload);
  };

  const inputClass =
    "mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 max-w-3xl space-y-4 sm:min-w-[420px]">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="page-title" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Page Title <span className="text-danger">*</span>
          </label>
          <input
            id="page-title"
            type="text"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            placeholder="e.g. Admissions 2026"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.title} />
        </div>

        <div>
          <label htmlFor="page-slug" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            URL Slug
          </label>
          <input
            id="page-slug"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder="auto-generated-from-title"
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="page-department" className="block text-xs font-semibold uppercase tracking-wide text-muted">
            Department Scope
          </label>
          <select
            id="page-department"
            value={form.department_id}
            onChange={(e) => updateField("department_id", e.target.value)}
            className={inputClass}
          >
            <option value="">School-wide (Main Portal)</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} ({dept.type})
              </option>
            ))}
          </select>
          <FieldError error={mergedFieldErrors.department_id} />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-elevated/50 px-3 py-2.5">
        <input
          type="checkbox"
          checked={Boolean(form.is_home)}
          onChange={(e) => updateField("is_home", e.target.checked)}
          className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
        />
        <div>
          <span className="block text-sm font-medium text-foreground">
            Set as home landing page
          </span>
          <span className="block text-xs text-muted">
            Makes this page the default landing page for the selected school or department scope.
          </span>
        </div>
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            Starter Template Preset
          </span>
          {isLoadingTemplates && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <InlineSpinner className="h-3 w-3 text-primary" />
              Loading presets...
            </span>
          )}
        </div>

        {templatesError && <FormErrorBanner message={templatesError} />}

        <div className="grid max-h-64 grid-cols-1 gap-2.5 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => updateField("template_selection", "")}
            className={`flex flex-col items-start rounded-xl border p-3 text-start transition-all ${
              form.template_selection === ""
                ? "border-primary bg-primary/10 ring-1 ring-primary"
                : "border-border bg-canvas hover:border-primary/40 hover:bg-surface-elevated"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-elevated text-muted">
                <i className="fa-regular fa-file" />
              </span>
              {form.template_selection === "" && (
                <i className="fa-solid fa-circle-check text-sm text-primary" />
              )}
            </div>
            <p className="mt-2.5 text-sm font-semibold text-foreground">Blank Canvas</p>
            <p className="mt-0.5 text-xs text-muted">
              Start from scratch with an empty Elementor canvas.
            </p>
          </button>

          {(templates || []).map((tpl) => {
            const isSelected = String(form.template_selection) === String(tpl.id);
            const sectionCount = countTemplateSections(tpl);

            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => updateField("template_selection", String(tpl.id))}
                className={`flex flex-col items-start rounded-xl border p-3 text-start transition-all ${
                  isSelected
                    ? "border-primary bg-primary/10 ring-1 ring-primary"
                    : "border-border bg-canvas hover:border-primary/40 hover:bg-surface-elevated"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold capitalize text-muted">
                    {tpl.category || "page"}
                  </span>
                  {isSelected ? (
                    <i className="fa-solid fa-circle-check text-sm text-primary" />
                  ) : tpl.is_preset ? (
                    <span className="text-[10px] font-medium text-primary">Starter</span>
                  ) : null}
                </div>
                <p className="mt-2 line-clamp-1 text-sm font-semibold text-foreground">
                  {tpl.name}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                  {tpl.description || `${sectionCount} pre-built sections ready to customize.`}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        <ActionButton variant="secondary" onClick={onClose} disabled={isPending}>
          Cancel
        </ActionButton>
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Creating page..."
        >
          <i className="fa-solid fa-plus text-xs" />
          <span>Create Page</span>
        </ActionButton>
      </div>
    </form>
  );
}

export function PagesManager() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);

  const initialSchoolParam = searchParams.get("school_id") || "";
  const initialDeptParam = searchParams.get("department_id") || "all";

  const { schools, isLoading: isLoadingSchools } = useSchools({ perPage: "all" });
  const schoolList = useMemo(
    () => (Array.isArray(schools) ? schools : schools?.data ?? []),
    [schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    () => initialSchoolParam || activeSchoolId || ""
  );
  const [departmentFilter, setDepartmentFilter] = useState(initialDeptParam);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("cards");
  const [createOpen, setCreateOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(null);

  useEffect(() => {
    if (initialSchoolParam) {
      setSelectedSchoolId(initialSchoolParam);
    } else if (activeSchoolId) {
      setSelectedSchoolId((prev) => prev || activeSchoolId);
    } else if (schoolList.length > 0) {
      setSelectedSchoolId((prev) => prev || schoolList[0].id);
    }
  }, [initialSchoolParam, activeSchoolId, schoolList]);

  useEffect(() => {
    if (initialDeptParam) {
      setDepartmentFilter(initialDeptParam);
    }
  }, [initialDeptParam]);

  const effectiveSchoolId = selectedSchoolId || activeSchoolId || schoolList[0]?.id || "";
  const currentSchool = useMemo(
    () => schoolList.find((s) => String(s.id) === String(effectiveSchoolId)) || null,
    [schoolList, effectiveSchoolId]
  );

  const { departments } = useDepartments(effectiveSchoolId);
  const departmentList = useMemo(
    () => (Array.isArray(departments) ? departments : []),
    [departments]
  );

  const queryParams = useMemo(
    () => ({
      enabled: Boolean(effectiveSchoolId),
      school_id: effectiveSchoolId,
      ...(departmentFilter !== "all" ? { department_id: departmentFilter } : {}),
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    }),
    [effectiveSchoolId, departmentFilter, statusFilter]
  );

  const { landingPages, isLoading, error, reload } = useLandingPages(queryParams);
  const {
    publish,
    unpublish,
    duplicate,
    remove,
    actioningId,
    isPending: isActioning,
    error: actionError,
  } = useLandingPageActions();
  const pageError = error || actionError;

  const runPageAction = async (pageId, type, actionFn) => {
    if (isActioning) return;
    setBusyAction({ id: pageId, type });
    try {
      await actionFn(pageId);
    } finally {
      setBusyAction(null);
    }
  };

  const pageList = useMemo(
    () => (Array.isArray(landingPages) ? landingPages : []),
    [landingPages]
  );

  const filteredPages = useMemo(() => {
    const query = search.trim().toLowerCase();
    return pageList.filter((page) => {
      if (statusFilter !== "all" && page.status !== statusFilter) return false;
      if (departmentFilter === "none" && page.department_id) return false;
      if (
        departmentFilter !== "all" &&
        departmentFilter !== "none" &&
        String(page.department_id) !== String(departmentFilter)
      ) {
        return false;
      }
      if (!query) return true;
      const haystack = [page.title, page.slug, page.department?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [pageList, search, statusFilter, departmentFilter]);

  const handleSchoolChange = (nextSchoolId) => {
    setSelectedSchoolId(nextSchoolId);
    setDepartmentFilter("all");
    const nextParams = new URLSearchParams(searchParams);
    if (nextSchoolId) {
      nextParams.set("school_id", nextSchoolId);
    } else {
      nextParams.delete("school_id");
    }
    nextParams.delete("department_id");
    setSearchParams(nextParams, { replace: true });
  };

  const handleDepartmentFilterChange = (nextDeptFilter) => {
    setDepartmentFilter(nextDeptFilter);
    const nextParams = new URLSearchParams(searchParams);
    if (nextDeptFilter && nextDeptFilter !== "all") {
      nextParams.set("department_id", nextDeptFilter);
    } else {
      nextParams.delete("department_id");
    }
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <SafeBoundary variant="section" title="Pages Manager error">
      <div className="space-y-6">
        {createOpen && effectiveSchoolId && (
          <FormModal hide={() => setCreateOpen(false)} title="Create New Landing Page">
            <CreatePageForm
              schoolId={effectiveSchoolId}
              departments={departmentList}
              defaultDepartmentId={departmentFilter}
              onClose={() => setCreateOpen(false)}
            />
          </FormModal>
        )}

        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Link to="/saas/schools" className="font-medium hover:text-primary">
                {t("schoolComplexes")}
              </Link>
              <i className="fa-solid fa-chevron-right text-[9px] rtl:rotate-180" />
              <span className="font-semibold text-foreground">
                {currentSchool?.name || t("pagesShort")}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {t("navBuilder")}
            </h1>
            <p className="text-sm text-muted">
              Build, publish, and organize Elementor landing pages across your school and departments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentSchool?.slug && (
              <Link
                to={`/s/${currentSchool.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <span>View Live Site</span>
                <i className="fa-solid fa-arrow-up-right-from-square text-[11px] text-muted" />
              </Link>
            )}
            <ActionButton
              onClick={() => setCreateOpen(true)}
              disabled={!effectiveSchoolId}
              className="h-9"
            >
              <i className="fa-solid fa-plus text-xs" />
              <span>Create New Page</span>
            </ActionButton>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label htmlFor="pages-school-filter" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
              School Complex
            </label>
            <select
              id="pages-school-filter"
              value={effectiveSchoolId}
              onChange={(e) => handleSchoolChange(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              {schoolList.length === 0 ? (
                <option value="">No schools available</option>
              ) : (
                schoolList.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="pages-dept-filter" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
              Department
            </label>
            <select
              id="pages-dept-filter"
              value={departmentFilter}
              onChange={(e) => handleDepartmentFilterChange(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All Scopes</option>
              <option value="none">School-wide Only</option>
              {departmentList.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="pages-status-filter" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
              Status
            </label>
            <select
              id="pages-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="pages-search" className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
              Search
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-xs text-muted" />
                <input
                  id="pages-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title or slug..."
                  className="w-full rounded-lg border border-border bg-canvas py-2 ps-8 pe-8 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                  >
                    <i className="fa-solid fa-xmark text-xs" />
                  </button>
                ) : null}
              </div>

              <div className="inline-flex shrink-0 rounded-lg border border-border bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  aria-label="Card view"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-xs transition-colors ${
                    viewMode === "cards"
                      ? "bg-primary text-on-primary"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <i className="fa-solid fa-grip" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  aria-label="Table view"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-md text-xs transition-colors ${
                    viewMode === "table"
                      ? "bg-primary text-on-primary"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  <i className="fa-solid fa-list" />
                </button>
              </div>
            </div>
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
              No school complex selected
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              Create or activate a school complex first to build and manage landing pages.
            </p>
            <Link
              to="/saas/schools"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <span>Manage School Complexes</span>
            </Link>
          </div>
        ) : (isLoading || isLoadingSchools) && filteredPages.length === 0 ? (
          viewMode === "table" ? (
            <TableSkeleton rows={5} columns={5} />
          ) : (
            <CardGridSkeleton count={4} />
          )
        ) : filteredPages.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <i className="fa-solid fa-wand-magic-sparkles text-lg" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              No landing pages found
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              {search || departmentFilter !== "all" || statusFilter !== "all"
                ? "Try clearing one or more filters to view all landing pages for this school."
                : "Create your first Elementor landing page from a blank canvas or starter template."}
            </p>
            <ActionButton onClick={() => setCreateOpen(true)} className="mt-5">
              <i className="fa-solid fa-plus text-xs" />
              <span>Create New Page</span>
            </ActionButton>
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start">
                <thead className="border-b border-border bg-surface-elevated/70 text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3 text-start font-semibold">Page</th>
                    <th className="px-4 py-3 text-start font-semibold">Department</th>
                    <th className="px-4 py-3 text-start font-semibold">Status</th>
                    <th className="px-4 py-3 text-start font-semibold">Updated</th>
                    <th className="px-4 py-3 text-end font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {filteredPages.map((page) => {
                    const isPublished = page.status === "published";
                    const isRowBusy = actioningId === page.id || busyAction?.id === page.id;
                    const busyType = isRowBusy ? busyAction?.type : null;
                    const schoolSlug = page.school?.slug || currentSchool?.slug;
                    const liveUrl = buildLivePageUrl(schoolSlug, page);

                    return (
                      <tr key={page.id} className="transition-colors hover:bg-surface-elevated/40">
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">{page.title}</span>
                            {page.is_home && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                <i className="fa-solid fa-house text-[9px]" />
                                Home
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-muted">/{page.slug}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-xs font-medium text-foreground">
                            {page.department?.name || "School-wide"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isPublished
                                ? "bg-success/15 text-success"
                                : "bg-warning/15 text-warning"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isPublished ? "bg-success" : "bg-warning"
                              }`}
                            />
                            {isPublished ? "Published" : "Draft"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted">
                          {page.updated_at ? moment(page.updated_at).fromNow() : "—"}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <Link
                              to={`/builder/${page.id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                            >
                              <i className="fa-solid fa-wand-magic-sparkles text-[11px]" />
                              <span>Open Elementor Builder</span>
                            </Link>

                            {liveUrl && (
                              <Link
                                to={liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
                              >
                                <span>View Live</span>
                                <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-muted" />
                              </Link>
                            )}

                            <ActionButton
                              variant="secondary"
                              disabled={isActioning}
                              loading={busyType === "toggle"}
                              onClick={() =>
                                runPageAction(
                                  page.id,
                                  "toggle",
                                  isPublished ? unpublish : publish
                                )
                              }
                              className="px-2.5 py-1.5 text-xs"
                            >
                              <span>{isPublished ? "Unpublish" : "Publish"}</span>
                            </ActionButton>

                            <ActionButton
                              variant="secondary"
                              disabled={isActioning}
                              loading={busyType === "duplicate"}
                              onClick={() => runPageAction(page.id, "duplicate", duplicate)}
                              className="px-2.5 py-1.5 text-xs"
                              title="Duplicate page"
                            >
                              <i className="fa-regular fa-copy text-[11px]" />
                              <span>Duplicate</span>
                            </ActionButton>

                            <ActionButton
                              variant="ghost"
                              disabled={isActioning}
                              loading={busyType === "delete"}
                              onClick={() => runPageAction(page.id, "delete", remove)}
                              className="px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10"
                              title="Delete page"
                            >
                              <i className="fa-solid fa-trash text-[11px]" />
                              <span>Delete</span>
                            </ActionButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredPages.map((page) => {
              const isPublished = page.status === "published";
              const isCardBusy = actioningId === page.id || busyAction?.id === page.id;
              const busyType = isCardBusy ? busyAction?.type : null;
              const schoolSlug = page.school?.slug || currentSchool?.slug;
              const liveUrl = buildLivePageUrl(schoolSlug, page);

              return (
                <article
                  key={page.id}
                  className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isPublished
                              ? "bg-success/15 text-success"
                              : "bg-warning/15 text-warning"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isPublished ? "bg-success" : "bg-warning"
                            }`}
                          />
                          {isPublished ? "Published" : "Draft"}
                        </span>

                        {page.is_home && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                            <i className="fa-solid fa-house text-[9px]" />
                            Home
                          </span>
                        )}
                      </div>

                      <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-muted">
                        {page.department?.name || "School-wide"}
                      </span>
                    </div>

                    <h2 className="mt-3 line-clamp-1 font-display text-lg font-bold text-foreground">
                      {page.title}
                    </h2>
                    <p className="mt-0.5 truncate font-mono text-xs text-muted">
                      /{page.slug}
                    </p>

                    <p className="mt-3 text-xs text-muted">
                      <i className="fa-regular fa-clock me-1.5" />
                      Updated {page.updated_at ? moment(page.updated_at).fromNow() : "recently"}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-border/70 pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/builder/${page.id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        <i className="fa-solid fa-wand-magic-sparkles text-[11px]" />
                        <span>Open Elementor Builder</span>
                      </Link>

                      {liveUrl && (
                        <Link
                          to={liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                        >
                          <span>View Live</span>
                          <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-muted" />
                        </Link>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <ActionButton
                        variant="secondary"
                        disabled={isActioning}
                        loading={busyType === "toggle"}
                        onClick={() =>
                          runPageAction(
                            page.id,
                            "toggle",
                            isPublished ? unpublish : publish
                          )
                        }
                        className="px-2.5 py-1.5 text-xs"
                      >
                        <i
                          className={`fa-solid ${
                            isPublished ? "fa-eye-slash" : "fa-globe"
                          } text-[11px]`}
                        />
                        <span>{isPublished ? "Unpublish" : "Publish"}</span>
                      </ActionButton>

                      <div className="flex items-center gap-1.5">
                        <ActionButton
                          variant="ghost"
                          disabled={isActioning}
                          loading={busyType === "duplicate"}
                          onClick={() => runPageAction(page.id, "duplicate", duplicate)}
                          className="px-2.5 py-1.5 text-xs"
                        >
                          <i className="fa-regular fa-copy text-[11px]" />
                          <span>Duplicate</span>
                        </ActionButton>

                        <ActionButton
                          variant="ghost"
                          disabled={isActioning}
                          loading={busyType === "delete"}
                          onClick={() => runPageAction(page.id, "delete", remove)}
                          className="px-2.5 py-1.5 text-xs text-danger hover:bg-danger/10"
                        >
                          <i className="fa-solid fa-trash text-[11px]" />
                          <span>Delete</span>
                        </ActionButton>
                      </div>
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

export default PagesManager;
