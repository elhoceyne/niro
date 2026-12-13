import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Download, X } from "lucide-react";

export const NIRO_SLOGAN = {
  en: "Every branch. One campus.",
  ar: "كل الأقسام. منظومة واحدة.",
  subEn: "The operating system for multi-department education.",
  subAr: "نظام التشغيل الموحّد للمجمعات التعليمية متعددة الأقسام.",
};

/**
 * Architectural Niro geometric icon:
 * Two ascending campus pillars united by a precision diagonal bridge forming an unmistakable "N",
 * topped by a chamfered keystone representing multi-department academic unity.
 * 100% pure SVG paths — zero font dependencies.
 */
export function NiroIcon({
  size = 32,
  variant = "primary",
  className = "",
}) {
  if (variant === "tile") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="Niro App Icon"
      >
        <defs>
          <linearGradient id="niroTileBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E40AF" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="11" fill="url(#niroTileBg)" />
        <rect
          x="0.75"
          y="0.75"
          width="46.5"
          height="46.5"
          rx="10.25"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="1.5"
        />
        <path
          d="M12 35V14.5C12 13.1193 13.1193 12 14.5 12H18.5L29.5 28.2V13H35.5V33.5C35.5 34.8807 34.3807 36 33 36H29L18 19.8V35H12Z"
          fill="#FFFFFF"
        />
        <path d="M29.5 12H35.5V16.8L29.5 12Z" fill="#60A5FA" />
        <path d="M12 31.2V36H18L12 31.2Z" fill="#60A5FA" fillOpacity="0.7" />
      </svg>
    );
  }

  const pillarColor =
    variant === "mono-light"
      ? "#FFFFFF"
      : variant === "mono-dark"
        ? "#0F172A"
        : "currentColor";
  const bridgeColor =
    variant === "mono-light"
      ? "#FFFFFF"
      : variant === "mono-dark"
        ? "#0F172A"
        : "#1D4ED8";
  const keystoneColor =
    variant === "mono-light"
      ? "#CBD5E1"
      : variant === "mono-dark"
        ? "#475569"
        : "#3B82F6";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Niro Mark"
    >
      <path d="M6 34V8.5C6 7.11929 7.11929 6 8.5 6H12.5V34H6Z" fill={pillarColor} />
      <path d="M27.5 6H34V31.5C34 32.8807 32.8807 34 31.5 34H27.5V6Z" fill={pillarColor} />
      <path d="M12.5 6L27.5 27.2V34H24.2L9.2 12.8V6H12.5Z" fill={bridgeColor} />
      <path d="M27.5 6H34V12.2L27.5 6Z" fill={keystoneColor} />
    </svg>
  );
}

/**
 * Custom 100% Pure-Path Geometric Wordmark: "NIRO." (ALL CAPS)
 * Constructed entirely from precision vector <path> letterforms (ZERO <text> / ZERO fonts).
 */
export function NiroWordmark({
  height = 28,
  variant = "primary",
  className = "",
}) {
  const width = Math.round((height / 40) * 140);
  const ink =
    variant === "mono-light"
      ? "#FFFFFF"
      : variant === "mono-dark"
        ? "#0F172A"
        : "currentColor";
  const cobalt =
    variant === "mono-light"
      ? "#FFFFFF"
      : variant === "mono-dark"
        ? "#0F172A"
        : "#1D4ED8";
  const facet =
    variant === "mono-light"
      ? "#CBD5E1"
      : variant === "mono-dark"
        ? "#475569"
        : "#3B82F6";

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 140 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="NIRO."
    >
      {/* N */}
      <path d="M4 34V8.5C4 7.11929 5.11929 6 6.5 6H10.5V34H4Z" fill={ink} />
      <path d="M25.5 6H32V31.5C32 32.8807 30.8807 34 29.5 34H25.5V6Z" fill={ink} />
      <path d="M10.5 6L25.5 27.2V34H22.2L7.2 12.8V6H10.5Z" fill={cobalt} />
      <path d="M25.5 6H32V12.2L25.5 6Z" fill={facet} />

      {/* I */}
      <path
        d="M41 34V8.5C41 7.11929 42.1193 6 43.5 6H47.5V31.5C47.5 32.8807 46.3807 34 45 34H41Z"
        fill={ink}
      />

      {/* R */}
      <path d="M56.5 34V8.5C56.5 7.11929 57.6193 6 59 6H63V34H56.5Z" fill={ink} />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M62.5 6H78L84 12V18L78 24H62.5V6ZM63 11.5V18.5H75L77.5 16V14L75 11.5H63Z"
        fill={ink}
      />
      <path d="M69.5 22.5H77L84.5 34H77L69.5 22.5Z" fill={ink} />

      {/* O */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M100.5 6H116.5L124.5 14V26L116.5 34H100.5L92.5 26V14L100.5 6ZM103 12L99 16V24L103 28H114L118 24V16L114 12H103Z"
        fill={ink}
      />

      {/* . */}
      <path d="M129.5 27H136.5V34H129.5V27Z" fill={cobalt} />
      <path d="M132.5 27H136.5V31L132.5 27Z" fill={facet} />
    </svg>
  );
}

export function NiroBrandLogo({
  size = "md",
  variant = "primary",
  showIcon = false,
  className = "",
}) {
  const iconPx = size === "sm" ? 24 : size === "lg" ? 38 : 28;
  const wordmarkH = size === "sm" ? 26 : size === "lg" ? 38 : 30;
  const wordmarkVariant = variant === "tile" ? "primary" : variant;

  return (
    <span
      dir="ltr"
      className={`inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap select-none ${className}`}
    >
      {showIcon ? <NiroIcon size={iconPx} variant={variant} className="shrink-0" /> : null}
      <NiroWordmark height={wordmarkH} variant={wordmarkVariant} className="shrink-0" />
    </span>
  );
}

function getDownloadableSvg(asset) {
  if (asset === "wordmark") {
    return `<svg width="560" height="160" viewBox="0 0 140 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 34V8.5C4 7.11929 5.11929 6 6.5 6H10.5V34H4Z" fill="#0F172A"/>
  <path d="M25.5 6H32V31.5C32 32.8807 30.8807 34 29.5 34H25.5V6Z" fill="#0F172A"/>
  <path d="M10.5 6L25.5 27.2V34H22.2L7.2 12.8V6H10.5Z" fill="#1D4ED8"/>
  <path d="M25.5 6H32V12.2L25.5 6Z" fill="#3B82F6"/>
  <path d="M41 34V8.5C41 7.11929 42.1193 6 43.5 6H47.5V31.5C47.5 32.8807 46.3807 34 45 34H41Z" fill="#0F172A"/>
  <path d="M56.5 34V8.5C56.5 7.11929 57.6193 6 59 6H63V34H56.5Z" fill="#0F172A"/>
  <path fill-rule="evenodd" clip-rule="evenodd" d="M62.5 6H78L84 12V18L78 24H62.5V6ZM63 11.5V18.5H75L77.5 16V14L75 11.5H63Z" fill="#0F172A"/>
  <path d="M69.5 22.5H77L84.5 34H77L69.5 22.5Z" fill="#0F172A"/>
  <path fill-rule="evenodd" clip-rule="evenodd" d="M100.5 6H116.5L124.5 14V26L116.5 34H100.5L92.5 26V14L100.5 6ZM103 12L99 16V24L103 28H114L118 24V16L114 12H103Z" fill="#0F172A"/>
  <path d="M129.5 27H136.5V34H129.5V27Z" fill="#1D4ED8"/>
  <path d="M132.5 27H136.5V31L132.5 27Z" fill="#3B82F6"/>
</svg>`;
  }

  if (asset === "icon") {
    return `<svg width="256" height="256" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M6 34V8.5C6 7.11929 7.11929 6 8.5 6H12.5V34H6Z" fill="#0F172A"/>
  <path d="M27.5 6H34V31.5C34 32.8807 32.8807 34 31.5 34H27.5V6Z" fill="#0F172A"/>
  <path d="M12.5 6L27.5 27.2V34H24.2L9.2 12.8V6H12.5Z" fill="#1D4ED8"/>
  <path d="M27.5 6H34V12.2L27.5 6Z" fill="#3B82F6"/>
</svg>`;
  }

  if (asset === "tile") {
    return `<svg width="512" height="512" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="niroTileBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E40AF"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="48" height="48" rx="11" fill="url(#niroTileBg)"/>
  <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="10.25" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5"/>
  <path d="M12 35V14.5C12 13.1193 13.1193 12 14.5 12H18.5L29.5 28.2V13H35.5V33.5C35.5 34.8807 34.3807 36 33 36H29L18 19.8V35H12Z" fill="#FFFFFF"/>
  <path d="M29.5 12H35.5V16.8L29.5 12Z" fill="#60A5FA"/>
  <path d="M12 31.2V36H18L12 31.2Z" fill="#60A5FA" fill-opacity="0.7"/>
</svg>`;
  }

  return `<svg width="588" height="144" viewBox="0 0 196 48" fill="none" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(2, 4)">
    <path d="M6 34V8.5C6 7.11929 7.11929 6 8.5 6H12.5V34H6Z" fill="#0F172A"/>
    <path d="M27.5 6H34V31.5C34 32.8807 32.8807 34 31.5 34H27.5V6Z" fill="#0F172A"/>
    <path d="M12.5 6L27.5 27.2V34H24.2L9.2 12.8V6H12.5Z" fill="#1D4ED8"/>
    <path d="M27.5 6H34V12.2L27.5 6Z" fill="#3B82F6"/>
  </g>
  <g transform="translate(52, 4)">
    <path d="M4 34V8.5C4 7.11929 5.11929 6 6.5 6H10.5V34H4Z" fill="#0F172A"/>
    <path d="M25.5 6H32V31.5C32 32.8807 30.8807 34 29.5 34H25.5V6Z" fill="#0F172A"/>
    <path d="M10.5 6L25.5 27.2V34H22.2L7.2 12.8V6H10.5Z" fill="#1D4ED8"/>
    <path d="M25.5 6H32V12.2L25.5 6Z" fill="#3B82F6"/>
    <path d="M41 34V8.5C41 7.11929 42.1193 6 43.5 6H47.5V31.5C47.5 32.8807 46.3807 34 45 34H41Z" fill="#0F172A"/>
    <path d="M56.5 34V8.5C56.5 7.11929 57.6193 6 59 6H63V34H56.5Z" fill="#0F172A"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M62.5 6H78L84 12V18L78 24H62.5V6ZM63 11.5V18.5H75L77.5 16V14L75 11.5H63Z" fill="#0F172A"/>
    <path d="M69.5 22.5H77L84.5 34H77L69.5 22.5Z" fill="#0F172A"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M100.5 6H116.5L124.5 14V26L116.5 34H100.5L92.5 26V14L100.5 6ZM103 12L99 16V24L103 28H114L118 24V16L114 12H103Z" fill="#0F172A"/>
    <path d="M129.5 27H136.5V34H129.5V27Z" fill="#1D4ED8"/>
    <path d="M132.5 27H136.5V31L132.5 27Z" fill="#3B82F6"/>
  </g>
</svg>`;
}

export function BrandKitModal({ open, onClose }) {
  const { t } = useTranslation();
  const [copiedKey, setCopiedKey] = useState(null);

  if (!open) return null;

  const copySvg = async (key) => {
    try {
      await navigator.clipboard.writeText(getDownloadableSvg(key));
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const downloadSvg = (key, filename) => {
    const svg = getDownloadableSvg(key);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t("brandKitTitle")}
      onClick={(e) => {
        if (e.currentTarget === e.target) onClose?.();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-2xl">
        <div className="flex items-center justify-between border-b border-border bg-canvas/80 px-6 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-foreground">
              {t("brandKitTitle")}
            </h2>
            <p className="text-xs text-muted">{t("brandKitSubtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="rounded-md p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-6">
          {/* Hero Pure-SVG Wordmark + Bilingual Slogan Banner */}
          <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-canvas/70 p-6 sm:flex-row sm:items-center">
            <div className="space-y-2.5">
              <div dir="ltr" className="text-foreground">
                <NiroWordmark height={44} variant="primary" />
              </div>
              <div className="text-sm font-semibold text-primary">
                {NIRO_SLOGAN.en}
              </div>
              <div className="text-xs text-muted">{NIRO_SLOGAN.subEn}</div>
            </div>
            <div
              className="border-t border-border pt-4 sm:border-t-0 sm:pt-0 sm:text-end"
              dir="rtl"
            >
              <div className="text-sm font-semibold text-primary">
                {NIRO_SLOGAN.ar}
              </div>
              <div className="mt-0.5 text-xs text-muted">{NIRO_SLOGAN.subAr}</div>
            </div>
          </div>

          {/* 4 Pure-Path Vector Asset Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* 1. Pure-Path "NIRO." Wordmark */}
            <div className="overflow-hidden rounded-lg border border-border">
              <div
                dir="ltr"
                className="flex h-32 items-center justify-center border-b border-border bg-white text-slate-900"
              >
                <NiroWordmark height={42} variant="primary" />
              </div>
              <div className="flex items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="font-semibold text-foreground">
                    {t("brandWordmarkTitle")}
                  </div>
                  <div className="font-mono-num text-[11px] text-muted">
                    niro-wordmark.svg · Pure paths
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copySvg("wordmark")}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 hover:bg-surface-elevated"
                  >
                    {copiedKey === "wordmark" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSvg("wordmark", "niro-wordmark.svg")}
                    aria-label="Download niro-wordmark.svg"
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-on-primary hover:bg-primary-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Pure-Path Full Lockup */}
            <div className="overflow-hidden rounded-lg border border-border">
              <div
                dir="ltr"
                className="flex h-32 items-center justify-center border-b border-border bg-slate-950 px-4 text-white"
              >
                <NiroBrandLogo size="lg" variant="primary" showIcon />
              </div>
              <div className="flex items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="font-semibold text-foreground">
                    {t("brandLockupTitle")}
                  </div>
                  <div className="font-mono-num text-[11px] text-muted">
                    niro-lockup.svg · Zero fonts
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copySvg("lockup")}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 hover:bg-surface-elevated"
                  >
                    {copiedKey === "lockup" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSvg("lockup", "niro-lockup.svg")}
                    aria-label="Download niro-lockup.svg"
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-on-primary hover:bg-primary-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Primary Symbol Mark */}
            <div className="overflow-hidden rounded-lg border border-border">
              <div
                dir="ltr"
                className="flex h-32 items-center justify-center border-b border-border bg-white text-slate-900"
              >
                <NiroIcon size={64} variant="primary" />
              </div>
              <div className="flex items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="font-semibold text-foreground">
                    {t("brandIconTitle")}
                  </div>
                  <div className="font-mono-num text-[11px] text-muted">
                    niro-icon.svg · 40×40 grid
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copySvg("icon")}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 hover:bg-surface-elevated"
                  >
                    {copiedKey === "icon" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSvg("icon", "niro-icon.svg")}
                    aria-label="Download niro-icon.svg"
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-on-primary hover:bg-primary-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 4. App Icon Tile */}
            <div className="overflow-hidden rounded-lg border border-border">
              <div
                dir="ltr"
                className="flex h-32 items-center justify-center border-b border-border bg-surface-elevated"
              >
                <NiroIcon size={68} variant="tile" />
              </div>
              <div className="flex items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="font-semibold text-foreground">
                    {t("brandTileTitle")}
                  </div>
                  <div className="font-mono-num text-[11px] text-muted">
                    niro-app-icon.svg · 512×512
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copySvg("tile")}
                    className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 hover:bg-surface-elevated"
                  >
                    {copiedKey === "tile" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSvg("tile", "niro-app-icon.svg")}
                    aria-label="Download niro-app-icon.svg"
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-on-primary hover:bg-primary-hover"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Color & Construction Spec */}
          <div className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 shrink-0 rounded-md border border-black/10 bg-[#1D4ED8]" />
              <div>
                <div className="font-semibold text-foreground">Niro Cobalt</div>
                <div className="font-mono-num text-[11px] text-muted">#1D4ED8</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 shrink-0 rounded-md border border-white/10 bg-[#0F172A]" />
              <div>
                <div className="font-semibold text-foreground">Campus Ink</div>
                <div className="font-mono-num text-[11px] text-muted">#0F172A</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="h-7 w-7 shrink-0 rounded-md border border-black/10 bg-[#3B82F6]" />
              <div>
                <div className="font-semibold text-foreground">Keystone Blue</div>
                <div className="font-mono-num text-[11px] text-muted">#3B82F6</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
