import React from "react";
import { ActionButton } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";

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
  const isPublished = status === "published";

  const devices = [
    { id: "desktop", label: "Desktop", icon: "fa-desktop" },
    { id: "tablet", label: "Tablet (768px)", icon: "fa-tablet-screen-button" },
    { id: "mobile", label: "Mobile (375px)", icon: "fa-mobile-screen-button" },
  ];

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#2d313d] bg-[#1e2128] px-3 text-slate-200 select-none">
      {/* Left: Back + Breadcrumb + Editable Title + Status */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <ActionButton
          variant="secondary"
          size="sm"
          onClick={onBack}
          title="Back to Pages"
          aria-label="Back to Pages"
          className="border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          <i className="fa-solid fa-arrow-left text-[11px] rtl:rotate-180" aria-hidden="true" />
          <span className="hidden sm:inline">Pages</span>
        </ActionButton>

        <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 lg:flex">
          {schoolName && <span className="max-w-[130px] truncate">{schoolName}</span>}
          {schoolName && <i className="fa-solid fa-chevron-right text-[8px] text-slate-600 rtl:rotate-180" />}
          <span className="max-w-[120px] truncate">{departmentName || "School-wide"}</span>
          <i className="fa-solid fa-chevron-right text-[8px] text-slate-600 rtl:rotate-180" />
        </div>

        <input
          type="text"
          value={pageTitle || ""}
          onChange={(e) => onTitleChange?.(e.target.value)}
          placeholder="Untitled Page"
          aria-label="Page title"
          className="w-36 min-w-[110px] max-w-[220px] truncate rounded border border-transparent bg-[#262932]/60 px-2 py-1 text-xs font-semibold text-white transition-colors hover:border-[#353945] focus:border-indigo-500 focus:bg-[#16181e] focus:outline-none sm:w-48"
        />

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            isPublished
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-amber-500/15 text-amber-300"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isPublished ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          {isPublished ? "Published" : "Draft"}
        </span>

        {isDirty && (
          <span
            className="hidden items-center gap-1 text-[10px] font-medium text-amber-300/90 md:inline-flex"
            title="Unsaved draft changes"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
            Unsaved
          </span>
        )}
      </div>

      {/* Center: Responsive Device Switcher & Undo/Redo */}
      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label="Preview device"
          className="flex items-center gap-0.5 rounded-md border border-[#353945] bg-[#16181e] p-0.5"
        >
          {devices.map((d) => {
            const active = device === d.id;
            return (
              <IconButton
                key={d.id}
                size="sm"
                tone={active ? "primary" : "neutral"}
                onClick={() => onDeviceChange?.(d.id)}
                title={d.label}
                aria-label={d.label}
                aria-pressed={active}
                className={
                  active
                    ? "border-indigo-500! bg-indigo-600! text-white! shadow-sm"
                    : "border-transparent! bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-100!"
                }
              >
                <i className={`fa-solid ${d.icon}`} aria-hidden="true" />
              </IconButton>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5 rounded-md border border-[#353945] bg-[#16181e] p-0.5">
          <IconButton
            size="sm"
            tone="neutral"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl/Cmd+Z)"
            aria-label="Undo"
            className="border-transparent! bg-transparent! text-slate-200! hover:bg-[#262932]! disabled:opacity-35!"
          >
            <i className="fa-solid fa-rotate-left" aria-hidden="true" />
          </IconButton>
          <IconButton
            size="sm"
            tone="neutral"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl/Cmd+Y)"
            aria-label="Redo"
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
          title="Navigator Tree"
          aria-label="Navigator Tree"
          aria-pressed={showNavigator}
          className={
            showNavigator
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-layer-group text-[11px]" aria-hidden="true" />
          <span className="hidden xl:inline">Navigator</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          onClick={onToggleRevisions}
          title="History & Revisions"
          aria-label="History & Revisions"
          aria-pressed={showRevisions}
          className={
            showRevisions
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-clock-rotate-left text-[11px]" aria-hidden="true" />
          <span className="hidden xl:inline">History</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          onClick={onOpenTemplates}
          title="Templates & Section Blocks"
          aria-label="Templates & Section Blocks"
          className="border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          <i className="fa-regular fa-folder-open text-[11px]" aria-hidden="true" />
          <span className="hidden xl:inline">Templates</span>
        </ActionButton>

        <ActionButton
          variant="secondary"
          size="sm"
          onClick={onToggleGlobalSettings}
          title="Global Site Settings & SEO"
          aria-label="Global Site Settings & SEO"
          aria-pressed={showGlobalSettings}
          className={
            showGlobalSettings
              ? "border-indigo-500! bg-indigo-600/20! px-2.5! text-indigo-300!"
              : "border-[#353945]! bg-[#262932]! px-2.5! text-slate-200! hover:border-slate-500! hover:bg-[#2d313d]!"
          }
        >
          <i className="fa-solid fa-gear text-[11px]" aria-hidden="true" />
          <span className="hidden 2xl:inline">Site Settings</span>
        </ActionButton>

        {liveUrl && (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open Live Page in New Tab"
            aria-label="Open Live Page in New Tab"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#353945] bg-[#262932] px-2.5 text-xs font-medium leading-none text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#2d313d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <i className="fa-regular fa-eye text-[11px] text-indigo-400" aria-hidden="true" />
            <span className="hidden md:inline">Preview</span>
          </a>
        )}

        <ActionButton
          variant="secondary"
          size="sm"
          loading={isSaving}
          disabled={isPublishing}
          onClick={onSaveDraft}
          loadingText="Saving..."
          title="Save Draft (Ctrl/Cmd+S)"
          className="border-[#353945]! bg-[#262932]! text-slate-100! hover:border-slate-500! hover:bg-[#2d313d]!"
        >
          Save Draft
        </ActionButton>

        <ActionButton
          variant="primary"
          size="sm"
          loading={isPublishing}
          disabled={isSaving}
          onClick={onPublish}
          loadingText="Publishing..."
          className="border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
        >
          Publish
        </ActionButton>
      </div>
    </header>
  );
}

export default BuilderToolbar;
