import React from "react";
import { ActionButton } from "@/Components/Resilience";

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
        <button
          type="button"
          onClick={onBack}
          title="Back to Pages"
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#353945] bg-[#262932] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-[#2d313d]"
        >
          <i className="fa-solid fa-arrow-left text-[11px]" />
          <span className="hidden sm:inline">Pages</span>
        </button>

        <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 lg:flex">
          {schoolName && <span className="max-w-[130px] truncate">{schoolName}</span>}
          {schoolName && <i className="fa-solid fa-chevron-right text-[8px] text-slate-600" />}
          <span className="max-w-[120px] truncate">{departmentName || "School-wide"}</span>
          <i className="fa-solid fa-chevron-right text-[8px] text-slate-600" />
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
        <div className="flex items-center rounded-md border border-[#353945] bg-[#16181e] p-0.5">
          {devices.map((d) => {
            const active = device === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onDeviceChange?.(d.id)}
                title={d.label}
                className={`flex h-7 w-8 items-center justify-center rounded text-xs transition-colors ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#262932] hover:text-slate-100"
                }`}
              >
                <i className={`fa-solid ${d.icon}`} />
              </button>
            );
          })}
        </div>

        <div className="flex items-center rounded-md border border-[#353945] bg-[#16181e] p-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl/Cmd+Z)"
            className="flex h-7 w-7 items-center justify-center rounded text-xs text-slate-300 transition-colors hover:bg-[#262932] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <i className="fa-solid fa-rotate-left" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl/Cmd+Y)"
            className="flex h-7 w-7 items-center justify-center rounded text-xs text-slate-300 transition-colors hover:bg-[#262932] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <i className="fa-solid fa-rotate-right" />
          </button>
        </div>
      </div>

      {/* Right: Studio Tools + Live Preview + Save Draft + Publish */}
      <div className="flex flex-1 items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onToggleNavigator}
          title="Navigator Tree"
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors ${
            showNavigator
              ? "border-indigo-500 bg-indigo-600/20 text-indigo-300"
              : "border-[#353945] bg-[#262932] text-slate-300 hover:bg-[#2d313d]"
          }`}
        >
          <i className="fa-solid fa-layer-group text-[11px]" />
          <span className="hidden xl:inline">Navigator</span>
        </button>

        <button
          type="button"
          onClick={onToggleRevisions}
          title="History & Revisions"
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors ${
            showRevisions
              ? "border-indigo-500 bg-indigo-600/20 text-indigo-300"
              : "border-[#353945] bg-[#262932] text-slate-300 hover:bg-[#2d313d]"
          }`}
        >
          <i className="fa-solid fa-clock-rotate-left text-[11px]" />
          <span className="hidden xl:inline">History</span>
        </button>

        <button
          type="button"
          onClick={onOpenTemplates}
          title="Templates & Section Blocks"
          className="flex h-8 items-center gap-1.5 rounded-md border border-[#353945] bg-[#262932] px-2 text-xs font-medium text-slate-300 transition-colors hover:bg-[#2d313d]"
        >
          <i className="fa-regular fa-folder-open text-[11px]" />
          <span className="hidden xl:inline">Templates</span>
        </button>

        <button
          type="button"
          onClick={onToggleGlobalSettings}
          title="Global Site Settings & SEO"
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors ${
            showGlobalSettings
              ? "border-indigo-500 bg-indigo-600/20 text-indigo-300"
              : "border-[#353945] bg-[#262932] text-slate-300 hover:bg-[#2d313d]"
          }`}
        >
          <i className="fa-solid fa-gear text-[11px]" />
          <span className="hidden 2xl:inline">Site Settings</span>
        </button>

        {liveUrl && (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open Live Page in New Tab"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#353945] bg-[#262932] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#2d313d]"
          >
            <i className="fa-regular fa-eye text-[11px] text-indigo-400" />
            <span className="hidden md:inline">Preview</span>
          </a>
        )}

        <ActionButton
          variant="secondary"
          loading={isSaving}
          disabled={isPublishing}
          onClick={onSaveDraft}
          loadingText="Saving..."
          title="Save Draft (Ctrl/Cmd+S)"
          className="h-8 border-[#353945] bg-[#262932] px-3 py-1 text-xs text-slate-100 hover:bg-[#2d313d]"
        >
          Save Draft
        </ActionButton>

        <ActionButton
          variant="primary"
          loading={isPublishing}
          disabled={isSaving}
          onClick={onPublish}
          loadingText="Publishing..."
          className="h-8 bg-indigo-600 px-3.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          Publish
        </ActionButton>
      </div>
    </header>
  );
}

export default BuilderToolbar;
