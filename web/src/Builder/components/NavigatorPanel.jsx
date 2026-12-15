import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@/Components/UI/Primitives";

function getNodeLabel(node, fallback) {
  return (
    node?.label ||
    node?.settings?.label ||
    node?.settings?._label ||
    node?.settings?.anchor ||
    node?.settings?.title ||
    fallback
  );
}

function isNodeHidden(node) {
  return Boolean(
    node?.hidden ||
      node?.settings?.hidden ||
      node?.styles?.hidden ||
      node?.styles?.display === "none"
  );
}

export function NavigatorPanel({
  sections = [],
  selectedId,
  onSelect,
  onRename,
  onToggleVisibility,
  onDuplicate,
  onDelete,
  onClose,
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [draftLabel, setDraftLabel] = useState("");

  const query = search.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!query) return sections;
    return sections
      .map((sec, sIdx) => {
        const secName = getNodeLabel(sec, t("builderSectionIndex", { index: sIdx + 1 })).toLowerCase();
        const secMatch = secName.includes(query);

        const matchingCols = (sec.columns || [])
          .map((col, cIdx) => {
            const colName = getNodeLabel(col, t("builderColumnIndex", { index: cIdx + 1 })).toLowerCase();
            const colMatch = colName.includes(query);
            const matchingWidgets = (col.widgets || []).filter((w) => {
              const widgetFallback = t(`builderWidget_${w.type}`, { defaultValue: w.type });
              const wName = getNodeLabel(w, widgetFallback).toLowerCase();
              return wName.includes(query) || (w.type || "").toLowerCase().includes(query);
            });
            if (secMatch || colMatch || matchingWidgets.length > 0) {
              return {
                ...col,
                widgets: secMatch || colMatch ? col.widgets : matchingWidgets,
              };
            }
            return null;
          })
          .filter(Boolean);

        if (secMatch || matchingCols.length > 0) {
          return {
            ...sec,
            columns: secMatch ? sec.columns : matchingCols,
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [sections, query, t]);

  const toggleExpandAll = (collapseAll) => {
    const next = {};
    if (collapseAll) {
      sections.forEach((sec) => {
        next[sec.id] = true;
        (sec.columns || []).forEach((col) => {
          next[col.id] = true;
        });
      });
    }
    setCollapsed(next);
  };

  const selectAndScroll = (id, type) => {
    onSelect?.(id, type);
    const el =
      document.querySelector(`[data-builder-id="${id}"]`) ||
      document.querySelector(`[data-el-id="${id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const startRename = (id, currentName) => {
    setEditingId(id);
    setDraftLabel(currentName);
  };

  const commitRename = (id, type) => {
    if (editingId !== id) return;
    const trimmed = draftLabel.trim();
    if (trimmed) {
      onRename?.(id, type, trimmed);
    }
    setEditingId(null);
  };

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-s border-[#2d313d] bg-[#1e2128] text-slate-200 select-none">
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-layer-group text-xs text-indigo-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-100">{t("builderNavigator")}</span>
        </div>
        <div className="flex items-center gap-1">
          <IconButton
            size="sm"
            tone="neutral"
            onClick={() => toggleExpandAll(false)}
            title={t("builderExpandAll")}
            aria-label={t("builderExpandAll")}
            className="h-6! w-6! border-transparent! bg-transparent! text-xs! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
          >
            <i className="fa-solid fa-angles-down" aria-hidden="true" />
          </IconButton>
          <IconButton
            size="sm"
            tone="neutral"
            onClick={() => toggleExpandAll(true)}
            title={t("builderCollapseAll")}
            aria-label={t("builderCollapseAll")}
            className="h-6! w-6! border-transparent! bg-transparent! text-xs! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
          >
            <i className="fa-solid fa-angles-up" aria-hidden="true" />
          </IconButton>
          {onClose && (
            <IconButton
              size="sm"
              tone="neutral"
              onClick={onClose}
              title={t("builderCloseNavigator")}
              aria-label={t("builderCloseNavigator")}
              className="h-6! w-6! border-transparent! bg-transparent! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
            >
              <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>

      <div className="border-b border-[#2d313d] p-2">
        <div className="relative">
          <i
            className="fa-solid fa-magnifying-glass pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("builderFilterTreePlaceholder")}
            aria-label={t("builderFilterNavigatorTree")}
            className="w-full rounded-full border border-[#353945] bg-[#16181e] py-1 ps-7 pe-6 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {search && (
            <IconButton
              size="sm"
              tone="neutral"
              onClick={() => setSearch("")}
              aria-label={t("builderClearFilter")}
              className="absolute! end-1 top-1/2 -translate-y-1/2 h-5! w-5! border-transparent! bg-transparent! text-slate-400! hover:text-slate-200!"
            >
              <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 text-xs">
        {filteredSections.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            {t("builderNoMatchingElements")}
          </p>
        ) : (
          <div className="space-y-1">
            {filteredSections.map((section, sIdx) => {
              const secName = getNodeLabel(section, t("builderSectionIndex", { index: sIdx + 1 }));
              const secHidden = isNodeHidden(section);
              const secCollapsed = Boolean(collapsed[section.id]);

              return (
                <div key={section.id} className="rounded-2xl border border-[#2d313d] bg-[#262932]/60">
                  {/* Section row */}
                  <div
                    onClick={() => selectAndScroll(section.id, "section")}
                    onDoubleClick={() => startRename(section.id, secName)}
                    className={`group flex cursor-pointer items-center justify-between gap-1 rounded-t-2xl px-2 py-1.5 transition-colors ${
                      selectedId === section.id
                        ? "bg-indigo-600/25 text-indigo-200"
                        : "hover:bg-[#2c303b]"
                    } ${secHidden ? "opacity-45" : ""}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <IconButton
                        size="sm"
                        tone="neutral"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsed((p) => ({ ...p, [section.id]: !p[section.id] }));
                        }}
                        aria-label={secCollapsed ? t("builderExpandSection") : t("builderCollapseSection")}
                        aria-expanded={!secCollapsed}
                        className="h-4! w-4! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                      >
                        <i
                          className={`fa-solid ${
                            secCollapsed ? "fa-caret-right rtl:rotate-180" : "fa-caret-down"
                          }`}
                          aria-hidden="true"
                        />
                      </IconButton>
                      <i className="fa-regular fa-square text-xs text-indigo-400" aria-hidden="true" />
                      {editingId === section.id ? (
                        <input
                          autoFocus
                          value={draftLabel}
                          onChange={(e) => setDraftLabel(e.target.value)}
                          onBlur={() => commitRename(section.id, "section")}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename(section.id, "section");
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full rounded-xl bg-[#16181e] px-1.5 py-0.5 text-xs text-white outline-none"
                        />
                      ) : (
                        <span className="truncate font-semibold">{secName}</span>
                      )}
                    </div>
                    <div
                      className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <IconButton
                        size="sm"
                        tone="neutral"
                        onClick={() => onToggleVisibility?.(section.id, "section")}
                        title={secHidden ? t("builderShow") : t("builderHide")}
                        aria-label={secHidden ? t("builderShowSection") : t("builderHideSection")}
                        className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                      >
                        <i
                          className={`fa-regular ${secHidden ? "fa-eye-slash" : "fa-eye"}`}
                          aria-hidden="true"
                        />
                      </IconButton>
                      <IconButton
                        size="sm"
                        tone="neutral"
                        onClick={() => onDuplicate?.(section.id, "section")}
                        title={t("builderDuplicate")}
                        aria-label={t("builderDuplicateSection")}
                        className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                      >
                        <i className="fa-regular fa-copy" aria-hidden="true" />
                      </IconButton>
                      <IconButton
                        size="sm"
                        tone="danger"
                        onClick={() => onDelete?.(section.id, "section")}
                        title={t("builderDelete")}
                        aria-label={t("builderDeleteSection")}
                        className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-rose-400! hover:bg-rose-500/15! hover:text-rose-300!"
                      >
                        <i className="fa-solid fa-trash" aria-hidden="true" />
                      </IconButton>
                    </div>
                  </div>

                  {/* Columns */}
                  {!secCollapsed && (
                    <div className="space-y-0.5 border-t border-[#2d313d] px-1.5 py-1">
                      {(section.columns || []).map((col, cIdx) => {
                        const colName = getNodeLabel(
                          col,
                          t("builderColumnWidthIndex", {
                            index: cIdx + 1,
                            width: Math.round(col.width || 100),
                          })
                        );
                        const colHidden = isNodeHidden(col);
                        const colCollapsed = Boolean(collapsed[col.id]);

                        return (
                          <div key={col.id}>
                            <div
                              onClick={() => selectAndScroll(col.id, "column")}
                              onDoubleClick={() => startRename(col.id, colName)}
                              className={`group flex cursor-pointer items-center justify-between gap-1 rounded-xl px-2 py-1 text-xs transition-colors ${
                                selectedId === col.id
                                  ? "bg-indigo-600/25 text-indigo-200"
                                  : "text-slate-300 hover:bg-[#2c303b]"
                              } ${colHidden ? "opacity-45" : ""}`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                <IconButton
                                  size="sm"
                                  tone="neutral"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCollapsed((p) => ({ ...p, [col.id]: !p[col.id] }));
                                  }}
                                  aria-label={colCollapsed ? t("builderExpandColumn") : t("builderCollapseColumn")}
                                  aria-expanded={!colCollapsed}
                                  className="h-4! w-4! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                                >
                                  <i
                                    className={`fa-solid ${
                                      colCollapsed ? "fa-caret-right rtl:rotate-180" : "fa-caret-down"
                                    }`}
                                    aria-hidden="true"
                                  />
                                </IconButton>
                                <i className="fa-solid fa-table-columns text-xs text-slate-400" aria-hidden="true" />
                                {editingId === col.id ? (
                                  <input
                                    autoFocus
                                    value={draftLabel}
                                    onChange={(e) => setDraftLabel(e.target.value)}
                                    onBlur={() => commitRename(col.id, "column")}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") commitRename(col.id, "column");
                                      if (e.key === "Escape") setEditingId(null);
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-full rounded-xl bg-[#16181e] px-1.5 py-0.5 text-xs text-white outline-none"
                                  />
                                ) : (
                                  <span className="truncate">{colName}</span>
                                )}
                              </div>
                              <div
                                className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <IconButton
                                  size="sm"
                                  tone="neutral"
                                  onClick={() => onToggleVisibility?.(col.id, "column")}
                                  title={colHidden ? t("builderShow") : t("builderHide")}
                                  aria-label={colHidden ? t("builderShowColumn") : t("builderHideColumn")}
                                  className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                                >
                                  <i
                                    className={`fa-regular ${
                                      colHidden ? "fa-eye-slash" : "fa-eye"
                                    }`}
                                    aria-hidden="true"
                                  />
                                </IconButton>
                                <IconButton
                                  size="sm"
                                  tone="danger"
                                  onClick={() => onDelete?.(col.id, "column")}
                                  title={t("builderDelete")}
                                  aria-label={t("builderDeleteColumn")}
                                  className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-rose-400! hover:bg-rose-500/15! hover:text-rose-300!"
                                >
                                  <i className="fa-solid fa-trash" aria-hidden="true" />
                                </IconButton>
                              </div>
                            </div>

                            {/* Widgets */}
                            {!colCollapsed && (
                              <div className="ms-4 space-y-0.5 border-s border-[#353945] ps-1.5">
                                {(col.widgets || []).map((w) => {
                                  const widgetFallback = t(`builderWidget_${w.type}`, {
                                    defaultValue: w.type,
                                  });
                                  const wName = getNodeLabel(w, widgetFallback);
                                  const wHidden = isNodeHidden(w);
                                  return (
                                    <div
                                      key={w.id}
                                      onClick={() => selectAndScroll(w.id, "widget")}
                                      onDoubleClick={() => startRename(w.id, wName)}
                                      className={`group flex cursor-pointer items-center justify-between gap-1 rounded-xl px-2 py-1 text-xs transition-colors ${
                                        selectedId === w.id
                                          ? "bg-indigo-600/30 text-indigo-200"
                                          : "text-slate-400 hover:bg-[#2c303b] hover:text-slate-200"
                                      } ${wHidden ? "opacity-45" : ""}`}
                                    >
                                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                        <i className="fa-solid fa-cube text-xs text-slate-500" />
                                        {editingId === w.id ? (
                                          <input
                                            autoFocus
                                            value={draftLabel}
                                            onChange={(e) => setDraftLabel(e.target.value)}
                                            onBlur={() => commitRename(w.id, "widget")}
                                            onKeyDown={(e) => {
                                              if (e.key === "Enter")
                                                commitRename(w.id, "widget");
                                              if (e.key === "Escape") setEditingId(null);
                                            }}
                                            onClick={(e) => e.stopPropagation()}
                                            className="w-full rounded-xl bg-[#16181e] px-1.5 py-0.5 text-xs text-white outline-none"
                                          />
                                        ) : (
                                          <span className="truncate">{wName}</span>
                                        )}
                                      </div>
                                      <div
                                        className="hidden items-center gap-0.5 group-hover:flex group-focus-within:flex"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <IconButton
                                          size="sm"
                                          tone="neutral"
                                          onClick={() => onToggleVisibility?.(w.id, "widget")}
                                          title={wHidden ? t("builderShow") : t("builderHide")}
                                          aria-label={wHidden ? t("builderShowWidget") : t("builderHideWidget")}
                                          className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                                        >
                                          <i
                                            className={`fa-regular ${
                                              wHidden ? "fa-eye-slash" : "fa-eye"
                                            }`}
                                            aria-hidden="true"
                                          />
                                        </IconButton>
                                        <IconButton
                                          size="sm"
                                          tone="neutral"
                                          onClick={() => onDuplicate?.(w.id, "widget")}
                                          title={t("builderDuplicate")}
                                          aria-label={t("builderDuplicateWidget")}
                                          className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-white!"
                                        >
                                          <i className="fa-regular fa-copy" aria-hidden="true" />
                                        </IconButton>
                                        <IconButton
                                          size="sm"
                                          tone="danger"
                                          onClick={() => onDelete?.(w.id, "widget")}
                                          title={t("builderDelete")}
                                          aria-label={t("builderDeleteWidget")}
                                          className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-rose-400! hover:bg-rose-500/15! hover:text-rose-300!"
                                        >
                                          <i className="fa-solid fa-trash" aria-hidden="true" />
                                        </IconButton>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-[#2d313d] px-3 py-2 text-xs text-slate-400">
        {t("builderNavigatorRenameHint")}
      </div>
    </aside>
  );
}

export default NavigatorPanel;
