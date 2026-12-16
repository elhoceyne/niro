import { useSyncExternalStore } from "react";
import {
  DEFAULT_GLOBAL_STYLES,
  cloneNodeWithNewIds,
  createColumn,
  createSection,
  createWidget,
  deepClone,
  findNodeById,
  normalizeSections,
} from "./schema.js";
import { getWidgetMeta } from "./widgetRegistry.js";

const MAX_HISTORY_SNAPSHOTS = 60;
const VALID_DEVICES = new Set(["desktop", "tablet", "mobile"]);

function createInitialState() {
  return {
    documentId: null,
    pageMeta: {
      id: null,
      title: "Untitled Landing Page",
      slug: "",
      status: "draft",
      is_home: false,
      department_id: null,
      school_id: null,
      seo: {
        title: "",
        description: "",
        ogImage: "",
      },
    },
    sections: [],
    globalStyles: { ...DEFAULT_GLOBAL_STYLES },
    selectedId: null,
    hoveredId: null,
    device: "desktop",
    activePanelTab: "widgets",
    inspectorTab: "content",
    clipboard: null,
    styleClipboard: null,
    isDirty: false,
    lastSavedAt: null,
    history: {
      past: [],
      future: [],
    },
  };
}

let state = createInitialState();
const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

function createHistorySnapshot(currentState) {
  return {
    sections: deepClone(currentState.sections),
    globalStyles: deepClone(currentState.globalStyles),
    pageMeta: deepClone(currentState.pageMeta),
  };
}

function pushSnapshot(currentState) {
  const nextPast = [...currentState.history.past, createHistorySnapshot(currentState)];
  if (nextPast.length > MAX_HISTORY_SNAPSHOTS) {
    nextPast.splice(0, nextPast.length - MAX_HISTORY_SNAPSHOTS);
  }
  return {
    past: nextPast,
    future: [],
  };
}

function setState(updater) {
  state = typeof updater === "function" ? updater(state) : { ...state, ...updater };
  emit();
}

function commitChange(mutator) {
  setState((prev) => {
    const draft = {
      sections: deepClone(prev.sections),
      globalStyles: deepClone(prev.globalStyles),
      pageMeta: deepClone(prev.pageMeta),
      selectedId: prev.selectedId,
      hoveredId: prev.hoveredId,
      inspectorTab: prev.inspectorTab,
    };

    const result = mutator(draft, prev);
    if (result === false) {
      return prev;
    }

    return {
      ...prev,
      sections: draft.sections,
      globalStyles: draft.globalStyles,
      pageMeta: draft.pageMeta,
      selectedId: draft.selectedId,
      hoveredId: draft.hoveredId,
      inspectorTab: draft.inspectorTab,
      isDirty: true,
      history: pushSnapshot(prev),
    };
  });
}

function mergePlainObjects(target, patch) {
  const out = { ...(target || {}) };
  for (const [key, value] of Object.entries(patch || {})) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      out[key] &&
      typeof out[key] === "object" &&
      !Array.isArray(out[key])
    ) {
      out[key] = mergePlainObjects(out[key], value);
    } else {
      out[key] = deepClone(value);
    }
  }
  return out;
}

function rebalanceColumnWidths(columns) {
  if (!Array.isArray(columns) || columns.length === 0) return columns;
  const total = columns.reduce((sum, col) => sum + (Number(col.width) || 0), 0);
  if (total === 100) return columns;
  const count = columns.length;
  const even = Math.floor(100 / count);
  const remainder = 100 - even * count;
  return columns.map((col, idx) => ({
    ...col,
    width: idx === count - 1 ? even + remainder : even,
  }));
}

export const builderActions = {
  initDocument(doc = {}) {
    const rawSections =
      doc.draft_schema ?? doc.sections ?? doc.schema ?? doc.published_schema ?? [];
    const normalized = normalizeSections(rawSections);
    const mergedGlobalStyles = {
      ...DEFAULT_GLOBAL_STYLES,
      ...deepClone(doc.global_styles || doc.globalStyles || {}),
    };
    const rawMeta = doc.pageMeta && typeof doc.pageMeta === "object" ? doc.pageMeta : doc;

    setState({
      ...createInitialState(),
      documentId: rawMeta.id ?? doc.id ?? null,
      pageMeta: {
        id: rawMeta.id ?? doc.id ?? null,
        title: rawMeta.title || "Untitled Landing Page",
        slug: rawMeta.slug || "",
        status: rawMeta.status || "draft",
        is_home: Boolean(rawMeta.is_home),
        department_id: rawMeta.department_id ?? null,
        school_id: rawMeta.school_id ?? null,
        updated_at: rawMeta.updated_at ?? null,
        published_at: rawMeta.published_at ?? null,
        seo: {
          title: rawMeta.seo?.title || "",
          description: rawMeta.seo?.description || "",
          ogImage: rawMeta.seo?.ogImage || "",
          ...deepClone(rawMeta.seo || {}),
        },
      },
      sections: normalized,
      globalStyles: mergedGlobalStyles,
      lastSavedAt: rawMeta.updated_at ?? doc.updated_at ?? null,
    });
  },

  selectElement(id, options = {}) {
    setState((prev) => ({
      ...prev,
      selectedId: id || null,
      inspectorTab: options?.tab || prev.inspectorTab,
    }));
  },

  setHoveredId(id) {
    setState((prev) => {
      const next = id || null;
      if (prev.hoveredId === next) return prev;
      return { ...prev, hoveredId: next };
    });
  },

  setDevice(device) {
    if (!VALID_DEVICES.has(device)) return;
    setState((prev) => ({ ...prev, device }));
  },

  setActivePanelTab(tab) {
    if (!tab) return;
    setState((prev) => ({ ...prev, activePanelTab: tab }));
  },

  setInspectorTab(tab) {
    if (!tab) return;
    setState((prev) => ({ ...prev, inspectorTab: tab }));
  },

  addSection(presetOrWidths = [100], insertIndex = null) {
    let created = null;

    if (Array.isArray(presetOrWidths)) {
      created = createSection(presetOrWidths);
    } else if (presetOrWidths && typeof presetOrWidths === "object") {
      if (typeof presetOrWidths.create === "function") {
        created = presetOrWidths.create();
      } else if (presetOrWidths.section) {
        created = cloneNodeWithNewIds(presetOrWidths.section);
      } else if (presetOrWidths.type === "section" || Array.isArray(presetOrWidths.columns)) {
        created = cloneNodeWithNewIds(presetOrWidths);
      } else {
        created = createSection([100]);
      }
    } else {
      created = createSection([100]);
    }

    commitChange((draft) => {
      if (
        typeof insertIndex === "number" &&
        insertIndex >= 0 &&
        insertIndex <= draft.sections.length
      ) {
        draft.sections.splice(insertIndex, 0, created);
      } else {
        draft.sections.push(created);
      }
      draft.selectedId = created.id;
    });

    return created;
  },

  updateSection(sectionId, patch = {}) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, sectionId);
      if (!found || found.kind !== "section") return false;
      if (patch.settings) {
        found.node.settings = mergePlainObjects(found.node.settings, patch.settings);
      }
      if (patch.styles) {
        found.node.styles = mergePlainObjects(found.node.styles, patch.styles);
      }
      if (patch.columns && Array.isArray(patch.columns)) {
        found.node.columns = patch.columns;
      }
      return true;
    });
  },

  deleteElement(id) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;

      const clearSelectionIfInside = (targetId) => {
        if (draft.selectedId === targetId) {
          draft.selectedId = null;
        }
        if (draft.hoveredId === targetId) {
          draft.hoveredId = null;
        }
      };

      if (found.kind === "section") {
        draft.sections.splice(found.index, 1);
        if (
          draft.selectedId === id ||
          (draft.selectedId && !findNodeById(draft.sections, draft.selectedId))
        ) {
          draft.selectedId = null;
        }
        clearSelectionIfInside(id);
        return true;
      }

      if (found.kind === "column") {
        const parentSec = draft.sections.find((s) => s.id === found.sectionId);
        if (!parentSec) return false;
        if (parentSec.columns.length <= 1) {
          const secIdx = draft.sections.findIndex((s) => s.id === parentSec.id);
          if (secIdx >= 0) draft.sections.splice(secIdx, 1);
        } else {
          parentSec.columns.splice(found.index, 1);
          parentSec.columns = rebalanceColumnWidths(parentSec.columns);
        }
        if (draft.selectedId && !findNodeById(draft.sections, draft.selectedId)) {
          draft.selectedId = null;
        }
        return true;
      }

      if (found.kind === "widget") {
        const parentSec = draft.sections.find((s) => s.id === found.sectionId);
        const parentCol = parentSec?.columns?.find((c) => c.id === found.columnId);
        if (!parentCol) return false;
        parentCol.widgets.splice(found.index, 1);
        clearSelectionIfInside(id);
        return true;
      }

      return false;
    });
  },

  duplicateElement(id) {
    let duplicated = null;

    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;

      duplicated = cloneNodeWithNewIds(found.node);

      if (found.kind === "section") {
        draft.sections.splice(found.index + 1, 0, duplicated);
      } else if (found.kind === "column") {
        const parentSec = draft.sections.find((s) => s.id === found.sectionId);
        if (!parentSec) return false;
        const originalWidth = Number(found.node.width) || 50;
        const halfWidth = Math.max(10, Math.round(originalWidth / 2));
        found.node.width = Math.max(10, originalWidth - halfWidth);
        duplicated.width = halfWidth;
        parentSec.columns.splice(found.index + 1, 0, duplicated);
      } else if (found.kind === "widget") {
        const parentSec = draft.sections.find((s) => s.id === found.sectionId);
        const parentCol = parentSec?.columns?.find((c) => c.id === found.columnId);
        if (!parentCol) return false;
        parentCol.widgets.splice(found.index + 1, 0, duplicated);
      }

      draft.selectedId = duplicated.id;
      return true;
    });

    return duplicated;
  },

  moveSection(sectionIdOrFromIndex, toIndexOrDirection) {
    commitChange((draft) => {
      const len = draft.sections.length;
      if (len < 2) return false;

      let fromIndex = -1;
      if (typeof sectionIdOrFromIndex === "number") {
        fromIndex = sectionIdOrFromIndex;
      } else {
        fromIndex = draft.sections.findIndex((s) => s.id === sectionIdOrFromIndex);
      }
      if (fromIndex < 0 || fromIndex >= len) return false;

      let toIndex = fromIndex;
      if (toIndexOrDirection === "up") {
        toIndex = fromIndex - 1;
      } else if (toIndexOrDirection === "down") {
        toIndex = fromIndex + 1;
      } else if (typeof toIndexOrDirection === "number") {
        toIndex = toIndexOrDirection;
      }

      toIndex = Math.max(0, Math.min(len - 1, toIndex));
      if (toIndex === fromIndex) return false;

      const [moved] = draft.sections.splice(fromIndex, 1);
      draft.sections.splice(toIndex, 0, moved);
      return true;
    });
  },

  addColumnToSection(sectionId, width = null, insertIndex = null) {
    let createdColumn = null;

    commitChange((draft) => {
      const found = findNodeById(draft.sections, sectionId);
      if (!found || found.kind !== "section") return false;
      const section = found.node;

      const nextCount = section.columns.length + 1;
      const newWidth =
        typeof width === "number" && width > 0 ? width : Math.max(10, Math.floor(100 / nextCount));
      createdColumn = createColumn(newWidth);

      if (
        typeof insertIndex === "number" &&
        insertIndex >= 0 &&
        insertIndex <= section.columns.length
      ) {
        section.columns.splice(insertIndex, 0, createdColumn);
      } else {
        section.columns.push(createdColumn);
      }

      if (width === null || width === undefined) {
        const even = Math.floor(100 / section.columns.length);
        const remainder = 100 - even * section.columns.length;
        section.columns.forEach((col, idx) => {
          col.width = idx === section.columns.length - 1 ? even + remainder : even;
        });
      }

      draft.selectedId = createdColumn.id;
      return true;
    });

    return createdColumn;
  },

  addWidget(targetColumnId, widgetTypeOrNode, insertIndex = null) {
    let createdWidget = null;

    if (typeof widgetTypeOrNode === "string") {
      createdWidget = createWidget(widgetTypeOrNode);
    } else if (widgetTypeOrNode && typeof widgetTypeOrNode === "object") {
      createdWidget = cloneNodeWithNewIds(widgetTypeOrNode);
    } else {
      return null;
    }

    commitChange((draft) => {
      if (draft.sections.length === 0) {
        const newSection = createSection([100]);
        draft.sections.push(newSection);
      }

      let targetColumn = null;
      if (targetColumnId) {
        const found = findNodeById(draft.sections, targetColumnId);
        if (found?.kind === "column") {
          targetColumn = found.node;
        } else if (found?.kind === "section") {
          if (!found.node.columns.length) {
            found.node.columns.push(createColumn(100));
          }
          targetColumn = found.node.columns[0];
        } else if (found?.kind === "widget") {
          const parentFound = findNodeById(draft.sections, found.columnId);
          targetColumn = parentFound?.node || null;
          if (insertIndex === null) {
            insertIndex = found.index + 1;
          }
        }
      }

      if (!targetColumn) {
        const lastSection = draft.sections[draft.sections.length - 1];
        if (!lastSection.columns.length) {
          lastSection.columns.push(createColumn(100));
        }
        targetColumn = lastSection.columns[0];
      }

      if (
        typeof insertIndex === "number" &&
        insertIndex >= 0 &&
        insertIndex <= targetColumn.widgets.length
      ) {
        targetColumn.widgets.splice(insertIndex, 0, createdWidget);
      } else {
        targetColumn.widgets.push(createdWidget);
      }

      draft.selectedId = createdWidget.id;
      draft.inspectorTab = "content";
      return true;
    });

    return createdWidget;
  },

  updateWidgetSettings(widgetId, settingsPatch = {}) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, widgetId);
      if (!found || found.kind !== "widget") return false;
      found.node.settings = mergePlainObjects(found.node.settings, settingsPatch);
      return true;
    });
  },

  updateElementStyles(elementId, stylesPatch = {}, device = null) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, elementId);
      if (!found) return false;
      const currentStyles = found.node.styles || {};
      const targetsBreakpoint =
        stylesPatch &&
        typeof stylesPatch === "object" &&
        (Object.prototype.hasOwnProperty.call(stylesPatch, "tablet") ||
          Object.prototype.hasOwnProperty.call(stylesPatch, "mobile") ||
          Object.prototype.hasOwnProperty.call(stylesPatch, "desktop"));

      if ((device === "tablet" || device === "mobile") && !targetsBreakpoint) {
        found.node.styles = {
          ...currentStyles,
          [device]: mergePlainObjects(currentStyles[device] || {}, stylesPatch),
        };
      } else {
        found.node.styles = mergePlainObjects(currentStyles, stylesPatch);
      }
      return true;
    });
  },

  updateElementAdvanced(elementId, advancedPatch = {}) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, elementId);
      if (!found) return false;

      const styleKeys = new Set([
        "margin",
        "marginTop",
        "marginRight",
        "marginBottom",
        "marginLeft",
        "padding",
        "paddingTop",
        "paddingRight",
        "paddingBottom",
        "paddingLeft",
        "zIndex",
        "customCss",
        "animation",
        "visibility",
        "cssClasses",
        "customId",
        "hidden",
      ]);

      const styleUpdates = {};
      const settingUpdates = {};

      for (const [key, val] of Object.entries(advancedPatch || {})) {
        if (key === "label" || key === "name" || key === "_label") {
          settingUpdates._label = val;
        } else if (key === "anchor" || key === "cssId") {
          settingUpdates.anchor = val;
        } else if (styleKeys.has(key)) {
          styleUpdates[key] = val;
        } else {
          settingUpdates[key] = val;
        }
      }

      if (Object.keys(styleUpdates).length > 0) {
        found.node.styles = mergePlainObjects(found.node.styles || {}, styleUpdates);
      }
      if (Object.keys(settingUpdates).length > 0) {
        found.node.settings = mergePlainObjects(found.node.settings || {}, settingUpdates);
      }
      return true;
    });
  },

  moveWidget(widgetId, targetColumnId, targetIndex = null) {
    commitChange((draft) => {
      const source = findNodeById(draft.sections, widgetId);
      const target = findNodeById(draft.sections, targetColumnId);
      if (!source || source.kind !== "widget" || !target || target.kind !== "column") {
        return false;
      }

      const sourceSec = draft.sections.find((s) => s.id === source.sectionId);
      const sourceCol = sourceSec?.columns?.find((c) => c.id === source.columnId);
      if (!sourceCol) return false;

      const [widget] = sourceCol.widgets.splice(source.index, 1);
      if (!widget) return false;

      let insertAt = targetIndex;
      if (typeof insertAt !== "number" || insertAt < 0) {
        insertAt = target.node.widgets.length;
      } else if (sourceCol.id === target.node.id && source.index < insertAt) {
        insertAt = Math.max(0, insertAt - 1);
      }
      insertAt = Math.min(insertAt, target.node.widgets.length);

      target.node.widgets.splice(insertAt, 0, widget);
      draft.selectedId = widget.id;
      return true;
    });
  },

  resizeColumns(sectionId, widths) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, sectionId);
      if (!found || found.kind !== "section") return false;
      const cols = found.node.columns;
      if (!Array.isArray(cols) || cols.length === 0) return false;

      if (Array.isArray(widths) && widths.length === cols.length) {
        cols.forEach((col, idx) => {
          const val = Number(widths[idx]);
          if (Number.isFinite(val)) {
            col.width = Math.max(5, Math.min(100, Math.round(val)));
          }
        });
        return true;
      }

      if (widths && typeof widths === "object" && widths.columnId) {
        const targetCol = cols.find((c) => c.id === widths.columnId);
        if (!targetCol) return false;
        const val = Number(widths.width);
        if (!Number.isFinite(val)) return false;
        targetCol.width = Math.max(5, Math.min(100, Math.round(val)));
        return true;
      }

      return false;
    });
  },

  copyElement(id) {
    const found = findNodeById(state.sections, id);
    if (!found) return null;
    const copied = {
      kind: found.kind,
      node: cloneNodeWithNewIds(found.node),
    };
    setState((prev) => ({ ...prev, clipboard: copied }));
    return copied;
  },

  pasteElement(targetId = null) {
    const clip = state.clipboard;
    if (!clip || !clip.node) return null;

    let pastedNode = null;

    commitChange((draft) => {
      pastedNode = cloneNodeWithNewIds(clip.node);
      const anchorId = targetId || draft.selectedId;
      const found = anchorId ? findNodeById(draft.sections, anchorId) : null;

      if (clip.kind === "section") {
        if (found) {
          const secIdx = draft.sections.findIndex((s) => s.id === found.sectionId);
          draft.sections.splice(secIdx + 1, 0, pastedNode);
        } else {
          draft.sections.push(pastedNode);
        }
        draft.selectedId = pastedNode.id;
        return true;
      }

      if (clip.kind === "column") {
        const targetSec = found
          ? draft.sections.find((s) => s.id === found.sectionId)
          : draft.sections[draft.sections.length - 1];
        if (!targetSec) return false;
        const insertColIdx =
          found?.kind === "column" ? found.index + 1 : targetSec.columns.length;
        targetSec.columns.splice(insertColIdx, 0, pastedNode);
        targetSec.columns = rebalanceColumnWidths(targetSec.columns);
        draft.selectedId = pastedNode.id;
        return true;
      }

      if (clip.kind === "widget") {
        if (draft.sections.length === 0) {
          draft.sections.push(createSection([100]));
        }
        let targetCol = null;
        let insertWidgetIdx = null;

        if (found?.kind === "widget") {
          const sec = draft.sections.find((s) => s.id === found.sectionId);
          targetCol = sec?.columns?.find((c) => c.id === found.columnId) || null;
          insertWidgetIdx = found.index + 1;
        } else if (found?.kind === "column") {
          targetCol = found.node;
        } else if (found?.kind === "section") {
          targetCol = found.node.columns[0] || null;
        }

        if (!targetCol) {
          targetCol = draft.sections[draft.sections.length - 1].columns[0];
        }

        if (typeof insertWidgetIdx === "number") {
          targetCol.widgets.splice(insertWidgetIdx, 0, pastedNode);
        } else {
          targetCol.widgets.push(pastedNode);
        }

        draft.selectedId = pastedNode.id;
        return true;
      }

      return false;
    });

    return pastedNode;
  },

  copyStyle(id) {
    const found = findNodeById(state.sections, id);
    if (!found) return null;
    const copied = {
      kind: found.kind,
      styles: deepClone(found.node.styles || {}),
    };
    setState((prev) => ({ ...prev, styleClipboard: copied }));
    return copied;
  },

  pasteStyle(id) {
    const clip = state.styleClipboard;
    if (!clip) return false;

    let applied = false;
    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;
      found.node.styles = mergePlainObjects(found.node.styles || {}, deepClone(clip.styles));
      applied = true;
      return true;
    });
    return applied;
  },

  resetStyle(id) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;
      if (found.kind === "widget") {
        const meta = getWidgetMeta(found.node.type);
        found.node.styles = deepClone(meta?.defaultStyles || {});
      } else {
        found.node.styles = {};
      }
      return true;
    });
  },

  toggleVisibility(id, device = null) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;
      const styles = found.node.styles || {};

      if (device === "desktop" || device === "tablet" || device === "mobile") {
        const keyMap = {
          desktop: "hideDesktop",
          tablet: "hideTablet",
          mobile: "hideMobile",
        };
        const visKey = keyMap[device];
        const prevVis = styles.visibility && typeof styles.visibility === "object" ? styles.visibility : {};
        found.node.styles = {
          ...styles,
          visibility: {
            ...prevVis,
            [visKey]: !prevVis[visKey],
          },
        };
      } else {
        found.node.styles = {
          ...styles,
          hidden: !styles.hidden,
        };
      }
      return true;
    });
  },

  renameElement(id, name) {
    commitChange((draft) => {
      const found = findNodeById(draft.sections, id);
      if (!found) return false;
      found.node.settings = {
        ...(found.node.settings || {}),
        _label: String(name || "").trim(),
      };
      return true;
    });
  },

  updateGlobalStyles(patch = {}) {
    commitChange((draft) => {
      draft.globalStyles = {
        ...draft.globalStyles,
        ...deepClone(patch),
      };
      return true;
    });
  },

  updatePageMeta(patch = {}) {
    commitChange((draft) => {
      draft.pageMeta = mergePlainObjects(draft.pageMeta, patch);
      return true;
    });
  },

  undo() {
    setState((prev) => {
      if (prev.history.past.length === 0) return prev;
      const previous = prev.history.past[prev.history.past.length - 1];
      const nextPast = prev.history.past.slice(0, -1);
      const nextFuture = [createHistorySnapshot(prev), ...prev.history.future].slice(
        0,
        MAX_HISTORY_SNAPSHOTS
      );

      const nextSelected =
        prev.selectedId && findNodeById(previous.sections, prev.selectedId)
          ? prev.selectedId
          : null;

      return {
        ...prev,
        sections: deepClone(previous.sections),
        globalStyles: deepClone(previous.globalStyles),
        pageMeta: deepClone(previous.pageMeta),
        selectedId: nextSelected,
        isDirty: true,
        history: {
          past: nextPast,
          future: nextFuture,
        },
      };
    });
  },

  redo() {
    setState((prev) => {
      if (prev.history.future.length === 0) return prev;
      const [nextSnapshot, ...restFuture] = prev.history.future;
      const nextPast = [...prev.history.past, createHistorySnapshot(prev)].slice(
        -MAX_HISTORY_SNAPSHOTS
      );

      const nextSelected =
        prev.selectedId && findNodeById(nextSnapshot.sections, prev.selectedId)
          ? prev.selectedId
          : null;

      return {
        ...prev,
        sections: deepClone(nextSnapshot.sections),
        globalStyles: deepClone(nextSnapshot.globalStyles),
        pageMeta: deepClone(nextSnapshot.pageMeta),
        selectedId: nextSelected,
        isDirty: true,
        history: {
          past: nextPast,
          future: restFuture,
        },
      };
    });
  },

  exportJson() {
    return {
      version: "1.0",
      pageMeta: deepClone(state.pageMeta),
      globalStyles: deepClone(state.globalStyles),
      global_styles: deepClone(state.globalStyles),
      sections: deepClone(state.sections),
      draft_schema: deepClone(state.sections),
    };
  },

  importJson(jsonOrObject) {
    let parsed = jsonOrObject;
    if (typeof jsonOrObject === "string") {
      parsed = JSON.parse(jsonOrObject);
    }
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid landing page JSON payload.");
    }

    const rawSections = parsed.sections ?? parsed.draft_schema ?? parsed.schema ?? parsed;
    const normalized = normalizeSections(rawSections);
    const nextGlobalStyles = {
      ...DEFAULT_GLOBAL_STYLES,
      ...deepClone(parsed.globalStyles || parsed.global_styles || {}),
    };

    commitChange((draft) => {
      draft.sections = normalized;
      draft.globalStyles = nextGlobalStyles;
      if (parsed.pageMeta && typeof parsed.pageMeta === "object") {
        draft.pageMeta = mergePlainObjects(draft.pageMeta, parsed.pageMeta);
      }
      draft.selectedId = null;
      return true;
    });
  },

  markSaved(savedAt = new Date().toISOString()) {
    setState((prev) => ({
      ...prev,
      isDirty: false,
      lastSavedAt: savedAt,
    }));
  },
};

export function useBuilderStore() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const selectedNode = snap.selectedId
    ? findNodeById(snap.sections, snap.selectedId)
    : null;

  return {
    ...snap,
    selectedNode,
    canUndo: snap.history.past.length > 0,
    canRedo: snap.history.future.length > 0,
    ...builderActions,
  };
}
