import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import * as shapeDividersModule from "../core/shapeDividers";

const FONT_FAMILIES = [
  { value: "", labelKey: "builderDefaultGlobal" },
  { value: "Google Sans Flex", label: "Google Sans Flex" },
  { value: "Noto Sans Arabic", label: "Noto Sans Arabic" },
];

const SHADOW_PRESETS = {
  none: "none",
  sm: "0 1px 3px 0 rgba(15, 23, 42, 0.1), 0 1px 2px -1px rgba(15, 23, 42, 0.08)",
  md: "0 4px 12px -2px rgba(15, 23, 42, 0.12), 0 2px 6px -2px rgba(15, 23, 42, 0.08)",
  lg: "0 14px 28px -6px rgba(15, 23, 42, 0.16), 0 6px 12px -4px rgba(15, 23, 42, 0.1)",
  xl: "0 24px 48px -12px rgba(15, 23, 42, 0.22), 0 12px 24px -8px rgba(15, 23, 42, 0.12)",
};

const DARK_INPUT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none";

const DARK_SELECT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none";

function parseCssUnit(val, fallbackUnit = "px") {
  if (val === undefined || val === null || val === "") {
    return { num: "", unit: fallbackUnit };
  }
  const str = String(val).trim();
  const match = str.match(/^(-?\d*\.?\d+)\s*(px|rem|em|%|vh|vw)?$/i);
  if (!match) return { num: "", unit: fallbackUnit };
  return { num: match[1], unit: match[2] || fallbackUnit };
}

function getResponsiveValue(styles, key, device) {
  if (!styles) return undefined;
  if (device === "tablet" || device === "mobile") {
    const bp = styles[device];
    if (bp && bp[key] !== undefined) return bp[key];
  }
  return styles[key];
}

function buildResponsivePatch(styles, key, value, device) {
  if (!device || device === "desktop") {
    return { [key]: value };
  }
  const currentDeviceStyles = styles?.[device] || {};
  return {
    [device]: {
      ...currentDeviceStyles,
      [key]: value,
    },
  };
}

export function ControlSection({ title, icon, defaultOpen = true, children, rightSlot }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#2d313d]">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-start transition-colors hover:bg-[#2c303b]"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          {icon && <i className={`${icon} text-xs text-indigo-400`} />}
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {rightSlot}
          <IconButton
            size="sm"
            tone="neutral"
            onClick={() => setOpen((prev) => !prev)}
            className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#353945]! hover:text-slate-200!"
            aria-label={open ? t("builderCollapseSection") : t("builderExpandSection")}
            aria-expanded={open}
          >
            <i className={`fa-solid ${open ? "fa-chevron-up" : "fa-chevron-down"}`} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      {open && <div className="space-y-3 px-3.5 pb-3.5 pt-1">{children}</div>}
    </div>
  );
}

export function ResponsiveBreakpointToggle({ device = "desktop", onChange }) {
  const { t } = useTranslation();
  const options = [
    { id: "desktop", icon: "fa-desktop", label: t("builderDeviceDesktop") },
    { id: "tablet", icon: "fa-tablet-screen-button", label: t("builderDeviceTablet") },
    { id: "mobile", icon: "fa-mobile-screen-button", label: t("builderDeviceMobile") },
  ];

  return (
    <div
      role="group"
      aria-label={t("builderResponsiveBreakpoint")}
      className="inline-flex items-center gap-0.5 rounded border border-[#353945] bg-[#16181e] p-0.5"
      title={t("builderResponsiveBreakpoint")}
    >
      {options.map((opt) => {
        const active = device === opt.id;
        return (
          <IconButton
            key={opt.id}
            size="sm"
            tone={active ? "primary" : "neutral"}
            onClick={() => onChange?.(opt.id)}
            aria-label={opt.label}
            aria-pressed={active}
            className={`h-5! w-6! rounded-sm! text-xs! ${
              active
                ? "border-indigo-500! bg-indigo-600! text-white!"
                : "border-transparent! bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
            }`}
          >
            <i className={`fa-solid ${opt.icon}`} aria-hidden="true" />
          </IconButton>
        );
      })}
    </div>
  );
}

export function ColorPickerInput({ label, value = "", onChange, allowClear = true }) {
  const { t } = useTranslation();
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#1d4ed8";

  return (
    <div className="flex items-center justify-between gap-2">
      {label && <span className="text-xs font-medium text-slate-300">{label}</span>}
      <div className="flex items-center gap-1.5">
        <label className="relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded border border-[#353945] bg-[#16181e]">
          <span
            className="h-full w-full"
            style={{ backgroundColor: value || "transparent" }}
          />
          <input
            type="color"
            value={safeHex}
            onChange={(e) => onChange?.(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <input
          type="text"
          value={value}
          placeholder={t("builderAuto")}
          onChange={(e) => onChange?.(e.target.value)}
          className="w-20 rounded border border-[#353945] bg-[#16181e] px-1.5 py-1 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
        />
        {allowClear && value && (
          <IconButton
            size="sm"
            tone="neutral"
            onClick={() => onChange?.("")}
            aria-label={t("builderClearColorTarget", { target: label || t("builderColorLower") })}
            className="h-6! w-6! border-transparent! bg-transparent! text-slate-400! hover:bg-[#2e323d]! hover:text-slate-200!"
          >
            <i className="fa-solid fa-rotate-left text-xs" aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </div>
  );
}

export function BoxModelControl({
  label,
  prefix = "padding",
  styles = {},
  onChange,
  device = "desktop",
  onDeviceChange,
}) {
  const { t } = useTranslation();
  const resolvedLabel = label || t("builderPadding");
  const sides = [
    { key: `${prefix}Top`, short: t("builderSideTop") },
    { key: `${prefix}Right`, short: t("builderSideRight") },
    { key: `${prefix}Bottom`, short: t("builderSideBottom") },
    { key: `${prefix}Left`, short: t("builderSideLeft") },
  ];

  const firstParsed = parseCssUnit(getResponsiveValue(styles, sides[0].key, device));
  const [unit, setUnit] = useState(firstParsed.unit || "px");
  const [linked, setLinked] = useState(() => {
    const vals = sides.map((s) => parseCssUnit(getResponsiveValue(styles, s.key, device)).num);
    return vals[0] !== "" && vals.every((v) => v === vals[0]);
  });

  const handleSideChange = (sideKey, rawNum) => {
    const formatted = rawNum === "" ? "" : `${rawNum}${unit}`;
    if (linked) {
      if (!device || device === "desktop") {
        const patch = {};
        sides.forEach((s) => {
          patch[s.key] = formatted;
        });
        onChange?.(patch);
      } else {
        const nextDevice = { ...(styles?.[device] || {}) };
        sides.forEach((s) => {
          nextDevice[s.key] = formatted;
        });
        onChange?.({ [device]: nextDevice });
      }
      return;
    }

    onChange?.(buildResponsivePatch(styles, sideKey, formatted, device));
  };

  const handleUnitChange = (nextUnit) => {
    setUnit(nextUnit);
    if (!device || device === "desktop") {
      const patch = {};
      sides.forEach((s) => {
        const { num } = parseCssUnit(getResponsiveValue(styles, s.key, device));
        if (num !== "") {
          patch[s.key] = `${num}${nextUnit}`;
        }
      });
      if (Object.keys(patch).length > 0) onChange?.(patch);
    } else {
      const nextDevice = { ...(styles?.[device] || {}) };
      let changed = false;
      sides.forEach((s) => {
        const { num } = parseCssUnit(getResponsiveValue(styles, s.key, device));
        if (num !== "") {
          nextDevice[s.key] = `${num}${nextUnit}`;
          changed = true;
        }
      });
      if (changed) {
        onChange?.({ [device]: nextDevice });
      }
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-300">{resolvedLabel}</span>
          {onDeviceChange && (
            <ResponsiveBreakpointToggle device={device} onChange={onDeviceChange} />
          )}
        </div>
        <div className="flex items-center gap-1">
          {["px", "rem", "%"].map((u) => {
            const active = unit === u;
            return (
              <ActionButton
                key={u}
                size="xs"
                variant={active ? "primary" : "secondary"}
                aria-pressed={active}
                onClick={() => handleUnitChange(u)}
                className={`h-5! px-1.5! text-xs! ${
                  active
                    ? "border-indigo-500! bg-indigo-600! text-white!"
                    : "border-[#353945]! bg-[#16181e]! text-slate-400! hover:text-slate-200!"
                }`}
              >
                {u}
              </ActionButton>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1">
        {sides.map((side) => {
          const parsed = parseCssUnit(getResponsiveValue(styles, side.key, device), unit);
          return (
            <div key={side.key} className="space-y-1 text-center">
              <input
                type="number"
                value={parsed.num}
                placeholder="0"
                aria-label={`${resolvedLabel} ${side.short}`}
                onChange={(e) => handleSideChange(side.key, e.target.value)}
                className="w-full rounded border border-[#353945] bg-[#16181e] px-1 py-1 text-center text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              <span className="block text-xs font-medium text-slate-400">
                {side.short}
              </span>
            </div>
          );
        })}
        <div className="space-y-1 text-center">
          <IconButton
            size="sm"
            tone={linked ? "primary" : "neutral"}
            onClick={() => setLinked((prev) => !prev)}
            aria-label={linked ? t("builderUnlinkSides") : t("builderLinkAllSides")}
            aria-pressed={linked}
            className={`h-[26px]! w-full! text-xs! ${
              linked
                ? "border-indigo-500! bg-indigo-600/20! text-indigo-300!"
                : "border-[#353945]! bg-[#16181e]! text-slate-400! hover:text-slate-200!"
            }`}
          >
            <i className={`fa-solid ${linked ? "fa-link" : "fa-link-slash"}`} aria-hidden="true" />
          </IconButton>
          <span className="block text-xs font-medium text-slate-400">{t("builderLink")}</span>
        </div>
      </div>
    </div>
  );
}

export function TypographyControl({
  styles = {},
  onChange,
  device = "desktop",
  onDeviceChange,
}) {
  const { t } = useTranslation();
  const fontSizeParsed = parseCssUnit(getResponsiveValue(styles, "fontSize", device), "px");
  const letterSpacingParsed = parseCssUnit(
    getResponsiveValue(styles, "letterSpacing", device),
    "px"
  );
  const textAlign = getResponsiveValue(styles, "textAlign", device) || "";

  const updateStyle = (key, val) => {
    onChange?.(buildResponsivePatch(styles, key, val, device));
  };

  return (
    <ControlSection
      title={t("builderTypography")}
      icon="fa-solid fa-font"
      rightSlot={
        onDeviceChange ? (
          <ResponsiveBreakpointToggle device={device} onChange={onDeviceChange} />
        ) : null
      }
    >
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-300">{t("builderFontFamily")}</label>
        <select
          value={styles.fontFamily || ""}
          onChange={(e) => onChange?.({ fontFamily: e.target.value })}
          className={DARK_SELECT_CLS}
        >
          {FONT_FAMILIES.map((f) => {
            const fLabel = f.labelKey ? t(f.labelKey) : f.label;
            return (
              <option key={f.value || "default"} value={f.value}>
                {fLabel}
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderSize")}</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={fontSizeParsed.num}
              placeholder="16"
              onChange={(e) =>
                updateStyle(
                  "fontSize",
                  e.target.value === "" ? "" : `${e.target.value}${fontSizeParsed.unit}`
                )
              }
              className={DARK_INPUT_CLS}
            />
            <select
              value={fontSizeParsed.unit}
              onChange={(e) =>
                fontSizeParsed.num !== "" &&
                updateStyle("fontSize", `${fontSizeParsed.num}${e.target.value}`)
              }
              className="rounded border border-[#353945] bg-[#16181e] px-1 py-1.5 text-xs text-slate-300"
            >
              <option value="px">px</option>
              <option value="rem">rem</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderWeight")}</label>
          <select
            value={styles.fontWeight || ""}
            onChange={(e) => onChange?.({ fontWeight: e.target.value })}
            className={DARK_SELECT_CLS}
          >
            <option value="">{t("builderDefault")}</option>
            <option value="300">{t("builderWeight300")}</option>
            <option value="400">{t("builderWeight400")}</option>
            <option value="500">{t("builderWeight500")}</option>
            <option value="600">{t("builderWeight600")}</option>
            <option value="700">{t("builderWeight700")}</option>
            <option value="800">{t("builderWeight800")}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderLineHeight")}</label>
          <input
            type="text"
            value={styles.lineHeight || ""}
            placeholder="1.5"
            onChange={(e) => onChange?.({ lineHeight: e.target.value })}
            className={DARK_INPUT_CLS}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderLetterSpacing")}</label>
          <input
            type="number"
            step="0.5"
            value={letterSpacingParsed.num}
            placeholder="0"
            onChange={(e) =>
              updateStyle(
                "letterSpacing",
                e.target.value === "" ? "" : `${e.target.value}px`
              )
            }
            className={DARK_INPUT_CLS}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderAlignment")}</label>
          <div className="grid grid-cols-4 gap-1">
            {[
              { id: "left", icon: "fa-align-left" },
              { id: "center", icon: "fa-align-center" },
              { id: "right", icon: "fa-align-right" },
              { id: "justify", icon: "fa-align-justify" },
            ].map((a) => {
              const active = textAlign === a.id;
              const alignLabel = t(`builderAlign_${a.id}`);
              return (
                <IconButton
                  key={a.id}
                  size="sm"
                  tone={active ? "primary" : "neutral"}
                  aria-label={alignLabel}
                  aria-pressed={active}
                  onClick={() => updateStyle("textAlign", active ? "" : a.id)}
                  className={`h-7! w-full! text-xs! ${
                    active
                      ? "border-indigo-500! bg-indigo-600/20! text-indigo-300!"
                      : "border-[#353945]! bg-[#16181e]! text-slate-400! hover:text-slate-200!"
                  }`}
                >
                  <i className={`fa-solid ${a.icon}`} aria-hidden="true" />
                </IconButton>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderTransform")}</label>
          <select
            value={styles.textTransform || ""}
            onChange={(e) => onChange?.({ textTransform: e.target.value })}
            className={DARK_SELECT_CLS}
          >
            <option value="">{t("builderDefault")}</option>
            <option value="none">{t("builderNone")}</option>
            <option value="uppercase">{t("builderTransformUppercase")}</option>
            <option value="lowercase">{t("builderTransformLowercase")}</option>
            <option value="capitalize">{t("builderTransformCapitalize")}</option>
          </select>
        </div>
      </div>

      <ColorPickerInput
        label={t("builderTextColor")}
        value={styles.textColor || styles.color || ""}
        onChange={(val) => onChange?.({ textColor: val, color: val })}
      />
    </ControlSection>
  );
}

export function BackgroundControl({ styles = {}, onChange }) {
  const { t } = useTranslation();
  const isGradient =
    styles.backgroundType === "gradient" ||
    (typeof styles.background === "string" && styles.background.includes("gradient"));

  const [mode, setMode] = useState(isGradient ? "gradient" : "classic");

  useEffect(() => {
    setMode(isGradient ? "gradient" : "classic");
  }, [isGradient]);

  const gradStart = styles.gradientStart || "#1d4ed8";
  const gradEnd = styles.gradientEnd || "#7c3aed";
  const gradAngle = Number(styles.gradientAngle ?? 135);

  const applyGradient = (start, end, angle) => {
    onChange?.({
      backgroundType: "gradient",
      gradientStart: start,
      gradientEnd: end,
      gradientAngle: angle,
      background: `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`,
    });
  };

  return (
    <ControlSection title={t("builderBackground")} icon="fa-solid fa-fill-drip">
      <div className="grid grid-cols-2 gap-1 rounded border border-[#353945] bg-[#16181e] p-0.5">
        <ActionButton
          variant={mode === "classic" ? "primary" : "ghost"}
          size="xs"
          aria-pressed={mode === "classic"}
          onClick={() => {
            setMode("classic");
            onChange?.({ backgroundType: "classic", background: "" });
          }}
          className={`h-6! rounded! border-0! text-xs! ${
            mode === "classic"
              ? "bg-indigo-600! text-white!"
              : "bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
          }`}
        >
          {t("builderBgClassic")}
        </ActionButton>
        <ActionButton
          variant={mode === "gradient" ? "primary" : "ghost"}
          size="xs"
          aria-pressed={mode === "gradient"}
          onClick={() => {
            setMode("gradient");
            applyGradient(gradStart, gradEnd, gradAngle);
          }}
          className={`h-6! rounded! border-0! text-xs! ${
            mode === "gradient"
              ? "bg-indigo-600! text-white!"
              : "bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
          }`}
        >
          {t("builderBgGradient")}
        </ActionButton>
      </div>

      {mode === "classic" ? (
        <div className="space-y-2.5">
          <ColorPickerInput
            label={t("builderColor")}
            value={styles.backgroundColor || ""}
            onChange={(val) => onChange?.({ backgroundColor: val, background: "" })}
          />
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {t("builderBgImageUrl")}
            </label>
            <input
              type="text"
              value={styles.backgroundImage || ""}
              placeholder="https://..."
              onChange={(e) => onChange?.({ backgroundImage: e.target.value })}
              className={DARK_INPUT_CLS}
            />
          </div>
          {styles.backgroundImage && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">{t("builderSize")}</label>
                <select
                  value={styles.backgroundSize || "cover"}
                  onChange={(e) => onChange?.({ backgroundSize: e.target.value })}
                  className={DARK_SELECT_CLS}
                >
                  <option value="cover">{t("builderBgCover")}</option>
                  <option value="contain">{t("builderBgContain")}</option>
                  <option value="auto">{t("builderBgAuto")}</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">{t("builderPosition")}</label>
                <select
                  value={styles.backgroundPosition || "center center"}
                  onChange={(e) => onChange?.({ backgroundPosition: e.target.value })}
                  className={DARK_SELECT_CLS}
                >
                  <option value="center center">{t("builderCenter")}</option>
                  <option value="top center">{t("builderSideTop")}</option>
                  <option value="bottom center">{t("builderSideBottom")}</option>
                </select>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div
            className="h-8 w-full rounded border border-[#353945]"
            style={{
              background:
                styles.background ||
                `linear-gradient(${gradAngle}deg, ${gradStart} 0%, ${gradEnd} 100%)`,
            }}
          />
          <ColorPickerInput
            label={t("builderFirstColor")}
            value={gradStart}
            allowClear={false}
            onChange={(val) => applyGradient(val || "#1d4ed8", gradEnd, gradAngle)}
          />
          <ColorPickerInput
            label={t("builderSecondColor")}
            value={gradEnd}
            allowClear={false}
            onChange={(val) => applyGradient(gradStart, val || "#7c3aed", gradAngle)}
          />
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t("builderAngle")}</span>
              <span className="font-mono text-slate-400">{gradAngle}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={gradAngle}
              onChange={(e) => applyGradient(gradStart, gradEnd, Number(e.target.value))}
              className="w-full accent-indigo-500"
            />
          </div>
        </div>
      )}

      <div className="mt-2 space-y-2 border-t border-[#2d313d] pt-2.5">
        <span className="block text-xs font-semibold text-slate-400">
          {t("builderBgOverlay")}
        </span>
        <ColorPickerInput
          label={t("builderOverlayColor")}
          value={styles.overlayColor || ""}
          onChange={(val) => onChange?.({ overlayColor: val })}
        />
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">{t("builderOverlayOpacity")}</span>
            <span className="font-mono text-slate-400">
              {Number(styles.overlayOpacity ?? 0.4).toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={styles.overlayOpacity ?? 0.4}
            onChange={(e) => onChange?.({ overlayOpacity: Number(e.target.value) })}
            className="w-full accent-indigo-500"
          />
        </div>
      </div>
    </ControlSection>
  );
}

export function BorderShadowControl({ styles = {}, onChange }) {
  const { t } = useTranslation();
  const derivedShadowMode = styles.shadowPreset
    ? styles.shadowPreset
    : styles.shadow && SHADOW_PRESETS[styles.shadow]
      ? styles.shadow
      : styles.boxShadow
        ? "custom"
        : "none";

  const [radiusLinked, setRadiusLinked] = useState(() => {
    const vals = [
      styles.borderTopLeftRadius,
      styles.borderTopRightRadius,
      styles.borderBottomRightRadius,
      styles.borderBottomLeftRadius,
    ];
    if (vals.every((v) => v === undefined || v === "")) return true;
    return vals.every((v) => v === vals[0]);
  });
  const [shadowMode, setShadowMode] = useState(derivedShadowMode);

  useEffect(() => {
    setShadowMode(derivedShadowMode);
  }, [derivedShadowMode]);

  const [customShadow, setCustomShadow] = useState({
    x: 0,
    y: 10,
    blur: 25,
    spread: -5,
    color: "rgba(15, 23, 42, 0.2)",
  });

  const radiusCorners = [
    { key: "borderTopLeftRadius", short: t("builderCornerTL") },
    { key: "borderTopRightRadius", short: t("builderCornerTR") },
    { key: "borderBottomRightRadius", short: t("builderCornerBR") },
    { key: "borderBottomLeftRadius", short: t("builderCornerBL") },
  ];

  const handleRadiusChange = (cornerKey, rawVal) => {
    const formatted = rawVal === "" ? "" : `${rawVal}px`;
    if (radiusLinked) {
      onChange?.({
        borderRadius: formatted,
        borderTopLeftRadius: formatted,
        borderTopRightRadius: formatted,
        borderBottomRightRadius: formatted,
        borderBottomLeftRadius: formatted,
      });
    } else {
      onChange?.({ [cornerKey]: formatted, borderRadius: "" });
    }
  };

  const applyShadowPreset = (preset) => {
    setShadowMode(preset);
    if (preset === "custom") {
      const css = `${customShadow.x}px ${customShadow.y}px ${customShadow.blur}px ${customShadow.spread}px ${customShadow.color}`;
      onChange?.({ shadowPreset: "custom", shadow: "", boxShadow: css });
    } else {
      onChange?.({
        shadowPreset: preset,
        shadow: preset === "none" ? "" : preset,
        boxShadow: preset === "none" ? "" : SHADOW_PRESETS[preset],
      });
    }
  };

  const updateCustomShadow = (field, value) => {
    const next = { ...customShadow, [field]: value };
    setCustomShadow(next);
    onChange?.({
      shadowPreset: "custom",
      boxShadow: `${next.x}px ${next.y}px ${next.blur}px ${next.spread}px ${next.color}`,
    });
  };

  const borderWidthNum = parseCssUnit(styles.borderWidth, "px").num;

  return (
    <ControlSection title={t("builderBorderShadow")} icon="fa-regular fa-square">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderBorderType")}</label>
          <select
            value={styles.borderStyle || "none"}
            onChange={(e) => onChange?.({ borderStyle: e.target.value })}
            className={DARK_SELECT_CLS}
          >
            <option value="none">{t("builderNone")}</option>
            <option value="solid">{t("builderBorderSolid")}</option>
            <option value="dashed">{t("builderBorderDashed")}</option>
            <option value="dotted">{t("builderBorderDotted")}</option>
            <option value="double">{t("builderBorderDouble")}</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-300">{t("builderWidthPx")}</label>
          <input
            type="number"
            min="0"
            value={borderWidthNum}
            placeholder="1"
            onChange={(e) =>
              onChange?.({
                borderWidth: e.target.value === "" ? "" : `${e.target.value}px`,
              })
            }
            className={DARK_INPUT_CLS}
          />
        </div>
      </div>

      {styles.borderStyle && styles.borderStyle !== "none" && (
        <ColorPickerInput
          label={t("builderBorderColor")}
          value={styles.borderColor || "#e2e8f0"}
          onChange={(val) => onChange?.({ borderColor: val })}
        />
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">{t("builderBorderRadiusPx")}</span>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {radiusCorners.map((c) => {
            const raw = styles[c.key] ?? styles.borderRadius ?? "";
            const { num } = parseCssUnit(raw, "px");
            return (
              <div key={c.key} className="space-y-1 text-center">
                <input
                  type="number"
                  min="0"
                  value={num}
                  placeholder="0"
                  onChange={(e) => handleRadiusChange(c.key, e.target.value)}
                  className="w-full rounded border border-[#353945] bg-[#16181e] px-1 py-1 text-center text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
                <span className="block text-xs text-slate-500">{c.short}</span>
              </div>
            );
          })}
          <div className="space-y-1 text-center">
            <IconButton
              size="sm"
              tone={radiusLinked ? "primary" : "neutral"}
              onClick={() => setRadiusLinked((prev) => !prev)}
              aria-label={radiusLinked ? t("builderUnlinkCorners") : t("builderLinkAllCorners")}
              aria-pressed={radiusLinked}
              className={`h-[26px]! w-full! text-xs! ${
                radiusLinked
                  ? "border-indigo-500! bg-indigo-600/20! text-indigo-300!"
                  : "border-[#353945]! bg-[#16181e]! text-slate-400! hover:text-slate-200!"
              }`}
            >
              <i className={`fa-solid ${radiusLinked ? "fa-link" : "fa-link-slash"}`} aria-hidden="true" />
            </IconButton>
            <span className="block text-xs text-slate-400">{t("builderLink")}</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-[#2d313d] pt-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">{t("builderBoxShadow")}</span>
          <select
            value={shadowMode}
            onChange={(e) => applyShadowPreset(e.target.value)}
            className="w-28 rounded border border-[#353945] bg-[#16181e] px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="none">{t("builderNone")}</option>
            <option value="sm">{t("builderShadowSm")}</option>
            <option value="md">{t("builderShadowMd")}</option>
            <option value="lg">{t("builderShadowLg")}</option>
            <option value="xl">{t("builderShadowXl")}</option>
            <option value="custom">{t("builderCustom")}</option>
          </select>
        </div>

        {shadowMode === "custom" && (
          <div className="space-y-2 rounded border border-[#353945] bg-[#16181e] p-2">
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { key: "x", label: "X" },
                { key: "y", label: "Y" },
                { key: "blur", label: t("builderShadowBlur") },
                { key: "spread", label: t("builderShadowSpread") },
              ].map((s) => (
                <div key={s.key} className="space-y-0.5 text-center">
                  <input
                    type="number"
                    value={customShadow[s.key]}
                    onChange={(e) => updateCustomShadow(s.key, Number(e.target.value))}
                    className="w-full rounded border border-[#2d313d] bg-[#1e2128] px-1 py-1 text-center text-xs text-slate-100"
                  />
                  <span className="block text-xs text-slate-500">{s.label}</span>
                </div>
              ))}
            </div>
            <input
              type="text"
              value={customShadow.color}
              onChange={(e) => updateCustomShadow("color", e.target.value)}
              placeholder="rgba(15, 23, 42, 0.2)"
              className={DARK_INPUT_CLS}
            />
          </div>
        )}
      </div>
    </ControlSection>
  );
}

export function ShapeDividerControl({ settings = {}, onChange }) {
  const { t } = useTranslation();
  const [position, setPosition] = useState("top");

  const availableShapes = useMemo(() => {
    const fromModule = shapeDividersModule.SHAPE_DIVIDERS || {};
    return Object.values(fromModule).map((s) => ({
      id: s.id,
      label: s.label || s.id,
    }));
  }, []);

  const dividerKey = position === "top" ? "shapeTop" : "shapeBottom";
  const currentDivider = settings[dividerKey] ||
    settings.shapeDividers?.[position] || {
      type: "none",
      color: "#ffffff",
      height: 64,
      flip: false,
      invert: false,
    };

  const activeType = currentDivider.type || currentDivider.shape || "none";

  const updateDivider = (patch) => {
    const nextDivider = {
      ...currentDivider,
      ...patch,
      type: patch.type ?? activeType,
    };
    onChange?.({
      [dividerKey]: nextDivider,
      shapeDividers: {
        ...(settings.shapeDividers || {}),
        [position]: nextDivider,
      },
    });
  };

  return (
    <ControlSection title={t("builderShapeDivider")} icon="fa-solid fa-wave-square" defaultOpen={false}>
      <div className="grid grid-cols-2 gap-1 rounded border border-[#353945] bg-[#16181e] p-0.5">
        {["top", "bottom"].map((pos) => {
          const active = position === pos;
          return (
            <ActionButton
              key={pos}
              variant={active ? "primary" : "ghost"}
              size="xs"
              aria-pressed={active}
              onClick={() => setPosition(pos)}
              className={`h-6! rounded! border-0! text-xs! capitalize ${
                active
                  ? "bg-indigo-600! text-white!"
                  : "bg-transparent! text-slate-400! hover:bg-[#262932]! hover:text-slate-200!"
              }`}
            >
              {pos === "top" ? t("builderSideTop") : t("builderSideBottom")}
            </ActionButton>
          );
        })}
      </div>

      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-300">{t("builderType")}</label>
        <select
          value={activeType}
          onChange={(e) => updateDivider({ type: e.target.value })}
          className={DARK_SELECT_CLS}
        >
          {availableShapes.map((sh) => (
            <option key={sh.id} value={sh.id}>
              {t(`builderShape_${sh.id}`, { defaultValue: sh.label })}
            </option>
          ))}
        </select>
      </div>

      {activeType && activeType !== "none" && (
        <div className="space-y-2.5">
          <ColorPickerInput
            label={t("builderColor")}
            value={currentDivider.color || "#ffffff"}
            allowClear={false}
            onChange={(val) => updateDivider({ color: val || "#ffffff" })}
          />

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{t("builderHeight")}</span>
              <span className="font-mono text-slate-400">
                {currentDivider.height ?? 60}px
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="240"
              value={currentDivider.height ?? 60}
              onChange={(e) => updateDivider({ height: Number(e.target.value) })}
              className="w-full accent-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">{t("builderFlipHorizontally")}</span>
            <input
              type="checkbox"
              checked={Boolean(currentDivider.flip)}
              onChange={(e) => updateDivider({ flip: e.target.checked })}
              className="h-3.5 w-3.5 accent-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-300">{t("builderInvertShape")}</span>
            <input
              type="checkbox"
              checked={Boolean(currentDivider.invert)}
              onChange={(e) => updateDivider({ invert: e.target.checked })}
              className="h-3.5 w-3.5 accent-indigo-500"
            />
          </div>
        </div>
      )}
    </ControlSection>
  );
}

export function RepeaterControl({
  label,
  items = [],
  itemFields = [],
  onChange,
  itemLabelKey = "title",
  defaultItem = {},
}) {
  const { t } = useTranslation();
  const resolvedLabel = label || t("builderItems");
  const safeItems = Array.isArray(items) ? items : [];
  const [expandedIndex, setExpandedIndex] = useState(0);

  const isStringArray =
    typeof defaultItem === "string" ||
    (safeItems.length > 0 && typeof safeItems[0] === "string") ||
    itemFields.length === 0;

  const handleAdd = () => {
    let nextItem;
    if (isStringArray) {
      nextItem = typeof defaultItem === "string" ? defaultItem : t("builderNewItem");
    } else {
      nextItem = { ...(typeof defaultItem === "object" ? defaultItem : {}) };
      itemFields.forEach((f) => {
        const fk = f.key || f.name;
        if (nextItem[fk] === undefined) {
          nextItem[fk] = f.defaultValue ?? "";
        }
      });
    }
    const next = [...safeItems, nextItem];
    onChange?.(next);
    setExpandedIndex(next.length - 1);
  };

  const handleRemove = (idx) => {
    const next = safeItems.filter((_, i) => i !== idx);
    onChange?.(next);
    if (expandedIndex === idx) setExpandedIndex(-1);
  };

  const handleMove = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= safeItems.length) return;
    const next = [...safeItems];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChange?.(next);
    setExpandedIndex(target);
  };

  const updateItemField = (idx, key, value) => {
    const next = safeItems.map((item, i) => {
      if (i !== idx) return item;
      if (isStringArray) return value;
      return { ...item, [key]: value };
    });
    onChange?.(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300">{resolvedLabel}</span>
        <ActionButton
          variant="secondary"
          size="xs"
          onClick={handleAdd}
          className="h-6! border-indigo-500/30! bg-indigo-600/20! px-2! text-xs! font-semibold text-indigo-300! hover:bg-indigo-600/30!"
        >
          <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
          <span>{t("builderAdd")}</span>
        </ActionButton>
      </div>

      {safeItems.length === 0 ? (
        <p className="rounded border border-dashed border-[#353945] px-3 py-2 text-center text-xs text-slate-400">
          {t("builderNoItemsClickAdd")}
        </p>
      ) : (
        <div className="space-y-1.5">
          {safeItems.map((item, idx) => {
            const isOpen = expandedIndex === idx;
            const summary = isStringArray
              ? item || t("builderItemIndex", { index: idx + 1 })
              : item?.[itemLabelKey] ||
                item?.question ||
                item?.label ||
                item?.name ||
                item?.platform ||
                t("builderItemIndex", { index: idx + 1 });

            return (
              <div
                key={idx}
                className="overflow-hidden rounded border border-[#353945] bg-[#16181e]"
              >
                <div className="flex items-center justify-between gap-1 px-2.5 py-1.5">
                  <ActionButton
                    variant="ghost"
                    size="xs"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedIndex(isOpen ? -1 : idx)}
                    className="h-auto! min-w-0 flex-1 justify-start! gap-2 truncate border-0! bg-transparent! px-1! py-0.5! text-start text-xs! font-medium text-slate-200! hover:bg-transparent! hover:text-white!"
                  >
                    <i
                      className={`fa-solid text-xs text-slate-400 ${
                        isOpen ? "fa-chevron-down" : "fa-chevron-right rtl:rotate-180"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{summary}</span>
                  </ActionButton>
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      size="sm"
                      tone="neutral"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#262932]! hover:text-slate-200! disabled:opacity-30!"
                      aria-label={t("builderMoveUp")}
                    >
                      <i className="fa-solid fa-arrow-up" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="sm"
                      tone="neutral"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === safeItems.length - 1}
                      className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-slate-400! hover:bg-[#262932]! hover:text-slate-200! disabled:opacity-30!"
                      aria-label={t("builderMoveDown")}
                    >
                      <i className="fa-solid fa-arrow-down" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      size="sm"
                      tone="danger"
                      onClick={() => handleRemove(idx)}
                      className="h-5! w-5! border-transparent! bg-transparent! text-xs! text-rose-400! hover:bg-rose-500/10! hover:text-rose-300!"
                      aria-label={t("builderRemoveItem")}
                    >
                      <i className="fa-solid fa-trash" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-2 border-t border-[#2d313d] bg-[#1b1e25] p-2.5">
                    {isStringArray ? (
                      <input
                        type="text"
                        value={item || ""}
                        onChange={(e) => updateItemField(idx, null, e.target.value)}
                        className={DARK_INPUT_CLS}
                      />
                    ) : (
                      itemFields.map((field) => {
                        const fieldKey = field.key || field.name;
                        const val = item?.[fieldKey] ?? "";
                        return (
                          <div key={fieldKey} className="space-y-1">
                            <label className="block text-xs font-medium text-slate-400">
                              {field.label || fieldKey}
                            </label>
                            {field.type === "textarea" ? (
                              <textarea
                                rows={2}
                                value={val}
                                onChange={(e) =>
                                  updateItemField(idx, fieldKey, e.target.value)
                                }
                                className={DARK_INPUT_CLS}
                              />
                            ) : field.type === "select" ? (
                              <select
                                value={val}
                                onChange={(e) =>
                                  updateItemField(idx, fieldKey, e.target.value)
                                }
                                className={DARK_SELECT_CLS}
                              >
                                {(field.options || []).map((opt) => {
                                  const optVal = typeof opt === "object" ? opt.value : opt;
                                  const optLbl = typeof opt === "object" ? opt.label : opt;
                                  return (
                                    <option key={optVal} value={optVal}>
                                      {optLbl}
                                    </option>
                                  );
                                })}
                              </select>
                            ) : (
                              <input
                                type={field.type === "number" ? "number" : "text"}
                                value={val}
                                placeholder={field.placeholder || ""}
                                onChange={(e) =>
                                  updateItemField(
                                    idx,
                                    fieldKey,
                                    field.type === "number"
                                      ? Number(e.target.value)
                                      : e.target.value
                                  )
                                }
                                className={DARK_INPUT_CLS}
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CustomCssControl({ value = "", onChange }) {
  const { t } = useTranslation();
  const appendSnippet = (snippet) => {
    const next = value ? `${value.trim()}\n\n${snippet}` : snippet;
    onChange?.(next);
  };

  return (
    <ControlSection title={t("builderCustomCss")} icon="fa-solid fa-code" defaultOpen={false}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-xs text-slate-400">
          {t("builderCustomCssHintPrefix")}{" "}
          <code className="rounded bg-[#16181e] px-1 text-indigo-300">selector</code>{" "}
          {t("builderCustomCssHintSuffix")}
        </span>
        <ActionButton
          variant="secondary"
          size="xs"
          onClick={() => appendSnippet("selector {\n  \n}")}
          className="h-5! border-[#353945]! bg-[#16181e]! px-1.5! text-xs! text-indigo-300! hover:bg-[#2c303b]!"
        >
          + selector
        </ActionButton>
      </div>
      <textarea
        rows={6}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        spellCheck={false}
        placeholder={"selector {\n  border-radius: 16px;\n}"}
        className="w-full rounded border border-[#353945] bg-[#12141a] p-2.5 font-mono text-xs leading-relaxed text-emerald-300 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
      />
    </ControlSection>
  );
}

export default {
  ControlSection,
  ResponsiveBreakpointToggle,
  ColorPickerInput,
  BoxModelControl,
  TypographyControl,
  BackgroundControl,
  BorderShadowControl,
  ShapeDividerControl,
  RepeaterControl,
  CustomCssControl,
};
