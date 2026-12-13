import React, { useMemo, useState } from "react";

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
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [draftLabel, setDraftLabel] = useState("");

  const query = search.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!query) return sections;
    return sections
      .map((sec, sIdx) => {
        const secName = getNodeLabel(sec, `Section ${sIdx + 1}`).toLowerCase();
        const secMatch = secName.includes(query);

        const matchingCols = (sec.columns || [])
          .map((col, cIdx) => {
            const colName = getNodeLabel(col, `Column ${cIdx + 1}`).toLowerCase();
            const colMatch = colName.includes(query);
            const matchingWidgets = (col.widgets || []).filter((w) => {
              const wName = getNodeLabel(w, w.type).toLowerCase();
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
  }, [sections, query]);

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
    <aside className="flex h-full w-72 shrink-0 flex-col border-l border-[#2d313d] bg-[#1e2128] text-slate-200 select-none">
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-layer-group text-xs text-indigo-400" />
          <span className="text-xs font-bold uppercase tracking-wider">Navigator</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleExpandAll(false)}
            title="Expand all"
            className="rounded p-1 text-[10px] text-slate-400 hover:bg-[#2c303b] hover:text-slate-100"
          >
            <i className="fa-solid fa-angles-down" />
          </button>
          <button
            type="button"
            onClick={() => toggleExpandAll(true)}
            title="Collapse all"
            className="rounded p-1 text-[10px] text-slate-400 hover:bg-[#2c303b] hover:text-slate-100"
          >
            <i className="fa-solid fa-angles-up" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Navigator"
              className="rounded p-1 text-slate-400 hover:bg-[#2c303b] hover:text-slate-100"
            >
              <i className="fa-solid fa-xmark text-xs" />
            </button>
          )}
        </div>
      </div>

      <div className="border-b border-[#2d313d] p-2">
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tree..."
            className="w-full rounded border border-[#353945] bg-[#16181e] py-1 pl-7 pr-6 text-[11px] text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <i className="fa-solid fa-xmark text-[10px]" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 text-xs">
        {filteredSections.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-slate-500">
            No matching elements.
          </p>
        ) : (
          <div className="space-y-1">
            {filteredSections.map((section, sIdx) => {
              const secName = getNodeLabel(section, `Section ${sIdx + 1}`);
              const secHidden = isNodeHidden(section);
              const secCollapsed = Boolean(collapsed[section.id]);

              return (
                <div key={section.id} className="rounded border border-[#2d313d] bg-[#262932]/60">
                  {/* Section row */}
                  <div
                    onClick={() => selectAndScroll(section.id, "section")}
                    onDoubleClick={() => startRename(section.id, secName)}
                    className={`group flex cursor-pointer items-center justify-between gap-1 rounded-t px-2 py-1.5 transition-colors ${
                      selectedId === section.id
                        ? "bg-indigo-600/25 text-indigo-200"
                        : "hover:bg-[#2c303b]"
                    } ${secHidden ? "opacity-45" : ""}`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsed((p) => ({ ...p, [section.id]: !p[section.id] }));
                        }}
                        className="w-4 text-center text-[9px] text-slate-400"
                      >
                        <i
                          className={`fa-solid ${
                            secCollapsed ? "fa-caret-right" : "fa-caret-down"
                          }`}
                        />
                      </button>
                      <i className="fa-regular fa-square text-[10px] text-indigo-400" />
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
                          className="w-full rounded bg-[#16181e] px-1 text-[11px] text-white outline-none"
                        />
                      ) : (
                        <span className="truncate font-semibold">{secName}</span>
                      )}
                    </div>
                    <div
                      className="hidden items-center gap-1 group-hover:flex"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleVisibility?.(section.id, "section")}
                        title={secHidden ? "Show" : "Hide"}
                        className="p-0.5 text-[10px] text-slate-400 hover:text-white"
                      >
                        <i
                          className={`fa-regular ${secHidden ? "fa-eye-slash" : "fa-eye"}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate?.(section.id, "section")}
                        title="Duplicate"
                        className="p-0.5 text-[10px] text-slate-400 hover:text-white"
                      >
                        <i className="fa-regular fa-copy" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete?.(section.id, "section")}
                        title="Delete"
                        className="p-0.5 text-[10px] text-rose-400 hover:text-rose-300"
                      >
                        <i className="fa-solid fa-trash" />
                      </button>
                    </div>
                  </div>

                  {/* Columns */}
                  {!secCollapsed && (
                    <div className="space-y-0.5 border-t border-[#2d313d] px-1.5 py-1">
                      {(section.columns || []).map((col, cIdx) => {
                        const colName = getNodeLabel(
                          col,
                          `Column ${cIdx + 1} (${Math.round(col.width || 100)}%)`
                        );
                        const colHidden = isNodeHidden(col);
                        const colCollapsed = Boolean(collapsed[col.id]);

                        return (
                          <div key={col.id}>
                            <div
                              onClick={() => selectAndScroll(col.id, "column")}
                              onDoubleClick={() => startRename(col.id, colName)}
                              className={`group flex cursor-pointer items-center justify-between gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
                                selectedId === col.id
                                  ? "bg-indigo-600/25 text-indigo-200"
                                  : "text-slate-300 hover:bg-[#2c303b]"
                              } ${colHidden ? "opacity-45" : ""}`}
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCollapsed((p) => ({ ...p, [col.id]: !p[col.id] }));
                                  }}
                                  className="w-3.5 text-center text-[9px] text-slate-500"
                                >
                                  <i
                                    className={`fa-solid ${
                                      colCollapsed ? "fa-caret-right" : "fa-caret-down"
                                    }`}
                                  />
                                </button>
                                <i className="fa-solid fa-table-columns text-[10px] text-slate-400" />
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
                                    className="w-full rounded bg-[#16181e] px-1 text-[11px] text-white outline-none"
                                  />
                                ) : (
                                  <span className="truncate">{colName}</span>
                                )}
                              </div>
                              <div
                                className="hidden items-center gap-1 group-hover:flex"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => onToggleVisibility?.(col.id, "column")}
                                  className="p-0.5 text-[10px] text-slate-400 hover:text-white"
                                >
                                  <i
                                    className={`fa-regular ${
                                      colHidden ? "fa-eye-slash" : "fa-eye"
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDelete?.(col.id, "column")}
                                  className="p-0.5 text-[10px] text-rose-400 hover:text-rose-300"
                                >
                                  <i className="fa-solid fa-trash" />
                                </button>
                              </div>
                            </div>

                            {/* Widgets */}
                            {!colCollapsed && (
                              <div className="ml-4 space-y-0.5 border-l border-[#353945] pl-1.5">
                                {(col.widgets || []).map((w) => {
                                  const wName = getNodeLabel(w, w.type);
                                  const wHidden = isNodeHidden(w);
                                  return (
                                    <div
                                      key={w.id}
                                      onClick={() => selectAndScroll(w.id, "widget")}
                                      onDoubleClick={() => startRename(w.id, wName)}
                                      className={`group flex cursor-pointer items-center justify-between gap-1 rounded px-2 py-1 text-[11px] transition-colors ${
                                        selectedId === w.id
                                          ? "bg-indigo-600/30 text-indigo-200"
                                          : "text-slate-400 hover:bg-[#2c303b] hover:text-slate-200"
                                      } ${wHidden ? "opacity-45" : ""}`}
                                    >
                                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                        <i className="fa-solid fa-cube text-[9px] text-slate-500" />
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
                                            className="w-full rounded bg-[#16181e] px-1 text-[11px] text-white outline-none"
                                          />
                                        ) : (
                                          <span className="truncate">{wName}</span>
                                        )}
                                      </div>
                                      <div
                                        className="hidden items-center gap-1 group-hover:flex"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => onToggleVisibility?.(w.id, "widget")}
                                          className="p-0.5 text-[10px] text-slate-400 hover:text-white"
                                        >
                                          <i
                                            className={`fa-regular ${
                                              wHidden ? "fa-eye-slash" : "fa-eye"
                                            }`}
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDuplicate?.(w.id, "widget")}
                                          className="p-0.5 text-[10px] text-slate-400 hover:text-white"
                                        >
                                          <i className="fa-regular fa-copy" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDelete?.(w.id, "widget")}
                                          className="p-0.5 text-[10px] text-rose-400 hover:text-rose-300"
                                        >
                                          <i className="fa-solid fa-trash" />
                                        </button>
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

      <div className="border-t border-[#2d313d] px-3 py-2 text-[10px] text-slate-500">
        Double-click any item to rename.
      </div>
    </aside>
  );
}

export default NavigatorPanel;
