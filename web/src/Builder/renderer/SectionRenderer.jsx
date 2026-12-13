import React from "react";
import { compileElementStyles } from "../core/styleCompiler";
import { ShapeDivider } from "../core/shapeDividers";
import { WidgetRenderer } from "./WidgetRenderer";

const VERTICAL_ALIGN_CLASS = {
  top: "items-start",
  start: "items-start",
  center: "items-center",
  middle: "items-center",
  bottom: "items-end",
  end: "items-end",
  stretch: "items-stretch",
};

function resolveOverlay(section) {
  const settings = section?.settings || {};
  const styles = section?.styles || {};
  const raw =
    settings.backgroundOverlay ||
    settings.overlay ||
    styles.backgroundOverlay ||
    styles.overlay;

  if (typeof raw === "string" && raw.trim()) {
    return {
      color: raw.trim(),
      opacity: settings.overlayOpacity ?? 0.45,
    };
  }
  if (raw && typeof raw === "object" && raw.color) {
    return {
      color: raw.color,
      opacity: raw.opacity ?? 0.45,
    };
  }
  if (settings.overlayColor) {
    return {
      color: settings.overlayColor,
      opacity: settings.overlayOpacity ?? 0.45,
    };
  }
  return null;
}

function resolveShape(section, position) {
  const settings = section?.settings || {};
  const styles = section?.styles || {};
  const shape =
    position === "top"
      ? settings.shapeTop ||
        settings.topDivider ||
        settings.shapeDividers?.top ||
        styles.shapeTop
      : settings.shapeBottom ||
        settings.bottomDivider ||
        settings.shapeDividers?.bottom ||
        styles.shapeBottom;

  if (!shape || typeof shape !== "object" || !shape.type || shape.type === "none") {
    return null;
  }
  return shape;
}

export function SectionRenderer({
  section,
  globalStyles = {},
  liveData = {},
  school = null,
  department = null,
  isEditor = false,
  device = "desktop",
  renderColumns,
  sectionWrapperProps = {},
  onInlineEdit,
  onSelect,
}) {
  if (!section || section.hidden || section.settings?.hidden) {
    return null;
  }

  const settings = section.settings || {};
  const columns = Array.isArray(section.columns) ? section.columns : [];
  const {
    style: compiledStyle,
    visibilityClass,
    animationClass,
  } = compileElementStyles(section.styles || {}, device);

  const isFullWidth =
    settings.layout === "full" ||
    settings.layout === "full-width" ||
    settings.layout === "fullWidth";

  const overlay = resolveOverlay(section);
  const topShape = resolveShape(section, "top");
  const bottomShape = resolveShape(section, "bottom");

  const gap = settings.gap || "24px";
  const vAlignCls = VERTICAL_ALIGN_CLASS[settings.verticalAlign] || "items-stretch";

  const desktopTemplate =
    columns.length > 0
      ? columns
          .map((col) => `${Math.max(5, Number(col?.width || 100))}fr`)
          .join(" ")
      : "1fr";

  const {
    className: wrapperClassName = "",
    style: wrapperStyle = {},
    ...restWrapperProps
  } = sectionWrapperProps || {};

  const containerCls = isFullWidth
    ? "relative z-10 w-full px-4 sm:px-6"
    : "relative z-10 mx-auto w-full max-w-[var(--niro-container,var(--el-container-width,1200px))] px-4 sm:px-6 lg:px-8";

  const gridClass =
    device === "mobile"
      ? "grid grid-cols-1"
      : device === "tablet"
        ? columns.length > 2
          ? "grid grid-cols-1 sm:grid-cols-2"
          : "grid grid-cols-1 sm:[grid-template-columns:var(--el-cols-template)]"
        : "grid grid-cols-1 md:[grid-template-columns:var(--el-cols-template)]";

  return (
    <section
      id={settings.anchor || undefined}
      data-el-id={section.id}
      style={{ ...compiledStyle, ...wrapperStyle }}
      className={`relative overflow-hidden ${visibilityClass} ${animationClass} ${wrapperClassName}`.trim()}
      {...restWrapperProps}
    >
      {overlay ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            backgroundColor: overlay.color,
            opacity: overlay.opacity,
          }}
        />
      ) : null}

      {topShape ? <ShapeDivider position="top" {...topShape} /> : null}

      <div className={containerCls}>
        {typeof renderColumns === "function" ? (
          renderColumns(columns, section)
        ) : (
          <div
            className={`${gridClass} ${vAlignCls}`}
            style={{
              "--el-cols-template": desktopTemplate,
              gap,
            }}
          >
            {columns.map((col, cIdx) => {
              const {
                style: colStyle,
                visibilityClass: colVis,
                animationClass: colAnim,
              } = compileElementStyles(col?.styles || {}, device);
              const widgets = Array.isArray(col?.widgets) ? col.widgets : [];

              return (
                <div
                  key={col?.id || cIdx}
                  data-el-id={col?.id}
                  style={{
                    ...colStyle,
                    maxWidth: colStyle.maxWidth || "100%",
                  }}
                  className={`flex min-w-0 flex-col gap-5 ${colVis} ${colAnim}`.trim()}
                >
                  {widgets.map((widget, wIdx) => (
                    <WidgetRenderer
                      key={widget?.id || wIdx}
                      widget={widget}
                      globalStyles={globalStyles}
                      liveData={liveData}
                      school={school}
                      department={department}
                      isEditor={isEditor}
                      device={device}
                      onInlineEdit={onInlineEdit}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {bottomShape ? <ShapeDivider position="bottom" {...bottomShape} /> : null}
    </section>
  );
}

export default SectionRenderer;
