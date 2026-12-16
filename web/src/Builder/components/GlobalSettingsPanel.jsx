import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { ColorPickerInput, ControlSection, CustomCssControl } from "./StyleControls";

const GOOGLE_FONTS = [
  "Google Sans Flex",
  "Noto Sans Arabic",
];

const DARK_INPUT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none";

const DARK_SELECT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none";

export function GlobalSettingsPanel({
  globalStyles = {},
  seo = {},
  sections = [],
  pageTitle = "landing-page",
  onUpdateGlobalStyles,
  onUpdateSeo,
  onImportSchema,
  onClose,
}) {
  const { t } = useTranslation();
  const fileInputRef = useRef(null);
  const [importText, setImportText] = useState("");
  const [showImportBox, setShowImportBox] = useState(false);

  const handleExportJson = () => {
    const payload = {
      version: 1,
      title: pageTitle,
      exportedAt: new Date().toISOString(),
      global_styles: globalStyles,
      seo,
      sections,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(pageTitle || "landing-page").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifySuccess(t("builderJsonExported"));
  };

  const applyImportedJson = (raw) => {
    try {
      const parsed = JSON.parse(raw);
      const nextSections = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.sections)
        ? parsed.sections
        : Array.isArray(parsed?.draft_schema)
        ? parsed.draft_schema
        : null;

      if (!nextSections) {
        notifyError(t("builderInvalidJsonSections"));
        return;
      }

      onImportSchema?.({
        sections: nextSections,
        globalStyles: parsed?.global_styles || parsed?.globalStyles || null,
        seo: parsed?.seo || null,
      });
      setImportText("");
      setShowImportBox(false);
      notifySuccess(t("builderSchemaImported"));
    } catch {
      notifyError(t("builderJsonParseError"));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        applyImportedJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div data-label="builder-global-settings-panel" className="flex h-full flex-col bg-[#1e2128] text-slate-200">
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <i className="fa-solid fa-sliders text-xs text-indigo-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-100">{t("builderSiteSettings")}</span>
        </div>
        {onClose && (
          <IconButton
            size="sm"
            tone="neutral"
            dataLabel="builder-global-settings-close"
            onClick={onClose}
            aria-label={t("builderBackToElements")}
            className="border-transparent! bg-transparent! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
          >
            <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
          </IconButton>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <ControlSection title={t("builderGlobalColors")} icon="fa-solid fa-palette">
          <ColorPickerInput
            label={t("builderColorPrimary")}
            value={globalStyles.primaryColor || "#1d4ed8"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ primaryColor: val })}
          />
          <ColorPickerInput
            label={t("builderColorSecondary")}
            value={globalStyles.secondaryColor || "#f59e0b"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ secondaryColor: val })}
          />
          <ColorPickerInput
            label={t("builderColorCanvasBg")}
            value={globalStyles.backgroundColor || "#ffffff"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ backgroundColor: val })}
          />
          <ColorPickerInput
            label={t("builderColorSurface")}
            value={globalStyles.surfaceColor || "#f8fafc"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ surfaceColor: val })}
          />
          <ColorPickerInput
            label={t("builderColorBodyText")}
            value={globalStyles.textColor || "#0f172a"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ textColor: val })}
          />
          <ColorPickerInput
            label={t("builderColorMutedText")}
            value={globalStyles.mutedTextColor || "#475569"}
            allowClear={false}
            onChange={(val) => onUpdateGlobalStyles?.({ mutedTextColor: val })}
          />
        </ControlSection>

        <ControlSection title={t("builderGlobalTypography")} icon="fa-solid fa-font">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {t("builderHeadingFont")}
            </label>
            <select
              value={globalStyles.headingFont || "Google Sans Flex"}
              onChange={(e) => onUpdateGlobalStyles?.({ headingFont: e.target.value })}
              className={DARK_SELECT_CLS}
            >
              {GOOGLE_FONTS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {t("builderBodyFont")}
            </label>
            <select
              value={globalStyles.bodyFont || "Google Sans Flex"}
              onChange={(e) => onUpdateGlobalStyles?.({ bodyFont: e.target.value })}
              className={DARK_SELECT_CLS}
            >
              {GOOGLE_FONTS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>
        </ControlSection>

        <ControlSection title={t("builderLayoutAndButtons")} icon="fa-solid fa-maximize">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {t("builderContainerMaxWidth")}
            </label>
            <select
              value={globalStyles.containerMaxWidth || "1200px"}
              onChange={(e) =>
                onUpdateGlobalStyles?.({ containerMaxWidth: e.target.value })
              }
              className={DARK_SELECT_CLS}
            >
              <option value="1024px">{t("builderWidthCompact")}</option>
              <option value="1140px">{t("builderWidthStandard")}</option>
              <option value="1200px">{t("builderWidthDefault")}</option>
              <option value="1280px">{t("builderWidthWide")}</option>
              <option value="1440px">{t("builderWidthUltraWide")}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {t("builderGlobalBorderRadius")}
            </label>
            <select
              value={globalStyles.borderRadius || "16px"}
              onChange={(e) => onUpdateGlobalStyles?.({ borderRadius: e.target.value })}
              className={DARK_SELECT_CLS}
            >
              <option value="0px">{t("builderRadiusSharp")}</option>
              <option value="6px">{t("builderRadiusSubtle")}</option>
              <option value="12px">{t("builderRadiusRounded")}</option>
              <option value="16px">{t("builderRadiusSmooth")}</option>
              <option value="24px">{t("builderRadiusPill")}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">{t("builderButtonStyle")}</label>
            <div className="grid grid-cols-3 gap-1">
              {[
                { id: "rounded", label: t("builderBtnRounded") },
                { id: "pill", label: t("builderBtnPill") },
                { id: "square", label: t("builderBtnSquare") },
              ].map((btn) => {
                const isActive = (globalStyles.buttonStyle || "rounded") === btn.id;
                return (
                  <ActionButton
                    key={btn.id}
                    variant={isActive ? "primary" : "secondary"}
                    size="xs"
                    aria-pressed={isActive}
                    onClick={() => onUpdateGlobalStyles?.({ buttonStyle: btn.id })}
                    className={
                      isActive
                        ? "border-indigo-500! bg-indigo-600/20! text-indigo-300!"
                        : "border-[#353945]! bg-[#16181e]! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
                    }
                  >
                    {btn.label}
                  </ActionButton>
                );
              })}
            </div>
          </div>
        </ControlSection>

        <ControlSection title={t("builderSeoSocialMeta")} icon="fa-solid fa-magnifying-glass-chart">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">{t("builderSeoTitle")}</label>
              <span className="font-mono-num text-xs text-slate-500">
                {(seo?.title || "").length}/60
              </span>
            </div>
            <input
              type="text"
              value={seo?.title || ""}
              placeholder={pageTitle || t("builderPageTitle")}
              onChange={(e) => onUpdateSeo?.({ title: e.target.value })}
              className={DARK_INPUT_CLS}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-300">
                {t("builderMetaDescription")}
              </label>
              <span className="font-mono-num text-xs text-slate-500">
                {(seo?.description || "").length}/160
              </span>
            </div>
            <textarea
              rows={3}
              value={seo?.description || ""}
              placeholder={t("builderMetaDescPlaceholder")}
              onChange={(e) => onUpdateSeo?.({ description: e.target.value })}
              className={DARK_INPUT_CLS}
            />
          </div>
        </ControlSection>

        <CustomCssControl
          value={globalStyles.customCss || ""}
          onChange={(val) => onUpdateGlobalStyles?.({ customCss: val })}
        />

        <ControlSection title={t("builderJsonExportImport")} icon="fa-solid fa-file-code" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={handleExportJson}
              className="border-[#353945]! bg-[#262932]! text-xs! font-semibold text-slate-200! hover:border-indigo-500! hover:bg-[#2d313d]!"
            >
              <i className="fa-solid fa-download text-xs" aria-hidden="true" />
              <span>{t("builderExportJson")}</span>
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="border-[#353945]! bg-[#262932]! text-xs! font-semibold text-slate-200! hover:border-indigo-500! hover:bg-[#2d313d]!"
            >
              <i className="fa-solid fa-upload text-xs" aria-hidden="true" />
              <span>{t("builderImportFile")}</span>
            </ActionButton>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <ActionButton
            variant="ghost"
            size="xs"
            onClick={() => setShowImportBox((prev) => !prev)}
            className="h-auto! border-0! px-1! py-0.5! text-xs! text-indigo-400! hover:bg-transparent! hover:underline"
          >
            {showImportBox ? t("builderHideJsonPaste") : t("builderPasteJsonDirectly")}
          </ActionButton>

          {showImportBox && (
            <div className="space-y-2">
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"sections": [...]}'
                className="w-full rounded border border-[#353945] bg-[#12141a] p-2 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              />
              <ActionButton
                variant="primary"
                size="sm"
                onClick={() => applyImportedJson(importText)}
                className="w-full border-indigo-600! bg-indigo-600! font-semibold text-white! hover:border-indigo-500! hover:bg-indigo-500!"
              >
                {t("builderApplyImportedJson")}
              </ActionButton>
            </div>
          )}
        </ControlSection>
      </div>
    </div>
  );
}

export default GlobalSettingsPanel;
