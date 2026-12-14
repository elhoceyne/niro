import { getWidgetMeta } from "./widgetRegistry.js";

let fallbackCounter = 0;

export function uid(prefix = "el") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  fallbackCounter = (fallbackCounter + 1) % 100000;
  return `${prefix}-${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function deepClone(value) {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // Fallback to manual JSON-safe recursive clone
    }
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item));
  }
  const cloned = {};
  for (const key of Object.keys(value)) {
    cloned[key] = deepClone(value[key]);
  }
  return cloned;
}

export const COLUMN_PRESETS = [
  { id: "100", label: "1 Column (100%)", widths: [100] },
  { id: "50-50", label: "2 Columns (50 / 50)", widths: [50, 50] },
  { id: "33-33-34", label: "3 Columns (33 / 33 / 34)", widths: [33, 33, 34] },
  { id: "25-25-25-25", label: "4 Columns (25 × 4)", widths: [25, 25, 25, 25] },
  { id: "60-40", label: "Hero Split (60 / 40)", widths: [60, 40] },
  { id: "40-60", label: "Media Split (40 / 60)", widths: [40, 60] },
  { id: "30-70", label: "Sidebar Left (30 / 70)", widths: [30, 70] },
  { id: "70-30", label: "Sidebar Right (70 / 30)", widths: [70, 30] },
  { id: "25-50-25", label: "Featured Center (25 / 50 / 25)", widths: [25, 50, 25] },
  { id: "20-20-20-20-20", label: "5 Columns (20 × 5)", widths: [20, 20, 20, 20, 20] },
];

export const DEFAULT_GLOBAL_STYLES = {
  primaryColor: "#1d4ed8",
  secondaryColor: "#f59e0b",
  backgroundColor: "#ffffff",
  surfaceColor: "#f8fafc",
  textColor: "#0f172a",
  mutedTextColor: "#475569",
  headingFont: "Google Sans Flex",
  bodyFont: "Google Sans Flex",
  borderRadius: "16px",
  containerMaxWidth: "1200px",
  buttonStyle: "rounded",
};

export function createWidget(type, overrides = {}) {
  const meta = getWidgetMeta(type);
  const defaultSettings = meta ? deepClone(meta.defaultSettings || {}) : {};
  const defaultStyles = meta ? deepClone(meta.defaultStyles || {}) : {};

  return {
    id: overrides.id || uid("w"),
    type,
    settings: {
      ...defaultSettings,
      ...deepClone(overrides.settings || {}),
    },
    styles: {
      ...defaultStyles,
      ...deepClone(overrides.styles || {}),
    },
  };
}

export function createColumn(width = 100, widgets = [], overrides = {}) {
  const parsedWidth = Number(width);
  const safeWidth = Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : 100;

  return {
    id: overrides.id || uid("col"),
    type: "column",
    width: safeWidth,
    settings: {
      ...deepClone(overrides.settings || {}),
    },
    styles: {
      ...deepClone(overrides.styles || {}),
    },
    widgets: Array.isArray(widgets) ? widgets.map((w) => deepClone(w)) : [],
  };
}

export function createSection(widths = [100], overrides = {}) {
  const colWidths = Array.isArray(widths) && widths.length > 0 ? widths : [100];
  const columns = Array.isArray(overrides.columns)
    ? overrides.columns.map((col) => deepClone(col))
    : colWidths.map((w) => createColumn(w));

  return {
    id: overrides.id || uid("sec"),
    type: "section",
    settings: {
      layout: "contained",
      gap: "24px",
      verticalAlign: "stretch",
      ...deepClone(overrides.settings || {}),
    },
    styles: {
      paddingTop: "56px",
      paddingBottom: "56px",
      ...deepClone(overrides.styles || {}),
    },
    columns,
  };
}

export function cloneNodeWithNewIds(node) {
  if (!node || typeof node !== "object") return node;

  const cloned = deepClone(node);

  if (cloned.type === "section" || Array.isArray(cloned.columns)) {
    cloned.id = uid("sec");
    cloned.type = "section";
    cloned.settings = cloned.settings && typeof cloned.settings === "object" ? cloned.settings : {};
    cloned.styles = cloned.styles && typeof cloned.styles === "object" ? cloned.styles : {};
    cloned.columns = Array.isArray(cloned.columns)
      ? cloned.columns.map((col) => cloneNodeWithNewIds({ ...col, type: "column" }))
      : [createColumn(100)];
    return cloned;
  }

  if (cloned.type === "column" || Array.isArray(cloned.widgets)) {
    cloned.id = uid("col");
    cloned.type = "column";
    cloned.settings = cloned.settings && typeof cloned.settings === "object" ? cloned.settings : {};
    cloned.styles = cloned.styles && typeof cloned.styles === "object" ? cloned.styles : {};
    cloned.widgets = Array.isArray(cloned.widgets)
      ? cloned.widgets.map((widget) => cloneNodeWithNewIds(widget))
      : [];
    return cloned;
  }

  cloned.id = uid("w");
  cloned.settings = cloned.settings && typeof cloned.settings === "object" ? cloned.settings : {};
  cloned.styles = cloned.styles && typeof cloned.styles === "object" ? cloned.styles : {};
  return cloned;
}

export function findNodeById(sections, id) {
  if (!Array.isArray(sections) || !id) return null;

  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    const section = sections[sIdx];
    if (!section) continue;

    if (section.id === id) {
      return {
        node: section,
        kind: "section",
        parentId: null,
        sectionId: section.id,
        columnId: null,
        index: sIdx,
      };
    }

    const columns = Array.isArray(section.columns) ? section.columns : [];
    for (let cIdx = 0; cIdx < columns.length; cIdx += 1) {
      const column = columns[cIdx];
      if (!column) continue;

      if (column.id === id) {
        return {
          node: column,
          kind: "column",
          parentId: section.id,
          sectionId: section.id,
          columnId: column.id,
          index: cIdx,
        };
      }

      const widgets = Array.isArray(column.widgets) ? column.widgets : [];
      for (let wIdx = 0; wIdx < widgets.length; wIdx += 1) {
        const widget = widgets[wIdx];
        if (!widget) continue;

        if (widget.id === id) {
          return {
            node: widget,
            kind: "widget",
            parentId: column.id,
            sectionId: section.id,
            columnId: column.id,
            index: wIdx,
          };
        }
      }
    }
  }

  return null;
}

function normalizeWidget(widget) {
  const safe = widget && typeof widget === "object" ? deepClone(widget) : {};
  return {
    ...safe,
    id: safe.id || uid("w"),
    type: safe.type || "text",
    settings:
      safe.settings && typeof safe.settings === "object" && !Array.isArray(safe.settings)
        ? safe.settings
        : {},
    styles:
      safe.styles && typeof safe.styles === "object" && !Array.isArray(safe.styles)
        ? safe.styles
        : {},
  };
}

function normalizeColumn(column, fallbackWidth = 100) {
  const safe = column && typeof column === "object" ? deepClone(column) : {};
  const parsedWidth = Number(safe.width);
  return {
    ...safe,
    id: safe.id || uid("col"),
    type: "column",
    width: Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : fallbackWidth,
    settings:
      safe.settings && typeof safe.settings === "object" && !Array.isArray(safe.settings)
        ? safe.settings
        : {},
    styles:
      safe.styles && typeof safe.styles === "object" && !Array.isArray(safe.styles)
        ? safe.styles
        : {},
    widgets: Array.isArray(safe.widgets) ? safe.widgets.map(normalizeWidget) : [],
  };
}

export function normalizeSections(sections) {
  let rawList = [];
  if (Array.isArray(sections)) {
    rawList = sections;
  } else if (sections && typeof sections === "object") {
    if (Array.isArray(sections.sections)) {
      rawList = sections.sections;
    } else if (Array.isArray(sections.blocks)) {
      rawList = sections.blocks;
    } else if (Array.isArray(sections.draft_schema)) {
      rawList = sections.draft_schema;
    }
  }

  return rawList.map((sec) => {
    const safe = sec && typeof sec === "object" ? deepClone(sec) : {};
    const rawCols = Array.isArray(safe.columns) ? safe.columns : [];
    const fallbackWidth = rawCols.length > 0 ? Math.round(100 / rawCols.length) : 100;

    return {
      ...safe,
      id: safe.id || uid("sec"),
      type: "section",
      settings:
        safe.settings && typeof safe.settings === "object" && !Array.isArray(safe.settings)
          ? safe.settings
          : {},
      styles:
        safe.styles && typeof safe.styles === "object" && !Array.isArray(safe.styles)
          ? safe.styles
          : {},
      columns:
        rawCols.length > 0
          ? rawCols.map((col) => normalizeColumn(col, fallbackWidth))
          : [createColumn(100)],
    };
  });
}
