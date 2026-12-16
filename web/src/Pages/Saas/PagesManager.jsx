import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import moment from "moment";
import "moment/locale/fr";
import "moment/locale/ar";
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
import { Dialog } from "@/Components/UI/Dialog";
import { DataTable } from "@/Components/UI/DataTable";
import {
  ActionButton,
  CardGridSkeleton,
  FieldError,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
} from "@/Components/Resilience";
import {
  IconButton,
  SearchInput,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { translateStatus } from "@/utils/i18nDynamic.js";
import { validateSchema } from "@/utils/validation.js";

function buildCreatePageSchema(t) {
  return z.object({
    title: z
      .string({ error: t("saasPageTitleRequired") })
      .trim()
      .min(1, t("saasPageTitleRequired"))
      .max(255, t("saasPageTitleTooLong")),
    slug: z
      .string()
      .trim()
      .max(120, t("saasSlugMaxLength"))
      .refine(
        (val) => val === "" || /^[a-zA-Z0-9_-]+$/.test(val),
        t("saasSlugInvalidChars")
      ),
    department_id: z.string(),
    is_home: z.boolean(),
    template_selection: z.string(),
  });
}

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
  const { t } = useTranslation();
  const createPageSchema = useMemo(() => buildCreatePageSchema(t), [t]);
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
    "mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full min-w-0 space-y-4">
      <FormErrorBanner message={bannerMessage} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="page-title" className="block text-xs font-medium text-foreground">
            {t("builderPageTitle")} <span className="text-danger">*</span>
          </label>
          <input
            id="page-title"
            data-label="page-title-input"
            type="text"
            value={form.title}
            onChange={(e) => updateField("title", e.target.value)}
            placeholder={t("saasPageTitlePlaceholder")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.title} />
        </div>

        <div>
          <label htmlFor="page-slug" className="block text-xs font-medium text-foreground">
            {t("saasUrlSlug")}
          </label>
          <input
            id="page-slug"
            data-label="page-slug-input"
            type="text"
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            placeholder={t("saasAutoSlugFromTitle")}
            className={inputClass}
          />
          <FieldError error={mergedFieldErrors.slug} />
        </div>

        <div>
          <label htmlFor="page-department" className="block text-xs font-medium text-foreground">
            {t("saasDepartmentScope")}
          </label>
          <select
            id="page-department"
            data-label="page-department-select"
            value={form.department_id}
            onChange={(e) => updateField("department_id", e.target.value)}
            className={inputClass}
          >
            <option value="">{t("saasSchoolWideMainPortal")}</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name} ({t(`saasDeptType_${dept.type}`, { defaultValue: dept.type })})
              </option>
            ))}
          </select>
          <FieldError error={mergedFieldErrors.department_id} />
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-3.5 py-3">
        <input
          type="checkbox"
          data-label="page-is-home-toggle"
          checked={Boolean(form.is_home)}
          onChange={(e) => updateField("is_home", e.target.checked)}
          className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
        />
        <div>
          <span className="block text-sm font-medium text-foreground">
            {t("saasSetAsHomePage")}
          </span>
          <span className="block text-xs text-muted">
            {t("saasSetAsHomePageDesc")}
          </span>
        </div>
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">
            {t("saasStarterTemplatePreset")}
          </span>
          {isLoadingTemplates && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <InlineSpinner className="h-3 w-3 text-primary" />
              {t("saasLoadingPresets")}
            </span>
          )}
        </div>

        {templatesError && <FormErrorBanner message={templatesError} />}

        <div className="grid max-h-64 grid-cols-1 gap-2.5 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            data-label="page-template-blank"
            aria-pressed={form.template_selection === ""}
            onClick={() => updateField("template_selection", "")}
            className={`flex flex-col items-start rounded-[20px] border p-3.5 text-start transition-[border-radius,border-color,background-color] active:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              form.template_selection === ""
                ? "border-primary bg-md-primary-container/40"
                : "border-md-outline-variant bg-md-surface-lowest hover:border-primary/40 hover:bg-md-surface-low"
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-2xl border border-md-outline-variant bg-md-surface-container text-muted">
                <i className="fa-regular fa-file" aria-hidden="true" />
              </span>
              {form.template_selection === "" && (
                <i className="fa-solid fa-circle-check text-sm text-primary" aria-hidden="true" />
              )}
            </div>
            <p className="mt-2.5 text-sm font-semibold text-foreground">{t("saasBlankCanvas")}</p>
            <p className="mt-0.5 text-xs text-muted">
              {t("saasBlankCanvasDesc")}
            </p>
          </button>

          {(templates || []).map((tpl) => {
            const isSelected = String(form.template_selection) === String(tpl.id);
            const sectionCount = countTemplateSections(tpl);

            return (
              <button
                key={tpl.id}
                type="button"
                data-label={`page-template-${tpl.id}`}
                aria-pressed={isSelected}
                onClick={() => updateField("template_selection", String(tpl.id))}
                className={`flex flex-col items-start rounded-[20px] border p-3.5 text-start transition-[border-radius,border-color,background-color] active:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? "border-primary bg-md-primary-container/40"
                    : "border-md-outline-variant bg-md-surface-lowest hover:border-primary/40 hover:bg-md-surface-low"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-semibold capitalize text-muted">
                    {t(`builderTplCat_${String(tpl.category || "page").toLowerCase()}`, {
                      defaultValue: tpl.category || "page",
                    })}
                  </span>
                  {isSelected ? (
                    <i className="fa-solid fa-circle-check text-sm text-primary" aria-hidden="true" />
                  ) : tpl.is_preset ? (
                    <span className="text-xs font-medium text-primary">{t("tier1Name")}</span>
                  ) : null}
                </div>
                <p className="mt-2 line-clamp-1 text-sm font-semibold text-foreground">
                  {tpl.name}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                  {tpl.description || t("saasPrebuiltSectionsCount", { count: sectionCount })}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-4">
        <ActionButton variant="secondary" dataLabel="page-create-cancel-btn" onClick={onClose} disabled={isPending}>
          {t("builderCancel")}
        </ActionButton>
        <ActionButton
          type="submit"
          dataLabel="page-create-submit-btn"
          loading={isPending}
          loadingText={t("saasCreatingPage")}
        >
          <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
          <span>{t("saasCreatePage")}</span>
        </ActionButton>
      </div>
    </form>
  );
}

export function PagesManager() {
  const { t, i18n } = useTranslation();
  const momentLocale = i18n.language?.startsWith("ar")
    ? "ar"
    : i18n.language?.startsWith("fr")
      ? "fr"
      : "en";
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
  const [sortBy, setSortBy] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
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

  const runPageAction = useCallback(
    async (pageId, type, actionFn) => {
      if (isActioning) return;
      setBusyAction({ id: pageId, type });
      try {
        await actionFn(pageId);
      } finally {
        setBusyAction(null);
      }
    },
    [isActioning]
  );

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

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortBy(colKey);
    setSortDirection("asc");
  };

  const sortedPages = useMemo(() => {
    if (!sortBy) return filteredPages;
    const dir = sortDirection === "desc" ? -1 : 1;
    return [...filteredPages].sort((a, b) => {
      if (sortBy === "updated_at") {
        const aTime = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        const bTime = b.updated_at ? new Date(b.updated_at).getTime() : 0;
        return (aTime - bTime) * dir;
      }
      const getVal = (page) => {
        if (sortBy === "department") return page.department?.name || t("builderSchoolWide");
        if (sortBy === "status") return page.status || "";
        return page.title || "";
      };
      return getVal(a).localeCompare(getVal(b)) * dir;
    });
  }, [filteredPages, sortBy, sortDirection, t]);

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: t("saasColPage"),
        sortable: true,
        nowrap: false,
        render: (page) => (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">{page.title}</span>
              {page.is_home && (
                <StatusBadge tone="primary">
                  <i className="fa-solid fa-house text-xs" aria-hidden="true" />
                  <span>{t("home")}</span>
                </StatusBadge>
              )}
            </div>
            <p className="mt-0.5 font-mono text-xs text-muted">/{page.slug}</p>
          </>
        ),
      },
      {
        key: "department",
        header: t("department"),
        sortable: true,
        render: (page) => (
          <StatusBadge tone="neutral">
            {page.department?.name || t("builderSchoolWide")}
          </StatusBadge>
        ),
      },
      {
        key: "status",
        header: t("saasStatus"),
        sortable: true,
        render: (page) => {
          const isPublished = page.status === "published";
          return (
            <StatusBadge tone={isPublished ? "success" : "warning"}>
              <span>{translateStatus(isPublished ? "published" : "draft")}</span>
            </StatusBadge>
          );
        },
      },
      {
        key: "updated_at",
        header: t("saasColUpdated"),
        sortable: true,
        cellClassName: "text-xs text-muted",
        render: (page) =>
          page.updated_at ? moment(page.updated_at).locale(momentLocale).fromNow() : "—",
      },
      {
        key: "actions",
        header: t("commonActions"),
        type: "actions",
        align: "end",
        skeletonActions: 4,
        render: (page) => {
          const isPublished = page.status === "published";
          const isRowBusy = actioningId === page.id || busyAction?.id === page.id;
          const busyType = isRowBusy ? busyAction?.type : null;
          const schoolSlug = page.school?.slug || currentSchool?.slug;
          const liveUrl = buildLivePageUrl(schoolSlug, page);

          return (
            <>
              <Link
                to={`/builder/${page.id}`}
                data-label={`page-builder-link-${page.id}`}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl"
              >
                <i className="fa-solid fa-wand-magic-sparkles text-xs" aria-hidden="true" />
                <span>{t("saasOpenBuilder")}</span>
              </Link>

              {liveUrl && (
                <Link
                  to={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-label={`page-live-link-${page.id}`}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl"
                >
                  <span>{t("saasViewLive")}</span>
                  <i className="fa-solid fa-arrow-up-right-from-square text-xs text-muted" aria-hidden="true" />
                </Link>
              )}

              <ActionButton
                variant="secondary"
                size="sm"
                dataLabel={`page-toggle-publish-${page.id}`}
                disabled={isActioning}
                loading={busyType === "toggle"}
                onClick={() =>
                  runPageAction(
                    page.id,
                    "toggle",
                    isPublished ? unpublish : publish
                  )
                }
              >
                <span>{isPublished ? t("saasUnpublish") : t("builderPublish")}</span>
              </ActionButton>

              <ActionButton
                variant="secondary"
                size="sm"
                dataLabel={`page-duplicate-${page.id}`}
                disabled={isActioning}
                loading={busyType === "duplicate"}
                onClick={() => runPageAction(page.id, "duplicate", duplicate)}
                title={t("saasDuplicatePage")}
              >
                <i className="fa-regular fa-copy text-xs" aria-hidden="true" />
                <span>{t("builderDuplicate")}</span>
              </ActionButton>

              <ActionButton
                variant="danger-subtle"
                size="sm"
                dataLabel={`page-delete-${page.id}`}
                disabled={isActioning}
                loading={busyType === "delete"}
                onClick={() => runPageAction(page.id, "delete", remove)}
                title={t("saasDeletePage")}
              >
                <i className="fa-solid fa-trash text-xs" aria-hidden="true" />
                <span>{t("builderDelete")}</span>
              </ActionButton>
            </>
          );
        },
      },
    ],
    [actioningId, busyAction, currentSchool?.slug, duplicate, isActioning, momentLocale, publish, remove, runPageAction, t, unpublish]
  );

  return (
    <SafeBoundary variant="section" title={t("saasPagesManagerError")}>
      <div className="space-y-6">
        <Dialog
          open={Boolean(createOpen && effectiveSchoolId)}
          size="lg"
          dataLabel="pages-create-dialog"
          closeLabel={t("close")}
          title={t("saasCreateNewLandingPage")}
          subtitle={currentSchool?.name ? t("saasScopeLabel", { name: currentSchool.name }) : undefined}
          onClose={() => setCreateOpen(false)}
        >
          {createOpen && effectiveSchoolId ? (
            <CreatePageForm
              schoolId={effectiveSchoolId}
              departments={departmentList}
              defaultDepartmentId={departmentFilter}
              onClose={() => setCreateOpen(false)}
            />
          ) : null}
        </Dialog>

        <div className="flex flex-col justify-between gap-4 border-b border-md-outline-variant pb-5 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <Link to="/saas/schools" className="font-medium hover:text-primary">
                {t("schoolComplexes")}
              </Link>
              <i className="fa-solid fa-chevron-right text-xs opacity-70 rtl:rotate-180" aria-hidden="true" />
              <span className="font-semibold text-foreground">
                {currentSchool?.name || t("pagesShort")}
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              {t("navBuilder")}
            </h1>
            <p className="text-sm text-muted">
              {t("saasPagesHeaderSubtitle")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentSchool?.slug && (
              <Link
                to={`/s/${currentSchool.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl"
              >
                <span>{t("saasViewLiveSite")}</span>
                <i className="fa-solid fa-arrow-up-right-from-square text-xs text-muted" aria-hidden="true" />
              </Link>
            )}
            <ActionButton
              dataLabel="pages-create-btn"
              onClick={() => setCreateOpen(true)}
              disabled={!effectiveSchoolId}
            >
              <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
              <span>{t("saasCreateNewPage")}</span>
            </ActionButton>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label htmlFor="pages-school-filter" className="mb-1 block text-xs font-medium text-muted">
              {t("aiSchoolComplex")}
            </label>
            <select
              id="pages-school-filter"
              data-label="pages-school-filter"
              value={effectiveSchoolId}
              onChange={(e) => handleSchoolChange(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {schoolList.length === 0 ? (
                <option value="">{t("aiNoSchools")}</option>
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
            <label htmlFor="pages-dept-filter" className="mb-1 block text-xs font-medium text-muted">
              {t("department")}
            </label>
            <select
              id="pages-dept-filter"
              data-label="pages-dept-filter"
              value={departmentFilter}
              onChange={(e) => handleDepartmentFilterChange(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">{t("saasAllScopes")}</option>
              <option value="none">{t("saasSchoolWideOnly")}</option>
              {departmentList.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="pages-status-filter" className="mb-1 block text-xs font-medium text-muted">
              {t("saasStatus")}
            </label>
            <select
              id="pages-status-filter"
              data-label="pages-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">{t("saasAllStatuses")}</option>
              <option value="published">{translateStatus("published")}</option>
              <option value="draft">{translateStatus("draft")}</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="pages-search" className="mb-1 block text-xs font-medium text-muted">
              {t("commonSearch")}
            </label>
            <div className="flex items-center gap-2">
              <SearchInput
                id="pages-search"
                data-label="pages-search-input"
                value={search}
                onChange={(val) => setSearch(val)}
                placeholder={t("saasSearchTitleOrSlug")}
                className="flex-1 bg-md-surface-lowest"
              />

              <div
                role="group"
                aria-label={t("saasViewMode")}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1"
              >
                <IconButton
                  size="sm"
                  dataLabel="pages-view-cards"
                  tone={viewMode === "cards" ? "primary" : "neutral"}
                  aria-label={t("saasCardView")}
                  aria-pressed={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                >
                  <i className="fa-solid fa-grip" aria-hidden="true" />
                </IconButton>
                <IconButton
                  size="sm"
                  dataLabel="pages-view-table"
                  tone={viewMode === "table" ? "primary" : "neutral"}
                  aria-label={t("saasTableView")}
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                >
                  <i className="fa-solid fa-list" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
          </div>
        </div>

        {!effectiveSchoolId && !isLoadingSchools ? (
          <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
              <i className="fa-solid fa-building-columns text-lg" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              {t("saasNoSchoolSelectedTitle")}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted">
              {t("saasNoSchoolSelectedDesc")}
            </p>
            <Link
              to="/saas/schools"
              className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:bg-primary-hover active:rounded-xl"
            >
              <span>{t("saasManageSchoolComplexes")}</span>
            </Link>
          </div>
        ) : viewMode === "table" ? (
          <DataTable
            columns={columns}
            data={sortedPages}
            rowKey={(page, idx) => page.id ?? idx}
            loading={(isLoading || isLoadingSchools) && sortedPages.length === 0}
            skeletonRows={5}
            error={pageError}
            onRetry={reload}
            retryLabel={t("retry")}
            sortBy={sortBy}
            sortDirection={sortDirection}
            onSort={handleSort}
            emptyTitle={t("saasNoLandingPagesFound")}
            emptyDescription={
              search || departmentFilter !== "all" || statusFilter !== "all"
                ? t("saasNoPagesFilteredDesc")
                : t("saasNoPagesEmptyDesc")
            }
            emptyActionLabel={t("saasCreateNewPage")}
            onEmptyAction={() => setCreateOpen(true)}
          />
        ) : (
          <>
            {pageError && (
              <div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <FormErrorBanner message={pageError} className="flex-1 border-0 bg-transparent p-0" />
                <ActionButton variant="secondary" size="sm" onClick={reload} className="shrink-0">
                  <i className="fa-solid fa-rotate-right text-xs" aria-hidden="true" />
                  <span>{t("retry")}</span>
                </ActionButton>
              </div>
            )}

            {(isLoading || isLoadingSchools) && sortedPages.length === 0 ? (
              <CardGridSkeleton count={6} columns={3} />
            ) : sortedPages.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
                  <i className="fa-solid fa-wand-magic-sparkles text-lg" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-foreground">
                  {t("saasNoLandingPagesFound")}
                </h2>
                <p className="mt-1 max-w-md text-sm text-muted">
                  {search || departmentFilter !== "all" || statusFilter !== "all"
                    ? t("saasNoPagesFilteredDesc")
                    : t("saasNoPagesEmptyDesc")}
                </p>
                <ActionButton onClick={() => setCreateOpen(true)} className="mt-5">
                  <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                  <span>{t("saasCreateNewPage")}</span>
                </ActionButton>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {sortedPages.map((page) => {
                  const isPublished = page.status === "published";
                  const isCardBusy = actioningId === page.id || busyAction?.id === page.id;
                  const busyType = isCardBusy ? busyAction?.type : null;
                  const schoolSlug = page.school?.slug || currentSchool?.slug;
                  const liveUrl = buildLivePageUrl(schoolSlug, page);

                  return (
                    <article
                      key={page.id}
                      className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 transition-colors hover:border-primary/40"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge tone={isPublished ? "success" : "warning"}>
                              <span>{translateStatus(isPublished ? "published" : "draft")}</span>
                            </StatusBadge>

                            {page.is_home && (
                              <StatusBadge tone="primary">
                                <i className="fa-solid fa-house text-xs" aria-hidden="true" />
                                <span>{t("home")}</span>
                              </StatusBadge>
                            )}
                          </div>

                          <StatusBadge tone="neutral">
                            {page.department?.name || t("builderSchoolWide")}
                          </StatusBadge>
                        </div>

                        <h2 className="mt-3 line-clamp-1 font-display text-lg font-bold text-foreground">
                          {page.title}
                        </h2>
                        <p className="mt-0.5 truncate font-mono text-xs text-muted">
                          /{page.slug}
                        </p>

                        <p className="mt-3 text-xs text-muted">
                          <i className="fa-regular fa-clock me-1.5" aria-hidden="true" />
                          {page.updated_at
                            ? t("saasUpdatedTime", {
                                time: moment(page.updated_at).locale(momentLocale).fromNow(),
                              })
                            : t("saasUpdatedRecently")}
                        </p>
                      </div>

                      <div className="mt-5 space-y-2 border-t border-md-outline-variant/70 pt-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/builder/${page.id}`}
                            data-label={`page-builder-link-${page.id}`}
                            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-semibold leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl"
                          >
                            <i className="fa-solid fa-wand-magic-sparkles text-xs" aria-hidden="true" />
                            <span>{t("saasOpenBuilder")}</span>
                          </Link>

                          {liveUrl && (
                            <Link
                              to={liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-label={`page-live-link-${page.id}`}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl"
                            >
                              <span>{t("saasViewLive")}</span>
                              <i className="fa-solid fa-arrow-up-right-from-square text-xs text-muted" aria-hidden="true" />
                            </Link>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            dataLabel={`page-toggle-publish-${page.id}`}
                            disabled={isActioning}
                            loading={busyType === "toggle"}
                            onClick={() =>
                              runPageAction(
                                page.id,
                                "toggle",
                                isPublished ? unpublish : publish
                              )
                            }
                          >
                            <i
                              className={`fa-solid ${
                                isPublished ? "fa-eye-slash" : "fa-globe"
                              } text-xs`}
                              aria-hidden="true"
                            />
                            <span>{isPublished ? t("saasUnpublish") : t("builderPublish")}</span>
                          </ActionButton>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <ActionButton
                              variant="secondary"
                              size="sm"
                              dataLabel={`page-duplicate-${page.id}`}
                              disabled={isActioning}
                              loading={busyType === "duplicate"}
                              onClick={() => runPageAction(page.id, "duplicate", duplicate)}
                            >
                              <i className="fa-regular fa-copy text-xs" aria-hidden="true" />
                              <span>{t("builderDuplicate")}</span>
                            </ActionButton>

                            <ActionButton
                              variant="danger-subtle"
                              size="sm"
                              dataLabel={`page-delete-${page.id}`}
                              disabled={isActioning}
                              loading={busyType === "delete"}
                              onClick={() => runPageAction(page.id, "delete", remove)}
                            >
                              <i className="fa-solid fa-trash text-xs" aria-hidden="true" />
                              <span>{t("builderDelete")}</span>
                            </ActionButton>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </SafeBoundary>
  );
}

export default PagesManager;
