import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { COLUMN_PRESETS } from "../core/schema";
import { buildResponsiveCss, compileElementStyles } from "../core/styleCompiler";
import { ShapeDivider } from "../core/shapeDividers";
import { WidgetRenderer } from "../renderer/WidgetRenderer";

function renderSectionShapeDivider(divider, position) {
  if (!divider || typeof divider !== "object") return null;
  const type = divider.type || divider.shape;
  if (!type || type === "none") return null;
  return (
    <ShapeDivider
      type={type}
      color={divider.color || "#ffffff"}
      height={divider.height ?? 64}
      flip={Boolean(divider.flip)}
      invert={Boolean(divider.invert)}
      position={position}
    />
  );
}

function buildInlineStyleObj(styles = {}) {
  const out = {};
  const allowedKeys = [
    "backgroundColor",
    "background",
    "backgroundSize",
    "backgroundPosition",
    "color",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
    "textAlign",
    "textTransform",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "padding",
    "marginTop",
    "marginRight",
    "marginBottom",
    "marginLeft",
    "margin",
    "borderStyle",
    "borderWidth",
    "borderColor",
    "borderRadius",
    "borderTopLeftRadius",
    "borderTopRightRadius",
    "borderBottomRightRadius",
    "borderBottomLeftRadius",
    "boxShadow",
    "zIndex",
  ];
  allowedKeys.forEach((k) => {
    if (styles[k] !== undefined && styles[k] !== "") {
      out[k] = styles[k];
    }
  });
  if (styles.textColor && !out.color) {
    out.color = styles.textColor;
  }
  if (styles.backgroundImage) {
    out.backgroundImage = styles.backgroundImage.startsWith("url(")
      ? styles.backgroundImage
      : `url("${styles.backgroundImage}")`;
  }
  return out;
}

export function BuilderCanvas({
  sections = [],
  globalStyles = {},
  device = "desktop",
  selectedId,
  liveData = {},
  school = null,
  department = null,
  departments = [],
  onSelect,
  onClearSelection,
  onAddSection,
  onInsertSectionAbove,
  onMoveSection,
  onDuplicateNode,
  onDeleteNode,
  onSaveSectionAsTemplate,
  onResizeColumns,
  onDropNewWidget,
  onMoveWidget,
  onClickAddWidgetInColumn,
  onInlineEditWidget,
  onOpenTemplates,
  onOpenContextMenu,
}) {
  const { t } = useTranslation();
  const columnPresets = useMemo(
    () =>
      (Array.isArray(COLUMN_PRESETS) ? COLUMN_PRESETS : []).map((item, idx) => ({
        id: item.id || `preset-${idx}`,
        label: item.label || (item.widths || []).join(" / "),
        widths: item.widths || [100],
      })),
    []
  );

  const [dropIndicator, setDropIndicator] = useState(null); // { columnId, index }
  const [sectionDropIdx, setSectionDropIdx] = useState(null);
  const [showSectionPicker, setShowSectionPicker] = useState(sections.length === 0);
  const [resizingState, setResizingState] = useState(null);
  const sectionRefs = useRef({});

  useEffect(() => {
    const handleGlobalMouseUp = () => setResizingState(null);
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, []);

  const compiledCss = useMemo(() => {
    let dynamicCss = "";
    try {
      dynamicCss = buildResponsiveCss(sections, globalStyles) || "";
    } catch {
      dynamicCss = "";
    }
    return `${dynamicCss}\n${globalStyles.customCss || ""}`;
  }, [sections, globalStyles]);

  const frameWidth =
    device === "mobile" ? "375px" : device === "tablet" ? "768px" : "100%";

  const startColumnResize = (e, section, colIdx) => {
    e.preventDefault();
    e.stopPropagation();

    const containerEl = sectionRefs.current[section.id];
    const containerWidth = containerEl?.getBoundingClientRect().width || 1000;
    const leftCol = section.columns[colIdx];
    const rightCol = section.columns[colIdx + 1];
    if (!leftCol || !rightCol) return;

    const startX = e.clientX;
    const startLeft = Number(leftCol.width ?? 50);
    const startRight = Number(rightCol.width ?? 50);
    const total = startLeft + startRight;

    let latestLeft = startLeft;
    let latestRight = startRight;

    setResizingState({
      sectionId: section.id,
      colIdx,
      leftWidth: startLeft,
      rightWidth: startRight,
    });

    const handleMove = (moveEvent) => {
      const deltaPct = ((moveEvent.clientX - startX) / containerWidth) * 100;
      const clampedLeft = Math.max(10, Math.min(total - 10, startLeft + deltaPct));
      latestLeft = Math.round(clampedLeft * 10) / 10;
      latestRight = Math.round((total - latestLeft) * 10) / 10;

      setResizingState({
        sectionId: section.id,
        colIdx,
        leftWidth: latestLeft,
        rightWidth: latestRight,
      });
    };

    const handleUp = () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
      setResizingState(null);
      const nextWidths = (section.columns || []).map((c, idx) => {
        if (idx === colIdx) return Math.round(latestLeft);
        if (idx === colIdx + 1) return Math.round(latestRight);
        return Number(c.width ?? 50);
      });
      onResizeColumns?.(section.id, nextWidths);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
  };

  const handleColumnDrop = (e, colId, fallbackIndex) => {
    e.preventDefault();
    e.stopPropagation();

    const targetIndex =
      dropIndicator?.columnId === colId ? dropIndicator.index : fallbackIndex;

    const newWidgetType = e.dataTransfer.getData("niro/widget-type");
    const movePayloadRaw = e.dataTransfer.getData("niro/widget-move");

    setDropIndicator(null);

    if (newWidgetType) {
      onDropNewWidget?.(newWidgetType, colId, targetIndex);
      return;
    }

    if (movePayloadRaw) {
      try {
        const parsed = JSON.parse(movePayloadRaw);
        if (parsed?.widgetId) {
          onMoveWidget?.(parsed.widgetId, parsed.sourceColumnId, colId, targetIndex);
        }
      } catch {
        // ignore malformed drag data
      }
    }
  };

  const handleSectionDrop = (e, targetIndex) => {
    const moveSecId = e.dataTransfer.getData("niro/section-move");
    if (!moveSecId) return;
    e.preventDefault();
    e.stopPropagation();
    setSectionDropIdx(null);
    onMoveSection?.(moveSecId, targetIndex);
  };

  const googleFontHref = useMemo(() => {
    const fonts = [globalStyles.headingFont, globalStyles.bodyFont].filter(Boolean);
    if (fonts.length === 0) return null;
    const families = [...new Set(fonts)]
      .map((f) => `family=${encodeURIComponent(f)}:wght@300;400;500;600;700;800`)
      .join("&");
    return `https://fonts.googleapis.com/css2?${families}&display=swap`;
  }, [globalStyles.headingFont, globalStyles.bodyFont]);

  return (
    <main
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClearSelection?.();
        }
      }}
      className="relative flex-1 overflow-auto bg-[#14161b] p-4 sm:p-6"
      style={{
        backgroundImage:
          "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      {googleFontHref && <link rel="stylesheet" href={googleFontHref} />}
      <style>{compiledCss}</style>

      {/* Responsive Frame */}
      <div
        className="el-page-root niro-builder-canvas mx-auto min-h-[calc(100vh-110px)] overflow-visible rounded-2xl border border-[#2d313d] bg-white text-slate-900 transition-[width] duration-200"
        style={{ width: frameWidth, maxWidth: "100%" }}
      >
        {sections.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
              <i className="fa-solid fa-wand-magic-sparkles text-lg" />
            </div>
            <h3 className="text-base font-bold text-slate-800">
              {t("builderStartBuildingTitle")}
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              {t("builderStartBuildingDesc")}
            </p>
          </div>
        )}

        {/* Sections */}
        <div className="divide-y divide-transparent">
          {sections.map((section, sIdx) => {
            const isSectionSelected = selectedId === section.id;
            const secSettings = section.settings || {};
            const secStyles = section.styles || {};
            const { style: compiledSecStyle, animationClass: secAnimClass } =
              compileElementStyles(secStyles, device);
            const vis = secStyles.visibility || {};
            const isHidden = Boolean(
              section.hidden ||
                secSettings.hidden ||
                secStyles.hidden ||
                (device === "desktop" && vis.hideDesktop) ||
                (device === "tablet" && vis.hideTablet) ||
                (device === "mobile" && vis.hideMobile)
            );
            const isContained =
              secSettings.layout !== "full_width" &&
              secSettings.layout !== "full-width" &&
              secSettings.layout !== "full";
            const alignItems =
              secSettings.verticalAlign === "center"
                ? "center"
                : secSettings.verticalAlign === "bottom"
                ? "flex-end"
                : secSettings.verticalAlign === "stretch"
                ? "stretch"
                : "flex-start";

            const topDivider =
              secSettings.shapeTop ||
              secSettings.shapeDividerTop ||
              secSettings.shapeDividers?.top;
            const bottomDivider =
              secSettings.shapeBottom ||
              secSettings.shapeDividerBottom ||
              secSettings.shapeDividers?.bottom;

            return (
              <React.Fragment key={section.id}>
                {sectionDropIdx === sIdx && (
                  <div className="h-1 w-full bg-indigo-500" />
                )}

                <section
                  data-builder-id={section.id}
                  data-el-id={section.id}
                  id={secSettings.anchor || secSettings.cssId || undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect?.(section.id, "section");
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenContextMenu?.(e.clientX, e.clientY, section.id, "section");
                  }}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("niro/section-move")) {
                      e.preventDefault();
                      setSectionDropIdx(sIdx);
                    }
                  }}
                  onDrop={(e) => handleSectionDrop(e, sIdx)}
                  style={{
                    ...compiledSecStyle,
                    ...buildInlineStyleObj(secStyles),
                    minHeight: secSettings.minHeight || undefined,
                  }}
                  className={`group/section relative transition-opacity ${secAnimClass} ${
                    secSettings.cssClasses || ""
                  } ${
                    isSectionSelected
                      ? "outline-2 -outline-offset-2 outline-blue-500"
                      : "hover:outline-2 hover:-outline-offset-2 hover:outline-blue-400/75"
                  } ${isHidden ? "opacity-40" : ""}`}
                >
                  {/* Overlay if set */}
                  {(secStyles.overlayColor || secSettings.overlayColor) && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundColor:
                          secStyles.overlayColor || secSettings.overlayColor,
                        opacity:
                          secStyles.overlayOpacity ?? secSettings.overlayOpacity ?? 0.4,
                      }}
                    />
                  )}

                  {renderSectionShapeDivider(topDivider, "top")}
                  {renderSectionShapeDivider(bottomDivider, "bottom")}

                  {/* Top-centered Elementor Section Handle Bar */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute left-1/2 top-0 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-b-xl bg-blue-600 px-1.5 py-0.5 text-white transition-opacity ${
                      isSectionSelected
                        ? "opacity-100"
                        : "pointer-events-none opacity-0 group-hover/section:pointer-events-auto group-hover/section:opacity-100 group-focus-within/section:pointer-events-auto group-focus-within/section:opacity-100"
                    }`}
                  >
                    <IconButton
                      size="sm"
                      tone="neutral"
                      onClick={() => onInsertSectionAbove?.(sIdx)}
                      title={t("builderAddSectionAbove")}
                      aria-label={t("builderAddSectionAbove")}
                      className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-blue-500!"
                    >
                      <i className="fa-solid fa-plus" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="sm"
                      tone="neutral"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData("niro/section-move", section.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => setSectionDropIdx(null)}
                      title={t("builderDragMoveSection")}
                      aria-label={t("builderDragMoveSection")}
                      className="h-5! w-5! cursor-grab rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-blue-500! active:cursor-grabbing"
                    >
                      <i className="fa-solid fa-grip-vertical" aria-hidden="true" />
                    </IconButton>
                    <ActionButton
                      variant="ghost"
                      size="xs"
                      onClick={() => onSelect?.(section.id, "section")}
                      title={t("builderEditSection")}
                      className="h-5! rounded! border-0! bg-transparent! px-1.5! text-xs! font-semibold text-white! hover:bg-blue-500! hover:underline"
                    >
                      {t("builderSection")}
                    </ActionButton>
                    <IconButton
                      size="sm"
                      tone="neutral"
                      onClick={() => onDuplicateNode?.(section.id, "section")}
                      title={t("builderDuplicateSection")}
                      aria-label={t("builderDuplicateSection")}
                      className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-blue-500!"
                    >
                      <i className="fa-regular fa-copy" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="sm"
                      tone="neutral"
                      onClick={() => onSaveSectionAsTemplate?.(section)}
                      title={t("builderSaveSectionAsTemplate")}
                      aria-label={t("builderSaveSectionAsTemplate")}
                      className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-blue-500!"
                    >
                      <i className="fa-regular fa-bookmark" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="sm"
                      tone="danger"
                      onClick={() => onDeleteNode?.(section.id, "section")}
                      title={t("builderDeleteSection")}
                      aria-label={t("builderDeleteSection")}
                      className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-rose-500!"
                    >
                      <i className="fa-solid fa-xmark" aria-hidden="true" />
                    </IconButton>
                  </div>

                  {/* Section Inner Container */}
                  <div
                    ref={(el) => {
                      sectionRefs.current[section.id] = el;
                    }}
                    className="relative z-20 mx-auto flex w-full"
                    style={{
                      maxWidth: isContained
                        ? globalStyles.containerMaxWidth || "1200px"
                        : "100%",
                      paddingLeft: isContained ? "16px" : "0px",
                      paddingRight: isContained ? "16px" : "0px",
                      gap: secSettings.gap || "24px",
                      alignItems,
                      flexDirection: device === "mobile" ? "column" : "row",
                      flexWrap:
                        device === "tablet" && (section.columns || []).length > 2
                          ? "wrap"
                          : "nowrap",
                    }}
                  >
                    {(section.columns || []).map((col, cIdx) => {
                      const isColSelected = selectedId === col.id;
                      const colSettings = col.settings || {};
                      const colStyles = col.styles || {};
                      const colWidgets = col.widgets || [];
                      const colVis = colStyles.visibility || {};
                      const isColHidden = Boolean(
                        col.hidden ||
                          colSettings.hidden ||
                          colStyles.hidden ||
                          (device === "desktop" && colVis.hideDesktop) ||
                          (device === "tablet" && colVis.hideTablet) ||
                          (device === "mobile" && colVis.hideMobile)
                      );

                      let liveColWidth = col.width ?? 100;
                      if (resizingState?.sectionId === section.id) {
                        if (resizingState.colIdx === cIdx) {
                          liveColWidth = resizingState.leftWidth;
                        } else if (resizingState.colIdx + 1 === cIdx) {
                          liveColWidth = resizingState.rightWidth;
                        }
                      }

                      const effectiveWidth =
                        device === "mobile"
                          ? "100%"
                          : device === "tablet" && (section.columns || []).length > 2
                          ? "calc(50% - 12px)"
                          : `${liveColWidth}%`;

                      const hasNextCol = cIdx < (section.columns || []).length - 1;
                      const isResizingHere =
                        resizingState?.sectionId === section.id &&
                        resizingState?.colIdx === cIdx;

                      return (
                        <React.Fragment key={col.id}>
                          <div
                            data-builder-id={col.id}
                            data-el-id={col.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelect?.(col.id, "column");
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onOpenContextMenu?.(e.clientX, e.clientY, col.id, "column");
                            }}
                            onDragOver={(e) => {
                              if (
                                e.dataTransfer.types.includes("niro/widget-type") ||
                                e.dataTransfer.types.includes("niro/widget-move")
                              ) {
                                e.preventDefault();
                                e.stopPropagation();
                                if (colWidgets.length === 0) {
                                  setDropIndicator({ columnId: col.id, index: 0 });
                                }
                              }
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget)) {
                                setDropIndicator((prev) =>
                                  prev?.columnId === col.id ? null : prev
                                );
                              }
                            }}
                            onDrop={(e) => handleColumnDrop(e, col.id, colWidgets.length)}
                            style={{
                              width: effectiveWidth,
                              flexShrink: device === "desktop" ? 1 : 0,
                              justifyContent: colSettings.verticalAlign || "flex-start",
                              alignItems: colSettings.horizontalAlign || "stretch",
                              gap: colSettings.widgetGap || "16px",
                              ...buildInlineStyleObj(colStyles),
                            }}
                            className={`group/col relative flex min-h-[72px] flex-col rounded-xl transition-opacity ${
                              isColSelected
                                ? "outline-2 outline-dashed -outline-offset-2 outline-indigo-500"
                                : "outline-1 outline-dashed -outline-offset-1 outline-slate-300/60 hover:outline-indigo-400"
                            } ${isColHidden ? "opacity-40" : ""}`}
                          >
                            {/* Column Handle Badge */}
                            <ActionButton
                              variant="secondary"
                              size="xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelect?.(col.id, "column");
                              }}
                              title={t("builderEditColumn")}
                              aria-label={t("builderEditColumnWidth", { width: Math.round(liveColWidth) })}
                              className={`absolute! start-1 top-1 z-20 h-5! gap-1! rounded-full! border-slate-600! bg-slate-700/90! px-2! text-xs! font-semibold text-white! transition-opacity hover:bg-slate-600! ${
                                isColSelected
                                  ? "opacity-100"
                                  : "opacity-0 group-hover/col:opacity-100 group-focus-within/col:opacity-100"
                              }`}
                            >
                              <i className="fa-solid fa-table-columns" aria-hidden="true" />
                              <span>{Math.round(liveColWidth)}%</span>
                            </ActionButton>

                            {colWidgets.length === 0 ? (
                              <div
                                className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center transition-colors ${
                                  dropIndicator?.columnId === col.id
                                    ? "border-blue-500 bg-blue-50/70"
                                    : "border-slate-300/70 bg-slate-50/30 hover:border-indigo-400"
                                }`}
                              >
                                <IconButton
                                  size="md"
                                  tone="neutral"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onClickAddWidgetInColumn?.(col.id);
                                  }}
                                  title={t("builderAddWidget")}
                                  aria-label={t("builderAddWidget")}
                                  className="rounded-full! border-slate-300! bg-white! text-slate-600! hover:border-indigo-500! hover:bg-indigo-600! hover:text-white!"
                                >
                                  <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                                </IconButton>
                                <span className="mt-1.5 text-xs font-medium text-slate-500">
                                  {t("builderDropWidgetHint")}
                                </span>
                              </div>
                            ) : (
                              <>
                                {colWidgets.map((widget, wIdx) => {
                                  const isWidgetSelected = selectedId === widget.id;
                                  const wSettings = widget.settings || {};
                                  const wStyles = widget.styles || {};
                                  const wVis = wStyles.visibility || {};
                                  const isWidgetHidden = Boolean(
                                    widget.hidden ||
                                      wSettings.hidden ||
                                      wStyles.hidden ||
                                      (device === "desktop" && wVis.hideDesktop) ||
                                      (device === "tablet" && wVis.hideTablet) ||
                                      (device === "mobile" && wVis.hideMobile)
                                  );

                                  const showLineBefore =
                                    dropIndicator?.columnId === col.id &&
                                    dropIndicator?.index === wIdx;
                                  const showLineAfter =
                                    wIdx === colWidgets.length - 1 &&
                                    dropIndicator?.columnId === col.id &&
                                    dropIndicator?.index === colWidgets.length;

                                  return (
                                    <React.Fragment key={widget.id}>
                                      {showLineBefore && (
                                        <div className="h-0.5 w-full rounded bg-blue-500" />
                                      )}

                                      <div
                                        data-builder-id={widget.id}
                                        data-el-id={widget.id}
                                        draggable
                                        onDragStart={(e) => {
                                          e.stopPropagation();
                                          e.dataTransfer.setData(
                                            "niro/widget-move",
                                            JSON.stringify({
                                              widgetId: widget.id,
                                              sourceColumnId: col.id,
                                            })
                                          );
                                          e.dataTransfer.effectAllowed = "move";
                                        }}
                                        onDragEnd={() => setDropIndicator(null)}
                                        onDragOver={(e) => {
                                          if (
                                            e.dataTransfer.types.includes(
                                              "niro/widget-type"
                                            ) ||
                                            e.dataTransfer.types.includes(
                                              "niro/widget-move"
                                            )
                                          ) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            const rect =
                                              e.currentTarget.getBoundingClientRect();
                                            const isBottom =
                                              e.clientY > rect.top + rect.height / 2;
                                            setDropIndicator({
                                              columnId: col.id,
                                              index: isBottom ? wIdx + 1 : wIdx,
                                            });
                                          }
                                        }}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelect?.(widget.id, "widget");
                                        }}
                                        onContextMenu={(e) => {
                                          e.preventDefault();
                                          e.stopPropagation();
                                          onOpenContextMenu?.(
                                            e.clientX,
                                            e.clientY,
                                            widget.id,
                                            "widget"
                                          );
                                        }}
                                        className={`group/widget relative rounded-xl transition-opacity ${
                                          wSettings.cssClasses || ""
                                        } ${
                                          isWidgetSelected
                                            ? "outline-2 outline-indigo-500"
                                            : "hover:outline-1 hover:outline-indigo-400/80"
                                        } ${isWidgetHidden ? "opacity-40" : ""}`}
                                      >
                                        {/* Floating Top-Right Widget Action Pill */}
                                        <div
                                          onClick={(e) => e.stopPropagation()}
                                          className={`absolute end-1 top-1 z-20 flex items-center gap-0.5 rounded-full bg-indigo-600 px-1.5 py-0.5 text-white transition-opacity ${
                                            isWidgetSelected
                                              ? "opacity-100"
                                              : "pointer-events-none opacity-0 group-hover/widget:pointer-events-auto group-hover/widget:opacity-100 group-focus-within/widget:pointer-events-auto group-focus-within/widget:opacity-100"
                                          }`}
                                        >
                                          <IconButton
                                            size="sm"
                                            tone="neutral"
                                            onClick={() =>
                                              onSelect?.(widget.id, "widget")
                                            }
                                            title={t("builderEditWidget")}
                                            aria-label={t("builderEditWidget")}
                                            className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-indigo-500!"
                                          >
                                            <i className="fa-solid fa-pen" aria-hidden="true" />
                                          </IconButton>
                                          <IconButton
                                            size="sm"
                                            tone="neutral"
                                            onClick={() =>
                                              onDuplicateNode?.(widget.id, "widget")
                                            }
                                            title={t("builderDuplicateWidget")}
                                            aria-label={t("builderDuplicateWidget")}
                                            className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-indigo-500!"
                                          >
                                            <i className="fa-regular fa-copy" aria-hidden="true" />
                                          </IconButton>
                                          <IconButton
                                            size="sm"
                                            tone="danger"
                                            onClick={() =>
                                              onDeleteNode?.(widget.id, "widget")
                                            }
                                            title={t("builderDeleteWidget")}
                                            aria-label={t("builderDeleteWidget")}
                                            className="h-5! w-5! rounded! border-transparent! bg-transparent! text-xs! text-white! hover:bg-rose-500!"
                                          >
                                            <i className="fa-solid fa-trash" aria-hidden="true" />
                                          </IconButton>
                                        </div>

                                        <WidgetRenderer
                                          widget={widget}
                                          globalStyles={globalStyles}
                                          liveData={liveData}
                                          school={school}
                                          department={department}
                                          departments={departments}
                                          isEditor
                                          device={device}
                                          onSelect={(wId) =>
                                            onSelect?.(wId, "widget")
                                          }
                                          onInlineEdit={(wId, patch) => {
                                            onInlineEditWidget?.(wId, patch);
                                          }}
                                        />
                                      </div>

                                      {showLineAfter && (
                                        <div className="h-0.5 w-full rounded bg-blue-500" />
                                      )}
                                    </React.Fragment>
                                  );
                                })}

                                {/* Quick Append Trigger inside non-empty column */}
                                <ActionButton
                                  variant="ghost"
                                  size="xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onClickAddWidgetInColumn?.(col.id);
                                  }}
                                  className="mt-1 h-6! gap-1! rounded-full! border! border-dashed! border-transparent! bg-transparent! py-1! text-xs! text-slate-500! opacity-0 transition-[opacity,color,background-color,border-color] hover:border-indigo-400! hover:bg-indigo-50/40! hover:text-indigo-600! group-hover/col:opacity-100 focus-visible:opacity-100"
                                >
                                  <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
                                  <span>{t("builderAddWidget")}</span>
                                </ActionButton>
                              </>
                            )}
                          </div>

                          {/* Interactive Column Resize Handle */}
                          {hasNextCol && device === "desktop" && (
                            <div
                              role="separator"
                              aria-orientation="vertical"
                              onMouseDown={(e) => startColumnResize(e, section, cIdx)}
                              title={t("builderDragResizeColumns")}
                              className="group/resize relative z-30 -mx-2 flex w-4 shrink-0 cursor-col-resize items-center justify-center select-none"
                            >
                              <div
                                className={`h-full w-0.5 transition-colors ${
                                  isResizingHere
                                    ? "bg-indigo-600"
                                    : "bg-transparent group-hover/resize:bg-indigo-400"
                                }`}
                              />
                              {isResizingHere && (
                                <div className="pointer-events-none absolute top-1/2 z-40 -translate-y-1/2 whitespace-nowrap rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                                  {resizingState.leftWidth}% | {resizingState.rightWidth}%
                                </div>
                              )}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </section>
              </React.Fragment>
            );
          })}
        </div>

        {/* Bottom Add New Section Interactive Picker */}
        <div className="border-t border-dashed border-slate-200 bg-slate-50/60 px-6 py-8">
          <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white/90 p-5 text-center">
            {!showSectionPicker ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={() => setShowSectionPicker(true)}
                  className="border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
                >
                  <i className="fa-solid fa-plus" aria-hidden="true" />
                  <span>{t("builderAddNewSection")}</span>
                </ActionButton>
                <ActionButton
                  variant="outline"
                  size="md"
                  onClick={onOpenTemplates}
                  className="border-slate-300! bg-white! font-semibold text-slate-700! hover:bg-slate-50!"
                >
                  <i className="fa-regular fa-folder-open text-indigo-600" aria-hidden="true" />
                  <span>{t("builderAddTemplateBlock")}</span>
                </ActionButton>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    {t("builderSelectYourStructure")}
                  </span>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      variant="ghost"
                      size="xs"
                      onClick={onOpenTemplates}
                      className="h-auto! border-0! bg-transparent! px-1.5! py-1! text-xs font-semibold text-indigo-600! hover:bg-indigo-50! hover:underline"
                    >
                      <i className="fa-regular fa-folder-open" aria-hidden="true" />
                      <span>{t("builderAddTemplateBlock")}</span>
                    </ActionButton>
                    {sections.length > 0 && (
                      <IconButton
                        size="sm"
                        tone="neutral"
                        onClick={() => setShowSectionPicker(false)}
                        aria-label={t("builderCloseStructurePicker")}
                        title={t("builderCloseStructurePicker")}
                        className="border-transparent! bg-transparent! text-slate-500! hover:border-slate-200! hover:bg-slate-100! hover:text-slate-700!"
                      >
                        <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {columnPresets.map((preset) => {
                    const presetLabel = t(`builderPreset_${preset.id}`, {
                      defaultValue: preset.label,
                    });
                    return (
                      <ActionButton
                        key={preset.id}
                        variant="outline"
                        size="md"
                        title={presetLabel}
                        aria-label={t("builderAddPresetSectionAria", { label: presetLabel })}
                        onClick={() => {
                          onAddSection?.(preset.widths);
                          setShowSectionPicker(false);
                        }}
                        className="group h-12! w-full gap-1! rounded-xl! border-slate-200! bg-slate-50! p-1.5! hover:border-indigo-500! hover:bg-indigo-50/40!"
                      >
                        {preset.widths.map((w, i) => (
                          <span
                            key={i}
                            style={{ width: `${w}%` }}
                            className="h-full rounded-[2px] bg-slate-300 transition-colors group-hover:bg-indigo-400"
                          />
                        ))}
                      </ActionButton>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default BuilderCanvas;
