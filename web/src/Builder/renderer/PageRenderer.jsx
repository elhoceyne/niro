import React, { useMemo } from "react";
import { DEFAULT_GLOBAL_STYLES } from "../core/schema";
import { buildResponsiveCss } from "../core/styleCompiler";
import { SafeBoundary } from "@/Components/Resilience";
import { SectionRenderer } from "./SectionRenderer";

export function PageRenderer({
  sections = [],
  globalStyles = {},
  liveData = {},
  school = null,
  department = null,
  device = "desktop",
}) {
  const mergedStyles = useMemo(
    () => ({
      ...DEFAULT_GLOBAL_STYLES,
      ...(school?.primary_color ? { primaryColor: school.primary_color } : {}),
      ...(school?.secondary_color ? { secondaryColor: school.secondary_color } : {}),
      ...(globalStyles && typeof globalStyles === "object" ? globalStyles : {}),
    }),
    [globalStyles, school?.primary_color, school?.secondary_color]
  );

  const visibleSections = useMemo(
    () =>
      (Array.isArray(sections) ? sections : []).filter(
        (sec) => sec && !sec.hidden && !sec.settings?.hidden
      ),
    [sections]
  );

  const responsiveCss = useMemo(
    () => buildResponsiveCss(visibleSections, mergedStyles),
    [visibleSections, mergedStyles]
  );

  const buttonRadius =
    mergedStyles.buttonStyle === "pill"
      ? "9999px"
      : mergedStyles.buttonStyle === "square"
        ? "4px"
        : mergedStyles.borderRadius || "12px";

  const cssVariables = {
    "--el-primary": mergedStyles.primaryColor,
    "--el-secondary": mergedStyles.secondaryColor,
    "--el-bg": mergedStyles.backgroundColor,
    "--el-surface": mergedStyles.surfaceColor,
    "--el-text": mergedStyles.textColor,
    "--el-muted": mergedStyles.mutedTextColor,
    "--el-radius": mergedStyles.borderRadius,
    "--el-container": mergedStyles.containerMaxWidth,
    "--niro-container": mergedStyles.containerMaxWidth,
    "--el-container-width": mergedStyles.containerMaxWidth,
    "--el-heading-font": `"${mergedStyles.headingFont}", system-ui, -apple-system, sans-serif`,
    "--el-body-font": `"${mergedStyles.bodyFont}", system-ui, -apple-system, sans-serif`,
    "--el-btn-radius": buttonRadius,
  };

  return (
    <div className="el-page-root w-full" style={cssVariables}>
      <style>{responsiveCss}</style>

      {visibleSections.length === 0 ? (
        <div className="mx-auto max-w-3xl px-6 py-20 text-center">
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10">
            <i className="fa-solid fa-layer-group mb-3 text-2xl text-slate-400" />
            <h2 className="text-lg font-bold text-slate-800">
              This page has no published sections yet
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add sections and widgets in the Elementor Builder to showcase your campus.
            </p>
          </div>
        </div>
      ) : (
        visibleSections.map((section, idx) => (
          <SafeBoundary
            key={section.id || idx}
            variant="section"
            title="Unable to render page section"
          >
            <SectionRenderer
              section={section}
              globalStyles={mergedStyles}
              liveData={liveData}
              school={school}
              department={department}
              isEditor={false}
              device={device}
            />
          </SafeBoundary>
        ))
      )}
    </div>
  );
}

export default PageRenderer;
