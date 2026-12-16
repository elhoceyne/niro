import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ActionButton,
  FormErrorBanner,
  PageLoader,
  SafeBoundary,
} from "@/Components/Resilience";
import { useLandingPage, useLandingPageActions } from "@/hooks/useLandingPages.js";
import * as landingPagesService from "@/services/landingPages.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { createColumn, deepClone, findNodeById } from "./core/schema";
import { useBuilderStore } from "./core/useBuilderStore";
import { BuilderToolbar } from "./components/BuilderToolbar";
import { ElementsPanel } from "./components/ElementsPanel";
import { InspectorPanel } from "./components/InspectorPanel";
import { GlobalSettingsPanel } from "./components/GlobalSettingsPanel";
import { BuilderCanvas } from "./components/BuilderCanvas";
import { NavigatorPanel } from "./components/NavigatorPanel";
import { RevisionsPanel } from "./components/RevisionsPanel";
import { TemplateLibraryModal } from "./components/TemplateLibraryModal";
import { ContextMenu } from "./components/ContextMenu";

function buildLivePageUrl(schoolSlug, page) {
  if (!schoolSlug || !page) return null;
  const deptSlug = page.department?.slug || "";
  const base = `/s/${schoolSlug}${deptSlug ? `/${deptSlug}` : ""}`;
  return page.is_home ? base : `${base}/p/${page.slug}`;
}

export function EditorPage() {
  const { t } = useTranslation();
  const { pageId, id } = useParams();
  const resolvedId = pageId || id;
  const navigate = useNavigate();

  const { landingPage, isLoading, error, reload } = useLandingPage(resolvedId);
  const {
    publish,
    restoreRevision,
    actioningId,
    isPending: isActionPending,
  } = useLandingPageActions();

  const {
    pageMeta,
    sections,
    globalStyles,
    selectedId,
    selectedNode,
    device,
    clipboard,
    styleClipboard,
    isDirty,
    history,
    canUndo,
    canRedo,
    initDocument,
    selectElement,
    setDevice,
    addSection,
    updateSection,
    deleteElement,
    duplicateElement,
    moveSection,
    addWidget,
    updateWidgetSettings,
    updateElementStyles,
    updateElementAdvanced,
    moveWidget,
    resizeColumns,
    copyElement,
    pasteElement,
    copyStyle,
    pasteStyle,
    resetStyle,
    toggleVisibility,
    renameElement,
    updateGlobalStyles,
    updatePageMeta,
    undo,
    redo,
    importJson,
    markSaved,
  } = useBuilderStore();

  const initializedIdRef = useRef(null);
  const [leftMode, setLeftMode] = useState("elements"); // "elements" | "inspector" | "global"
  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);
  const [appendTargetColId, setAppendTargetColId] = useState(null);
  const [showNavigator, setShowNavigator] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [saveSectionTarget, setSaveSectionTarget] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const [liveData, setLiveData] = useState({
    groups: [],
    teachers: [],
    dawarat: [],
    products: [],
  });
  const [publicDepartments, setPublicDepartments] = useState([]);
  const [publicSchool, setPublicSchool] = useState(null);

  useEffect(() => {
    if (!landingPage || !landingPage.id) return;
    if (initializedIdRef.current === landingPage.id) return;
    initializedIdRef.current = landingPage.id;
    initDocument(landingPage);
  }, [landingPage, initDocument]);

  useEffect(() => {
    let active = true;
    const schoolSlug = landingPage?.school?.slug;
    if (!schoolSlug) return undefined;

    const deptSlug = landingPage?.department?.slug || null;
    const pageSlug = landingPage?.is_home ? null : landingPage?.slug || null;

    landingPagesService
      .fetchPublicPage(schoolSlug, deptSlug, pageSlug, { silent404: true, silent: true })
      .then((res) => {
        if (!active || !res) return;
        if (res.live_data) setLiveData(res.live_data);
        if (Array.isArray(res.departments)) setPublicDepartments(res.departments);
        if (res.school) setPublicSchool(res.school);
      })
      .catch(() => {
        // Fallback gracefully for draft/unpublished pages
      });

    return () => {
      active = false;
    };
  }, [
    landingPage?.id,
    landingPage?.school?.slug,
    landingPage?.department?.slug,
    landingPage?.slug,
    landingPage?.is_home,
  ]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const handleSaveDraft = useCallback(async () => {
    if (!resolvedId || isSaving) return false;
    setIsSaving(true);
    try {
      const updated = await landingPagesService.updateLandingPage(resolvedId, {
        title: pageMeta.title,
        draft_schema: sections,
        global_styles: globalStyles,
        seo: pageMeta.seo,
      });
      markSaved(updated?.updated_at || new Date().toISOString());
      notifySuccess(t("builderDraftSaved"));
      return true;
    } catch (err) {
      notifyError(err?.response?.data?.message || t("builderFailedSaveDraft"));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [resolvedId, isSaving, pageMeta.title, pageMeta.seo, sections, globalStyles, markSaved, t]);

  const handlePublish = useCallback(async () => {
    if (!resolvedId || isPublishing) return;
    setIsPublishing(true);
    try {
      await landingPagesService.updateLandingPage(resolvedId, {
        title: pageMeta.title,
        draft_schema: sections,
        global_styles: globalStyles,
        seo: pageMeta.seo,
      });
      const res = await publish(resolvedId);
      if (res?.success && res.data) {
        updatePageMeta({ status: "published", published_at: res.data.published_at });
        markSaved(res.data.updated_at || new Date().toISOString());
      }
    } catch (err) {
      notifyError(err?.response?.data?.message || t("builderFailedPublish"));
    } finally {
      setIsPublishing(false);
    }
  }, [
    resolvedId,
    isPublishing,
    pageMeta.title,
    pageMeta.seo,
    sections,
    globalStyles,
    publish,
    updatePageMeta,
    markSaved,
    t,
  ]);

  const handleBack = useCallback(async () => {
    if (isDirty) {
      const confirmed = await confirmAction({
        title: t("builderUnsavedTitle"),
        text: t("builderUnsavedConfirmText"),
        confirmText: t("builderLeaveStudio"),
        cancelText: t("builderStay"),
      });
      if (!confirmed) return;
    }
    navigate("/saas/pages");
  }, [isDirty, navigate, t]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const isMod = e.metaKey || e.ctrlKey;

      if (isMod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveDraft();
        return;
      }

      if (isTyping) return;

      if (isMod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (isMod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }

      if (isMod && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault();
        duplicateElement(selectedId);
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        deleteElement(selectedId);
        return;
      }

      if (e.key === "Escape") {
        setContextMenu(null);
        selectElement(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handleSaveDraft,
    undo,
    redo,
    duplicateElement,
    deleteElement,
    selectElement,
    selectedId,
  ]);

  const handleSelectElement = useCallback(
    (idToSelect) => {
      selectElement(idToSelect);
      if (idToSelect) {
        setLeftMode("inspector");
      }
    },
    [selectElement]
  );

  const handleAppendWidget = useCallback(
    (widgetType) => {
      const targetId = appendTargetColId || selectedId || null;
      addWidget(targetId, widgetType);
      setAppendTargetColId(null);
      setLeftMode("inspector");
    },
    [appendTargetColId, selectedId, addWidget]
  );

  const handleUpdateNode = useCallback(
    (nodeId, nodeType, patch) => {
      if (nodeType === "section") {
        updateSection(nodeId, patch);
        return;
      }
      if (nodeType === "column") {
        if (patch.width !== undefined && selectedNode?.sectionId) {
          resizeColumns(selectedNode.sectionId, {
            columnId: nodeId,
            width: patch.width,
          });
        }
        if (patch.styles) {
          updateElementStyles(nodeId, patch.styles);
        }
        if (patch.settings) {
          updateElementAdvanced(nodeId, patch.settings);
        }
        return;
      }
      if (nodeType === "widget") {
        if (patch.settings) {
          updateWidgetSettings(nodeId, patch.settings);
        }
        if (patch.styles) {
          updateElementStyles(nodeId, patch.styles);
        }
      }
    },
    [
      updateSection,
      resizeColumns,
      selectedNode?.sectionId,
      updateElementStyles,
      updateElementAdvanced,
      updateWidgetSettings,
    ]
  );

  const handleApplyColumnPreset = useCallback(
    (sectionId, widths) => {
      const found = findNodeById(sections, sectionId);
      if (!found || found.kind !== "section") return;
      const existingCols = deepClone(found.node.columns || []);

      const nextCols = widths.map((w, idx) => {
        if (existingCols[idx]) {
          return { ...existingCols[idx], width: w };
        }
        return createColumn(w);
      });

      if (existingCols.length > widths.length && nextCols.length > 0) {
        const leftoverWidgets = existingCols
          .slice(widths.length)
          .flatMap((c) => c.widgets || []);
        nextCols[nextCols.length - 1].widgets = [
          ...(nextCols[nextCols.length - 1].widgets || []),
          ...leftoverWidgets,
        ];
      }

      updateSection(sectionId, { columns: nextCols });
    },
    [sections, updateSection]
  );

  const handleInsertSections = useCallback(
    (newSections) => {
      newSections.forEach((sec) => {
        addSection(sec);
      });
    },
    [addSection]
  );

  const handleReplacePage = useCallback(
    ({ sections: nextSections, globalStyles: nextGlobalStyles }) => {
      importJson({
        sections: nextSections,
        globalStyles: nextGlobalStyles || globalStyles,
      });
    },
    [importJson, globalStyles]
  );

  const mergedLiveData = useMemo(
    () => ({
      ...(liveData || {}),
      departments:
        Array.isArray(publicDepartments) && publicDepartments.length > 0
          ? publicDepartments
          : liveData?.departments || [],
    }),
    [liveData, publicDepartments]
  );

  const liveUrl = useMemo(() => {
    const schoolSlug = landingPage?.school?.slug || publicSchool?.slug;
    if (!schoolSlug || !landingPage) return null;
    return buildLivePageUrl(schoolSlug, {
      ...landingPage,
      title: pageMeta.title,
    });
  }, [landingPage, publicSchool, pageMeta.title]);

  if (isLoading) {
    return (
      <div
        data-theme="dark"
        className="flex h-screen w-screen items-center justify-center bg-[#14161b] text-slate-200"
      >
        <PageLoader label={t("builderLoadingStudio")} />
      </div>
    );
  }

  if (error || !landingPage) {
    return (
      <div
        data-theme="dark"
        className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-[#14161b] p-6 text-slate-200"
      >
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#353945] bg-[#1e2128] p-6">
          <FormErrorBanner message={error || t("builderPageNotFound")} />
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/saas/pages"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#353945] bg-[#262932] px-4 text-xs font-medium leading-none text-slate-200 transition-[border-radius,background-color,border-color] hover:border-slate-500 hover:bg-[#2d313d] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <i className="fa-solid fa-arrow-left text-xs rtl:rotate-180" aria-hidden="true" />
              <span>{t("builderBackToPages")}</span>
            </Link>
            <ActionButton variant="primary" size="md" onClick={reload}>
              {t("retry")}
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  const effectiveLeftMode =
    leftMode === "inspector" && !selectedNode ? "elements" : leftMode;

  return (
    <div
      data-theme="dark"
      data-label="builder-studio-page"
      className="flex h-screen w-screen flex-col overflow-hidden bg-[#14161b] text-slate-100"
    >
      <BuilderToolbar
        schoolName={landingPage.school?.name || publicSchool?.name}
        departmentName={landingPage.department?.name}
        pageTitle={pageMeta.title}
        onTitleChange={(val) => updatePageMeta({ title: val })}
        status={pageMeta.status}
        isDirty={isDirty}
        liveUrl={liveUrl}
        device={device}
        onDeviceChange={setDevice}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        showNavigator={showNavigator}
        onToggleNavigator={() => setShowNavigator((p) => !p)}
        showRevisions={showRevisions}
        onToggleRevisions={() => setShowRevisions((p) => !p)}
        onOpenTemplates={() => {
          setSaveSectionTarget(null);
          setShowTemplatesModal(true);
        }}
        showGlobalSettings={effectiveLeftMode === "global"}
        onToggleGlobalSettings={() => {
          setLeftMode((m) => (m === "global" ? "elements" : "global"));
          setMobileStudioOpen(true);
        }}
        mobileStudioOpen={mobileStudioOpen}
        onToggleMobileStudio={() => setMobileStudioOpen((p) => !p)}
        isSaving={isSaving}
        isPublishing={isPublishing || isActionPending}
        onSaveDraft={handleSaveDraft}
        onPublish={handlePublish}
        onBack={handleBack}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {mobileStudioOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileStudioOpen(false)}
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
          />
        )}

        {/* Left Studio Drawer */}
        <aside
          data-label="builder-left-drawer"
          className={`${
            mobileStudioOpen ? "flex fixed inset-y-0 start-0 z-40 w-[300px] max-w-[85vw] shadow-2xl" : "hidden"
          } h-full shrink-0 flex-col border-e border-[#2d313d] bg-[#1e2128] md:static md:z-auto md:flex md:w-[310px] md:shadow-none`}
        >
          {/* Quick Mode Switcher */}
          <div
            role="tablist"
            aria-label={t("builderPanelModeAria")}
            className="flex items-center gap-1 border-b border-[#2d313d] bg-[#16181e] p-1"
          >
            <div className="grid flex-1 grid-cols-3 gap-1">
              {[
                { id: "elements", label: t("builderElements"), icon: "fa-solid fa-grip" },
                { id: "inspector", label: t("builderInspector"), icon: "fa-solid fa-sliders" },
                { id: "global", label: t("builderSite"), icon: "fa-solid fa-palette" },
              ].map((item) => {
                const isActive = effectiveLeftMode === item.id;
                return (
                  <ActionButton
                    key={item.id}
                    role="tab"
                    aria-selected={isActive}
                    dataLabel={`builder-mode-tab-${item.id}`}
                    variant={isActive ? "secondary" : "ghost"}
                    size="xs"
                    onClick={() => setLeftMode(item.id)}
                    className={
                      isActive
                        ? "border-[#353945]! bg-[#262932]! text-indigo-300!"
                        : "border-transparent! bg-transparent! text-slate-400! hover:bg-[#222630]! hover:text-slate-100!"
                    }
                  >
                    <i className={`${item.icon} text-xs`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </ActionButton>
                );
              })}
            </div>
            <button
              type="button"
              data-label="builder-mobile-drawer-close"
              onClick={() => setMobileStudioOpen(false)}
              aria-label={t("close", { defaultValue: "Close" })}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-[#262932] hover:text-white md:hidden"
            >
              <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <SafeBoundary>
              {effectiveLeftMode === "global" ? (
                <GlobalSettingsPanel
                  globalStyles={globalStyles}
                  seo={pageMeta.seo}
                  sections={sections}
                  pageTitle={pageMeta.title}
                  onUpdateGlobalStyles={updateGlobalStyles}
                  onUpdateSeo={(patch) => updatePageMeta({ seo: patch })}
                  onImportSchema={({
                    sections: importedSections,
                    globalStyles: importedStyles,
                    seo: importedSeo,
                  }) => {
                    importJson({
                      sections: importedSections,
                      globalStyles: importedStyles || globalStyles,
                      pageMeta: importedSeo ? { seo: importedSeo } : undefined,
                    });
                  }}
                  onClose={() => setLeftMode("elements")}
                />
              ) : effectiveLeftMode === "inspector" ? (
                <InspectorPanel
                  selectedNode={selectedNode?.node || null}
                  selectedType={selectedNode?.kind || null}
                  device={device}
                  onDeviceChange={setDevice}
                  onUpdateNode={handleUpdateNode}
                  onApplyColumnPreset={handleApplyColumnPreset}
                  onDuplicate={(nodeId) => duplicateElement(nodeId)}
                  onDelete={(nodeId) => deleteElement(nodeId)}
                  onBackToElements={() => setLeftMode("elements")}
                />
              ) : (
                <ElementsPanel
                  onAppendWidget={handleAppendWidget}
                  onSwitchToGlobal={() => setLeftMode("global")}
                />
              )}
            </SafeBoundary>
          </div>
        </aside>

        {/* Center Live Canvas */}
        <SafeBoundary>
          <BuilderCanvas
            sections={sections}
            globalStyles={globalStyles}
            device={device}
            selectedId={selectedId}
            liveData={mergedLiveData}
            school={publicSchool || landingPage.school}
            department={landingPage.department}
            departments={publicDepartments}
            onSelect={(elId) => handleSelectElement(elId)}
            onClearSelection={() => selectElement(null)}
            onAddSection={(widths) => addSection(widths)}
            onInsertSectionAbove={(idx) => addSection([100], idx)}
            onMoveSection={(secId, targetIdx) => moveSection(secId, targetIdx)}
            onDuplicateNode={(nodeId) => duplicateElement(nodeId)}
            onDeleteNode={(nodeId) => deleteElement(nodeId)}
            onSaveSectionAsTemplate={(sec) => {
              setSaveSectionTarget(sec);
              setShowTemplatesModal(true);
            }}
            onResizeColumns={(secId, widths) => resizeColumns(secId, widths)}
            onDropNewWidget={(widgetType, colId, index) => {
              addWidget(colId, widgetType, index);
              setLeftMode("inspector");
            }}
            onMoveWidget={(widgetId, _srcCol, targetColId, targetIndex) =>
              moveWidget(widgetId, targetColId, targetIndex)
            }
            onClickAddWidgetInColumn={(colId) => {
              setAppendTargetColId(colId);
              selectElement(colId);
              setLeftMode("elements");
            }}
            onInlineEditWidget={(widgetId, patch) =>
              updateWidgetSettings(widgetId, patch)
            }
            onOpenTemplates={() => {
              setSaveSectionTarget(null);
              setShowTemplatesModal(true);
            }}
            onOpenContextMenu={(x, y, targetId, targetType) => {
              selectElement(targetId);
              setContextMenu({ x, y, targetId, targetType });
            }}
          />
        </SafeBoundary>

        {/* Optional Docked Navigator */}
        {showNavigator && (
          <div className="fixed inset-y-0 end-0 z-40 flex h-full shadow-2xl md:static md:z-auto md:shadow-none">
            <SafeBoundary>
              <NavigatorPanel
                sections={sections}
                selectedId={selectedId}
                onSelect={(elId) => handleSelectElement(elId)}
                onRename={(elId, _type, nextName) => renameElement(elId, nextName)}
                onToggleVisibility={(elId) => toggleVisibility(elId)}
                onDuplicate={(elId) => duplicateElement(elId)}
                onDelete={(elId) => deleteElement(elId)}
                onClose={() => setShowNavigator(false)}
              />
            </SafeBoundary>
          </div>
        )}

        {/* Optional Docked Revisions & History */}
        {showRevisions && (
          <div className="fixed inset-y-0 end-0 z-40 flex h-full shadow-2xl md:static md:z-auto md:shadow-none">
            <SafeBoundary>
              <RevisionsPanel
                pageId={resolvedId}
                initialRevisions={landingPage.revisions || []}
                pastSnapshots={history?.past || []}
                futureSnapshots={history?.future || []}
                onUndo={undo}
                onRedo={redo}
                restoreAction={restoreRevision}
                restoringId={actioningId}
                onRestoreRevision={(restoredPage) => {
                  if (restoredPage) {
                    initDocument(restoredPage);
                  }
                }}
                onClose={() => setShowRevisions(false)}
              />
            </SafeBoundary>
          </div>
        )}
      </div>

      {/* Modals & Floating Context Menu */}
      <SafeBoundary>
        <TemplateLibraryModal
          isOpen={showTemplatesModal}
          onClose={() => {
            setShowTemplatesModal(false);
            setSaveSectionTarget(null);
          }}
          schoolId={landingPage.school_id}
          sections={sections}
          globalStyles={globalStyles}
          saveSectionTarget={saveSectionTarget}
          onInsertSections={handleInsertSections}
          onReplacePage={handleReplacePage}
        />
      </SafeBoundary>

      <ContextMenu
        position={contextMenu ? { x: contextMenu.x, y: contextMenu.y } : null}
        targetType={contextMenu?.targetType}
        canPaste={Boolean(clipboard)}
        canPasteStyle={Boolean(styleClipboard)}
        onEdit={() => {
          if (contextMenu?.targetId) handleSelectElement(contextMenu.targetId);
        }}
        onDuplicate={() => {
          if (contextMenu?.targetId) duplicateElement(contextMenu.targetId);
        }}
        onCopy={() => {
          if (contextMenu?.targetId) {
            copyElement(contextMenu.targetId);
            notifySuccess(t("builderCopiedElement"));
          }
        }}
        onPaste={() => {
          if (contextMenu?.targetId) pasteElement(contextMenu.targetId);
        }}
        onCopyStyle={() => {
          if (contextMenu?.targetId) {
            copyStyle(contextMenu.targetId);
            notifySuccess(t("builderCopiedStyle"));
          }
        }}
        onPasteStyle={() => {
          if (contextMenu?.targetId) pasteStyle(contextMenu.targetId);
        }}
        onResetStyle={() => {
          if (contextMenu?.targetId) resetStyle(contextMenu.targetId);
        }}
        onSaveAsTemplate={() => {
          if (contextMenu?.targetId && contextMenu.targetType === "section") {
            const found = findNodeById(sections, contextMenu.targetId);
            if (found?.node) {
              setSaveSectionTarget(found.node);
              setShowTemplatesModal(true);
            }
          }
        }}
        onDelete={() => {
          if (contextMenu?.targetId) deleteElement(contextMenu.targetId);
        }}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
}

export default EditorPage;
