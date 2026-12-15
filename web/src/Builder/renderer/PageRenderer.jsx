import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Layers } from "lucide-react";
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
  const { t } = useTranslation();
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
          <div className="rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-10 text-foreground">
            <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              {t("builderNoPublishedSectionsTitle")}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {t("builderNoPublishedSectionsDesc")}
            </p>
          </div>
        </div>
      ) : (
        visibleSections.map((section, idx) => (
          <SafeBoundary
            key={section.id || idx}
            variant="section"
            title={t("builderUnableToRenderSection")}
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
