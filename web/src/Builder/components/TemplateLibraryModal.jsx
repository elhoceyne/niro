import React, { useEffect, useMemo, useState } from "react";
import * as templatesModule from "../core/templates";
import { useBuilderTemplates } from "@/hooks/useLandingPages.js";
import * as landingPagesService from "@/services/landingPages.js";
import { ActionButton, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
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
  const [activeTab, setActiveTab] = useState(saveSectionTarget ? "save" : "blocks");
  const [search, setSearch] = useState("");
  const [saveName, setSaveName] = useState("");
  const [saveCategory, setSaveCategory] = useState(saveSectionTarget ? "section" : "page");
  const [saveDescription, setSaveDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (isOpen && saveSectionTarget) {
      setActiveTab("save");
      setSaveCategory("section");
      setSaveName(saveSectionTarget.label || "Saved Section Block");
    }
  }, [isOpen, saveSectionTarget]);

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
      notifyError("Template has no sections");
      return;
    }
    onInsertSections?.(cloned);
    notifySuccess(`Inserted "${tpl.name || tpl.title || "Block"}"`);
    onClose?.();
  };

  const handleReplaceWithPreset = async (tpl) => {
    const confirmed = await confirmAction({
      title: `Apply "${tpl.name}"?`,
      text: "This will replace the current canvas layout with the selected page template.",
      confirmText: "Apply Template",
      confirmButtonColor: "#4f46e5",
    });
    if (!confirmed) return;

    const cloned = extractSchemaSections(tpl);
    onReplacePage?.({
      sections: cloned,
      globalStyles: tpl.global_styles || null,
    });
    notifySuccess(`Applied template "${tpl.name}"`);
    onClose?.();
  };

  const handleDeleteTemplate = async (tpl) => {
    const confirmed = await confirmAction({
      title: `Delete "${tpl.name}"?`,
      text: "This saved template will be permanently removed.",
      confirmText: "Delete",
    });
    if (!confirmed) return;

    setDeletingId(tpl.id);
    try {
      await landingPagesService.deleteTemplate(tpl.id);
      notifySuccess("Template deleted");
      await reload();
    } catch (err) {
      notifyError(err?.response?.data?.message || "Failed to delete template");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!saveName.trim()) {
      setSaveError("Template name is required.");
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
      notifySuccess("Saved to My Templates");
      setSaveName("");
      setSaveDescription("");
      await reload();
      setActiveTab("my");
    } catch (err) {
      setSaveError(err?.response?.data?.message || "Failed to save template");
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabs = [
    { id: "presets", label: "Page Presets", icon: "fa-solid fa-wand-magic-sparkles" },
    { id: "blocks", label: "Section Blocks", icon: "fa-solid fa-cubes" },
    { id: "my", label: "My Templates", icon: "fa-regular fa-bookmark" },
    { id: "save", label: "Save Template", icon: "fa-solid fa-floppy-disk" },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#353945] bg-[#1e2128] text-slate-200 shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#2d313d] bg-[#191c22] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400">
              <i className="fa-regular fa-folder-open text-xs" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">Template Library</h2>
              <p className="text-[11px] text-slate-400">
                Insert starter pages, modular section blocks, or reusable templates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-[#2c303b] hover:text-white"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {/* Navigation Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2d313d] bg-[#262932] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-300 hover:bg-[#313542]"
                }`}
              >
                <i className={`${tab.icon} text-[11px]`} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {activeTab !== "save" && (
            <div className="relative w-56">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates..."
                className="w-full rounded-md border border-[#353945] bg-[#16181e] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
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
                <div className="flex items-center justify-center py-16 text-xs text-slate-400">
                  <InlineSpinner className="h-5 w-5 text-indigo-400" />
                  <span className="ml-2">Loading page presets...</span>
                </div>
              ) : pagePresets.length === 0 ? (
                <p className="py-16 text-center text-xs text-slate-500">
                  No page presets found.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {pagePresets.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-xl border border-[#353945] bg-[#262932] p-4 transition-colors hover:border-indigo-500/70"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-300">
                            {tpl.category || "Page"}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {getSectionCount(tpl)} sections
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
                        <button
                          type="button"
                          onClick={() => handleReplaceWithPreset(tpl)}
                          className="flex-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Apply Page
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInsertBlock(tpl)}
                          className="rounded-md border border-[#3d4251] bg-[#1e2128] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#2d313d]"
                          title="Append sections to current page"
                        >
                          Append
                        </button>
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
                  No section blocks available.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sectionBlocks.map((block, idx) => (
                    <div
                      key={block.id || block.key || idx}
                      className="flex flex-col justify-between rounded-xl border border-[#353945] bg-[#262932] p-4 transition-colors hover:border-indigo-500/70"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                            {block.category || "Block"}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white">
                          {block.name || block.title || `Block ${idx + 1}`}
                        </h3>
                        {block.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                            {block.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleInsertBlock(block)}
                        className="mt-4 w-full rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        <i className="fa-solid fa-plus mr-1.5 text-[10px]" />
                        Insert Block
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {activeTab === "my" && (
            <>
              {isLoading ? (
                <div className="flex items-center justify-center py-16 text-xs text-slate-400">
                  <InlineSpinner className="h-5 w-5 text-indigo-400" />
                  <span className="ml-2">Loading saved templates...</span>
                </div>
              ) : myTemplates.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-xs text-slate-400">
                    You haven&apos;t saved any templates yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("save")}
                    className="mt-3 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Save Current Layout
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {myTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="flex flex-col justify-between rounded-xl border border-[#353945] bg-[#262932] p-4"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-700 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                            {tpl.category || "Custom"}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {getSectionCount(tpl)} sections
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
                        <button
                          type="button"
                          onClick={() => handleInsertBlock(tpl)}
                          className="flex-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Insert
                        </button>
                        <ActionButton
                          variant="ghost"
                          loading={deletingId === tpl.id}
                          onClick={() => handleDeleteTemplate(tpl)}
                          className="h-8 border border-[#3d4251] px-2.5 text-xs text-rose-400 hover:bg-rose-500/15"
                          title="Delete template"
                        >
                          <i className="fa-solid fa-trash text-[11px]" />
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
                    ? "Save Section as Reusable Block"
                    : "Save Current Page as Template"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {saveSectionTarget
                    ? "This section and all of its columns and widgets will be saved to My Templates."
                    : `Saves all ${sections.length} section(s) and your current Global Styles to My Templates.`}
                </p>
              </div>

              {saveError && <FormErrorBanner message={saveError} />}

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  Template Name *
                </label>
                <input
                  type="text"
                  required
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g., Campus Hero & Admissions Section"
                  className="w-full rounded-md border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Category</label>
                <select
                  value={saveCategory}
                  onChange={(e) => setSaveCategory(e.target.value)}
                  className="w-full rounded-md border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="page">Full Page</option>
                  <option value="section">Section Block</option>
                  <option value="school">General School</option>
                  <option value="academy">Language Academy</option>
                  <option value="profession">Vocational</option>
                  <option value="dawarat">Dawarat</option>
                  <option value="library">Library</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  Description (Optional)
                </label>
                <textarea
                  rows={3}
                  value={saveDescription}
                  onChange={(e) => setSaveDescription(e.target.value)}
                  placeholder="Short note about when to reuse this template..."
                  className="w-full rounded-md border border-[#353945] bg-[#16181e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-[#353945] bg-[#262932] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[#2d313d]"
                >
                  Cancel
                </button>
                <ActionButton
                  type="submit"
                  variant="primary"
                  loading={isSubmitting}
                  loadingText="Saving..."
                  className="bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Save Template
                </ActionButton>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default TemplateLibraryModal;
