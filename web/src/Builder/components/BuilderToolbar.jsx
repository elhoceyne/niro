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
}) {
  const { t } = useTranslation();
  const isPublished = status === "published";

  const devices = [
    { id: "desktop", label: t("builderDeviceDesktop"), icon: "fa-desktop" },
    { id: "tablet", label: t("builderDeviceTabletWidth"), icon: "fa-tablet-screen-button" },
    { id: "mobile", label: t("builderDeviceMobileWidth"), icon: "fa-mobile-screen-button" },
  ];

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#2d313d] bg-[#1e2128] px-3 text-slate-200 select-none">
      {/* Left: Back + Breadcrumb + Editable Title + Status */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <ActionButton
          variant="secondary"
          size="sm"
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
          value={pageTitle || ""}
          onChange={(e) => onTitleChange?.(e.target.value)}
          placeholder={t("builderUntitledPage")}
          aria-label={t("builderPageTitle")}
          className="w-36 min-w-[110px] max-w-[220px] truncate rounded-xl border border-transparent bg-[#262932]/60 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:border-[#353945] focus:border-indigo-500 focus:bg-[#16181e] focus:outline-none sm:w-48"
        />

        <span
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
      <div className="flex items-center gap-2">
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
      <div className="flex flex-1 items-center justify-end gap-1.5">
        <ActionButton
          variant="secondary"
          size="sm"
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
              aria-label={t("builderOpenLiveNewTab")}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[#353945] bg-[#262932] px-3 text-xs font-medium leading-none text-slate-200 transition-[border-radius,background-color,border-color] hover:border-slate-500 hover:bg-[#2d313d] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <i className="fa-regular fa-eye text-xs text-indigo-400" aria-hidden="true" />
              <span className="hidden md:inline">{t("builderPreview")}</span>
            </a>
          </ActionTooltip>
        )}

        <ActionButton
          variant="secondary"
          size="sm"
          loading={isSaving}
          disabled={isPublishing}
          onClick={onSaveDraft}
          loadingText={t("builderSaving")}
          tooltip={t("builderSaveDraftShortcut")}
          className="border-[#353945]! bg-[#262932]! text-slate-100! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          {t("builderSaveDraft")}
        </ActionButton>

        <ActionButton
          variant="primary"
          size="sm"
          loading={isPublishing}
          disabled={isSaving}
          onClick={onPublish}
          loadingText={t("builderPublishing")}
          className="border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
        >
          {t("builderPublish")}
        </ActionButton>
      </div>
    </header>
  );
}

export default BuilderToolbar;
