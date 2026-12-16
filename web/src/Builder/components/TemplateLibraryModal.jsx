import React, { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import * as templatesModule from "../core/templates";
import { useBuilderTemplates } from "@/hooks/useLandingPages.js";
import * as landingPagesService from "@/services/landingPages.js";
import { ActionButton, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";

function cloneWithFreshIds(node) {
  if (Array.isArray(node)) return node.map(cloneWithFreshIds);
  if (!node || typeof node !== "object") return node;
  const copy = { ...node };
  if (typeof copy.id === "string") {
    const prefix = copy.id.split("_")[0] || copy.type || "el";
    copy.id = `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }
  if (Array.isArray(copy.columns)) {
    copy.columns = copy.columns.map(cloneWithFreshIds);
  }
  if (Array.isArray(copy.widgets)) {
    copy.widgets = copy.widgets.map(cloneWithFreshIds);
  }
  return copy;
}

function getSectionCount(tpl) {
  const schema = tpl?.schema;
  if (Array.isArray(schema)) return schema.length;
  if (Array.isArray(schema?.sections)) return schema.sections.length;
  return 0;
}

export function TemplateLibraryModal({
  isOpen,
  onClose,
  schoolId,
  sections = [],
  globalStyles = {},
  saveSectionTarget = null,
  onInsertSections,
  onReplacePage,
}) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(saveSectionTarget ? "save" : "blocks");
  const [search, setSearch] = useState("");
  const [saveName, setSaveName] = useState("");
  const [saveCategory, setSaveCategory] = useState(saveSectionTarget ? "section" : "page");
  const [saveDescription, setSaveDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const nameInputId = useId();
  const categorySelectId = useId();
  const descInputId = useId();

  useEffect(() => {
    if (!isOpen) return;
    setSearch("");
    setSaveError("");
    setSaveDescription("");
    if (saveSectionTarget) {
      setActiveTab("save");
      setSaveCategory("section");
      setSaveName(
        saveSectionTarget.settings?._label ||
          saveSectionTarget.label ||
          t("builderSavedSectionBlock")
      );
    } else {
      setActiveTab("blocks");
      setSaveCategory("page");
      setSaveName("");
    }
  }, [isOpen, saveSectionTarget, t]);

  const {
    templates,
    isLoading,
    error,
    reload,
  } = useBuilderTemplates(schoolId, { enabled: Boolean(isOpen) });

  const sectionBlocks = useMemo(() => {
    const raw = templatesModule.SECTION_PRESETS || templatesModule.default || [];
    const list = Array.isArray(raw) ? raw : Object.values(raw || {});
    const q = search.trim().toLowerCase();
    return list.filter((b) => {
      if (!q) return true;
      return (
        (b.name || b.title || "").toLowerCase().includes(q) ||
        (b.category || "").toLowerCase().includes(q) ||
        (b.description || "").toLowerCase().includes(q)
      );
    });
  }, [search]);

  const pagePresets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (templates || [])
      .filter((t) => t.is_preset)
      .filter((t) => {
        if (!q) return true;
        return (
          (t.name || "").toLowerCase().includes(q) ||
          (t.category || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q)
        );
      });
  }, [templates, search]);

  const myTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (templates || [])
      .filter((t) => !t.is_preset)
      .filter((t) => {
        if (!q) return true;
        return (
          (t.name || "").toLowerCase().includes(q) ||
          (t.category || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q)
        );
      });
  }, [templates, search]);

  if (!isOpen) return null;

  const extractSchemaSections = (tpl) => {
    if (typeof tpl?.create === "function") {
      const created = tpl.create();
      if (Array.isArray(created)) return cloneWithFreshIds(created);
      if (created?.schema) return cloneWithFreshIds(created.schema);
      if (created && created.type === "section") return [created];
    }
    const raw = tpl?.schema || tpl?.sections || (tpl?.section ? [tpl.section] : []);
    const arr = Array.isArray(raw) ? raw : raw?.sections || (raw?.type === "section" ? [raw] : []);
    return cloneWithFreshIds(arr);
  };

  const handleInsertBlock = (tpl) => {
    const cloned = extractSchemaSections(tpl);
    if (cloned.length === 0) {
      notifyError(t("builderTemplateNoSections"));
      return;
    }
    onInsertSections?.(cloned);
    notifySuccess(
      t("builderInsertedTemplate", { name: tpl.name || tpl.title || t("builderBlockFallback") })
    );
    onClose?.();
  };

  const handleReplaceWithPreset = async (tpl) => {
    const confirmed = await confirmAction({
      title: t("builderApplyTemplateConfirmTitle", { name: tpl.name }),
      text: t("builderApplyTemplateConfirmText"),
      confirmText: t("builderApplyTemplate"),
      cancelText: t("builderCancel"),
      confirmButtonColor: "#4f46e5",
    });
    if (!confirmed) return;

    const cloned = extractSchemaSections(tpl);
    onReplacePage?.({
      sections: cloned,
      globalStyles: tpl.global_styles || null,
    });
    notifySuccess(t("builderAppliedTemplate", { name: tpl.name }));
    onClose?.();
  };

  const handleDeleteTemplate = async (tpl) => {
    const confirmed = await confirmAction({
      title: t("builderDeleteTemplateConfirmTitle", { name: tpl.name }),
      text: t("builderDeleteTemplateConfirmText"),
      confirmText: t("builderDelete"),
      cancelText: t("builderCancel"),
    });
    if (!confirmed) return;

    setDeletingId(tpl.id);
    try {
      await landingPagesService.deleteTemplate(tpl.id);
      notifySuccess(t("builderTemplateDeleted"));
      await reload();
    } catch (err) {
      notifyError(err?.response?.data?.message || t("builderFailedDeleteTemplate"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!saveName.trim()) {
      setSaveError(t("builderTemplateNameRequired"));
      return;
    }
    setSaveError("");
    setIsSubmitting(true);

    const schemaToSave = saveSectionTarget ? [saveSectionTarget] : sections;

    try {
      await landingPagesService.createTemplate({
        school_id: schoolId || undefined,
        name: saveName.trim(),
        category: saveCategory,
        description: saveDescription.trim() || undefined,
        schema: schemaToSave,
        global_styles: globalStyles,
      });
      notifySuccess(t("builderSavedToMyTemplates"));
      setSaveName("");
      setSaveDescription("");
      await reload();
      setActiveTab("my");
    } catch (err) {
      setSaveError(err?.response?.data?.message || t("builderFailedSaveTemplate"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabs = [
    { id: "presets", label: t("builderTabPagePresets"), icon: "fa-solid fa-wand-magic-sparkles" },
    { id: "blocks", label: t("builderTabSectionBlocks"), icon: "fa-solid fa-cubes" },
    { id: "my", label: t("builderTabMyTemplates"), icon: "fa-regular fa-bookmark" },
    { id: "save", label: t("builderTabSaveTemplate"), icon: "fa-solid fa-floppy-disk" },
  ];

  const translateCategory = (cat, fallback) =>
    t(`builderTplCat_${String(cat || fallback).toLowerCase()}`, {
      defaultValue: cat || fallback,
    });

  return (
    <Dialog
      open={Boolean(isOpen)}
      onClose={onClose}
      dataLabel="builder-templates-modal"
      title={t("builderTemplateLibrary")}
      subtitle={t("builderTemplateLibrarySub")}
      size="xl"
      fixedHeight
      tone="dark"
      closeLabel={t("builderCloseModal")}
      bodyClassName="flex flex-col overflow-hidden! p-0!"
    >
      {/* Navigation Tabs + Search */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#2d313d] bg-[#262932] px-5 py-2.5">
        <div
          role="tablist"
          aria-label={t("builderTemplateTabsAria")}
          className="flex flex-wrap items-center gap-1"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <ActionButton
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                dataLabel={`builder-tpl-tab-${tab.id}`}
                variant={isActive ? "primary" : "ghost"}
                size="sm"
                onClick={() => setActiveTab(tab.id)}
                className={
                  isActive
                    ? "border-indigo-600! bg-indigo-600! font-semibold text-white!"
                    : "border-transparent! bg-transparent! text-slate-300! hover:bg-[#313542]! hover:text-white!"
                }
              >
                <i className={`${tab.icon} text-xs`} aria-hidden="true" />
                <span>{tab.label}</span>
              </ActionButton>
            );
          })}
        </div>

        {activeTab !== "save" && (
          <div className="relative w-full sm:w-56">
            <i
              className="fa-solid fa-magnifying-glass pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500"
              aria-hidden="true"
            />
            <input
              type="text"
              data-label="builder-tpl-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("builderSearchTemplatesPlaceholder")}
              aria-label={t("builderSearchTemplatesAria")}
              className="w-full rounded-full border border-[#353945] bg-[#16181e] py-1.5 ps-8 pe-7 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {search && (
              <IconButton
                size="sm"
                tone="neutral"
                onClick={() => setSearch("")}
                aria-label={t("builderClearTemplateSearch")}
                className="absolute! end-1.5 top-1/2 -translate-y-1/2 h-5! w-5! border-transparent! bg-transparent! text-slate-400! hover:text-slate-200!"
              >
                <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
              </IconButton>
            )}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5">
        {error && activeTab !== "blocks" && activeTab !== "save" && (
          <FormErrorBanner message={error} className="mb-4" />
        )}

        {activeTab === "presets" && (
          <>
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
                <InlineSpinner className="h-5 w-5 text-indigo-400" />
                <span>{t("builderLoadingPagePresets")}</span>
              </div>
            ) : pagePresets.length === 0 ? (
              <p className="py-16 text-center text-xs text-slate-500">
                {t("builderNoPagePresets")}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pagePresets.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#353945] bg-[#262932] p-4 transition-colors hover:border-indigo-500/70"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
                          {translateCategory(tpl.category, t("builderPageFallback"))}
                        </span>
                        <span className="text-xs text-slate-400">
                          {t("builderSectionsCount", { count: getSectionCount(tpl) })}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{tpl.name}</h3>
                      {tpl.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                          {tpl.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <ActionButton
                        variant="primary"
                        size="sm"
                        dataLabel={`builder-tpl-apply-${tpl.id}`}
                        onClick={() => handleReplaceWithPreset(tpl)}
                        className="flex-1 border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
                      >
                        {t("builderApplyPage")}
                      </ActionButton>
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        dataLabel={`builder-tpl-append-${tpl.id}`}
                        onClick={() => handleInsertBlock(tpl)}
                        title={t("builderAppendSectionsTitle")}
                        className="border-[#3d4251]! bg-[#1e2128]! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
                      >
                        {t("builderAppend")}
                      </ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "blocks" && (
          <>
            {sectionBlocks.length === 0 ? (
              <p className="py-16 text-center text-xs text-slate-500">
                {t("builderNoSectionBlocks")}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sectionBlocks.map((block, idx) => (
                  <div
                    key={block.id || block.key || idx}
                    className="flex flex-col justify-between rounded-2xl border border-[#353945] bg-[#262932] p-4 transition-colors hover:border-indigo-500/70"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                          {translateCategory(block.category, t("builderBlockFallback"))}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">
                        {block.name || block.title || t("builderBlockIndex", { index: idx + 1 })}
                      </h3>
                      {block.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                          {block.description}
                        </p>
                      )}
                    </div>

                    <ActionButton
                      variant="primary"
                      size="sm"
                      dataLabel={`builder-tpl-insert-block-${block.id || block.key || idx}`}
                      onClick={() => handleInsertBlock(block)}
                      className="mt-4 w-full border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
                    >
                      <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                      <span>{t("builderInsertBlock")}</span>
                    </ActionButton>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "my" && (
          <>
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-400">
                <InlineSpinner className="h-5 w-5 text-indigo-400" />
                <span>{t("builderLoadingSavedTemplates")}</span>
              </div>
            ) : myTemplates.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-xs text-slate-400">
                  {t("builderNoSavedTemplatesYet")}
                </p>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveTab("save")}
                  className="mt-3 border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
                >
                  {t("builderSaveCurrentLayout")}
                </ActionButton>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#353945] bg-[#262932] p-4"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                          {translateCategory(tpl.category, t("builderCustom"))}
                        </span>
                        <span className="text-xs text-slate-400">
                          {t("builderSectionsCount", { count: getSectionCount(tpl) })}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{tpl.name}</h3>
                      {tpl.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                          {tpl.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <ActionButton
                        variant="primary"
                        size="sm"
                        dataLabel={`builder-tpl-insert-${tpl.id}`}
                        onClick={() => handleInsertBlock(tpl)}
                        className="flex-1 border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
                      >
                        {t("builderInsert")}
                      </ActionButton>
                      <ActionButton
                        variant="danger-subtle"
                        size="icon"
                        dataLabel={`builder-tpl-delete-${tpl.id}`}
                        loading={deletingId === tpl.id}
                        onClick={() => handleDeleteTemplate(tpl)}
                        aria-label={t("builderDeleteTemplateTitle")}
                      >
                        <i className="fa-solid fa-trash text-xs" aria-hidden="true" />
                      </ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "save" && (
          <form onSubmit={handleSaveTemplate} className="mx-auto max-w-lg space-y-4">
            <div>
              <h3 className="text-sm font-bold text-white">
                {saveSectionTarget
                  ? t("builderSaveSectionAsBlock")
                  : t("builderSavePageAsTemplate")}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {saveSectionTarget
                  ? t("builderSaveSectionAsBlockDesc")
                  : t("builderSavePageAsTemplateDesc", { count: sections.length })}
              </p>
            </div>

            {saveError && <FormErrorBanner message={saveError} />}

            <div className="space-y-1">
              <label htmlFor={nameInputId} className="block text-xs font-medium text-slate-300">
                {t("builderTemplateNameRequiredLabel")}
              </label>
              <input
                id={nameInputId}
                data-label="builder-tpl-name-input"
                type="text"
                required
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder={t("builderTemplateNamePlaceholder")}
                className="w-full rounded-xl border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor={categorySelectId} className="block text-xs font-medium text-slate-300">
                {t("builderCategoryLabel")}
              </label>
              <select
                id={categorySelectId}
                data-label="builder-tpl-category-select"
                value={saveCategory}
                onChange={(e) => setSaveCategory(e.target.value)}
                className="w-full rounded-xl border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="page">{t("builderTplCat_page")}</option>
                <option value="section">{t("builderTplCat_section")}</option>
                <option value="school">{t("builderTplCat_school")}</option>
                <option value="academy">{t("builderTplCat_academy")}</option>
                <option value="profession">{t("builderTplCat_profession")}</option>
                <option value="dawarat">{t("dawarat")}</option>
                <option value="library">{t("library")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor={descInputId} className="block text-xs font-medium text-slate-300">
                {t("builderDescriptionOptional")}
              </label>
              <textarea
                id={descInputId}
                data-label="builder-tpl-desc-input"
                rows={3}
                value={saveDescription}
                onChange={(e) => setSaveDescription(e.target.value)}
                placeholder={t("builderTemplateDescPlaceholder")}
                className="w-full rounded-xl border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <ActionButton
                variant="secondary"
                size="md"
                dataLabel="builder-tpl-save-cancel"
                onClick={onClose}
                className="border-[#353945]! bg-[#262932]! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
              >
                {t("builderCancel")}
              </ActionButton>
              <ActionButton
                type="submit"
                variant="primary"
                size="md"
                dataLabel="builder-tpl-save-submit"
                loading={isSubmitting}
                loadingText={t("builderSaving")}
                className="border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
              >
                {t("builderTabSaveTemplate")}
              </ActionButton>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}

export default TemplateLibraryModal;
