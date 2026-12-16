import React from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { IconButton } from "@/Components/UI/Primitives";
import { translateStatus } from "@/utils/i18nDynamic.js";

export function BuilderToolbar({
  schoolName,
  departmentName,
  pageTitle,
  onTitleChange,
  status = "draft",
  isDirty = false,
  liveUrl,
  device = "desktop",
  onDeviceChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  showNavigator = false,
  onToggleNavigator,
  showRevisions = false,
  onToggleRevisions,
  onOpenTemplates,
  showGlobalSettings = false,
  onToggleGlobalSettings,
  isSaving = false,
  isPublishing = false,
  onSaveDraft,
  onPublish,
  onBack,
  mobileStudioOpen = false,
  onToggleMobileStudio,
}) {
  const { t } = useTranslation();
  const isPublished = status === "published";

  const devices = [
    { id: "desktop", label: t("builderDeviceDesktop"), icon: "fa-desktop" },
    { id: "tablet", label: t("builderDeviceTabletWidth"), icon: "fa-tablet-screen-button" },
    { id: "mobile", label: t("builderDeviceMobileWidth"), icon: "fa-mobile-screen-button" },
  ];

  return (
    <header
      data-label="builder-toolbar"
      className="flex min-h-12 shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-[#2d313d] bg-[#1e2128] px-2.5 py-1.5 text-slate-200 select-none sm:h-12 sm:gap-3 sm:px-3 sm:py-0"
    >
      {/* Left: Back + Breadcrumb + Editable Title + Status */}
      <div className="flex shrink-0 items-center gap-2 sm:min-w-0 sm:flex-1 sm:gap-2.5">
        {onToggleMobileStudio && (
          <IconButton
            size="sm"
            tone={mobileStudioOpen ? "primary" : "neutral"}
            dataLabel="builder-mobile-panel-toggle"
            onClick={onToggleMobileStudio}
            aria-label={t("builderElements", { defaultValue: "Elements & Inspector" })}
            aria-pressed={mobileStudioOpen}
            className="md:hidden border-[#353945]! bg-[#262932]! text-slate-200!"
          >
            <i className="fa-solid fa-sliders text-xs" aria-hidden="true" />
          </IconButton>
        )}

        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-back-btn"
          onClick={onBack}
          tooltip={t("builderBackToPages")}
          aria-label={t("builderBackToPages")}
          className="border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          <i className="fa-solid fa-arrow-left text-xs rtl:rotate-180" aria-hidden="true" />
          <span className="hidden sm:inline">{t("pages")}</span>
        </ActionButton>

        <div className="hidden items-center gap-1.5 text-xs text-slate-400 lg:flex">
          {schoolName && <span className="max-w-[130px] truncate">{schoolName}</span>}
          {schoolName && <i className="fa-solid fa-chevron-right text-xs text-slate-600 rtl:rotate-180" aria-hidden="true" />}
          <span className="max-w-[120px] truncate">{departmentName || t("builderSchoolWide")}</span>
          <i className="fa-solid fa-chevron-right text-xs text-slate-600 rtl:rotate-180" aria-hidden="true" />
        </div>

        <input
          type="text"
          data-label="builder-page-title-input"
          value={pageTitle || ""}
          onChange={(e) => onTitleChange?.(e.target.value)}
          placeholder={t("builderUntitledPage")}
          aria-label={t("builderPageTitle")}
          className="w-28 min-w-[96px] max-w-[220px] truncate rounded-xl border border-transparent bg-[#262932]/60 px-2 py-1 text-xs font-semibold text-white transition-colors hover:border-[#353945] focus:border-indigo-500 focus:bg-[#16181e] focus:outline-none sm:w-48 sm:px-2.5"
        />

        <span
          data-label="builder-status-badge"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isPublished
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-amber-500/15 text-amber-300"
          }`}
        >
          {isPublished ? translateStatus("published") : translateStatus("draft")}
        </span>

        {isDirty && (
          <span
            className="hidden items-center gap-1 text-xs font-medium text-amber-300/90 md:inline-flex"
            title={t("builderUnsavedDraftChanges")}
          >
            <i className="fa-solid fa-pen text-xs" aria-hidden="true" />
            {t("builderUnsaved")}
          </span>
        )}
      </div>

      {/* Center: Responsive Device Switcher & Undo/Redo */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <div
          role="group"
          aria-label={t("builderPreviewDevice")}
          className="flex items-center gap-0.5 rounded-full border border-[#353945] bg-[#16181e] p-0.5"
        >
          {devices.map((d) => {
            const active = device === d.id;
            return (
              <IconButton
                key={d.id}
                size="sm"
                tone={active ? "primary" : "neutral"}
                dataLabel={`builder-device-${d.id}`}
                onClick={() => onDeviceChange?.(d.id)}
                aria-label={d.label}
                aria-pressed={active}
                className={
                  active
                    ? "border-indigo-500! bg-indigo-600! text-white!"
                    : "border-transparent! bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-100!"
                }
              >
                <i className={`fa-solid ${d.icon}`} aria-hidden="true" />
              </IconButton>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 rounded-full border border-[#353945] bg-[#16181e] p-0.5">
          <IconButton
            size="sm"
            tone="neutral"
            dataLabel="builder-undo-btn"
            disabled={!canUndo}
            onClick={onUndo}
            tooltip={t("builderUndoShortcut")}
            aria-label={t("builderUndo")}
            className="border-transparent! bg-transparent! text-slate-200! hover:bg-[#262932]! disabled:opacity-35!"
          >
            <i className="fa-solid fa-rotate-left" aria-hidden="true" />
          </IconButton>
          <IconButton
            size="sm"
            tone="neutral"
            dataLabel="builder-redo-btn"
            disabled={!canRedo}
            onClick={onRedo}
            tooltip={t("builderRedoShortcut")}
            aria-label={t("builderRedo")}
            className="border-transparent! bg-transparent! text-slate-200! hover:bg-[#262932]! disabled:opacity-35!"
          >
            <i className="fa-solid fa-rotate-right" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {/* Right: Studio Tools + Live Preview + Save Draft + Publish */}
      <div className="flex shrink-0 items-center justify-end gap-1.5 sm:flex-1">
        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-navigator-btn"
          onClick={onToggleNavigator}
          tooltip={t("builderNavigatorTree")}
          aria-label={t("builderNavigatorTree")}
          aria-pressed={showNavigator}
          className={
            showNavigator
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-layer-group text-xs" aria-hidden="true" />
          <span className="hidden xl:inline">{t("builderNavigator")}</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-revisions-btn"
          onClick={onToggleRevisions}
          tooltip={t("builderHistoryRevisions")}
          aria-label={t("builderHistoryRevisions")}
          aria-pressed={showRevisions}
          className={
            showRevisions
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-clock-rotate-left text-xs" aria-hidden="true" />
          <span className="hidden xl:inline">{t("builderHistory")}</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-templates-btn"
          onClick={onOpenTemplates}
          tooltip={t("builderTemplatesBlocks")}
          aria-label={t("builderTemplatesBlocks")}
          className="border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          <i className="fa-regular fa-folder-open text-xs" aria-hidden="true" />
          <span className="hidden xl:inline">{t("builderTemplates")}</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-global-settings-btn"
          onClick={onToggleGlobalSettings}
          tooltip={t("builderSiteSettingsSeo")}
          aria-label={t("builderSiteSettingsSeo")}
          aria-pressed={showGlobalSettings}
          className={
            showGlobalSettings
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-gear text-xs" aria-hidden="true" />
          <span className="hidden 2xl:inline">{t("builderSiteSettings")}</span>
        </ActionButton>

        {liveUrl && (
          <ActionTooltip label={t("builderOpenLiveNewTab")}>
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-label="builder-preview-link"
              aria-label={t("builderOpenLiveNewTab")}
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#353945] bg-[#262932] px-3 text-xs font-medium leading-none text-slate-200 transition-[border-radius,background-color,border-color] hover:border-slate-500 hover:bg-[#2d313d] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <i className="fa-regular fa-eye text-xs text-indigo-400" aria-hidden="true" />
              <span className="hidden md:inline">{t("builderPreview")}</span>
            </a>
          </ActionTooltip>
        )}

        <ActionButton
          variant="secondary"
          size="sm"
          dataLabel="builder-save-draft-btn"
          loading={isSaving}
          disabled={isPublishing}
          onClick={onSaveDraft}
          loadingText={t("builderSaving")}
          tooltip={t("builderSaveDraftShortcut")}
          className="shrink-0 border-[#353945]! bg-[#262932]! text-slate-100! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          {t("builderSaveDraft")}
        </ActionButton>

        <ActionButton
          variant="primary"
          size="sm"
          dataLabel="builder-publish-btn"
          loading={isPublishing}
          disabled={isSaving}
          onClick={onPublish}
          loadingText={t("builderPublishing")}
          className="shrink-0 border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
        >
          {t("builderPublish")}
        </ActionButton>
      </div>
    </header>
  );
}

export default BuilderToolbar;
