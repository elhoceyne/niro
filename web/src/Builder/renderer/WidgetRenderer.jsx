import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { compileElementStyles } from "../core/styleCompiler";
import { campusHero } from "@/assets/images";
import { sendContact } from "@/services/contacts.js";
import { getFileUrl } from "@/services/files.js";
import { extractApiErrors } from "@/config/axios.js";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { Dialog } from "@/Components/UI/Dialog";
import {
  validateSchema,
} from "@/utils/validation.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { notifyError, notifyInfo, notifySuccess } from "@/utils/feedback.js";

const ICON_CLASS_MAP = {
  users: "fa-solid fa-users",
  usercheck: "fa-solid fa-user-check",
  building2: "fa-solid fa-building-columns",
  building: "fa-solid fa-building-columns",
  award: "fa-solid fa-award",
  trophy: "fa-solid fa-trophy",
  trendingup: "fa-solid fa-chart-line",
  barchart3: "fa-solid fa-chart-column",
  globe: "fa-solid fa-globe",
  languages: "fa-solid fa-language",
  messagecircle: "fa-solid fa-comments",
  sparkles: "fa-solid fa-wand-magic-sparkles",
  layers: "fa-solid fa-layer-group",
  code2: "fa-solid fa-code",
  code: "fa-solid fa-code",
  palette: "fa-solid fa-palette",
  calculator: "fa-solid fa-calculator",
  graduationcap: "fa-solid fa-graduation-cap",
  briefcase: "fa-solid fa-briefcase",
  bookopen: "fa-solid fa-book-open",
  check: "fa-solid fa-check",
  checkcircle: "fa-solid fa-circle-check",
  shield: "fa-solid fa-shield-halved",
  shieldcheck: "fa-solid fa-shield-halved",
  clock: "fa-solid fa-clock",
  calendar: "fa-solid fa-calendar-days",
  calendarclock: "fa-solid fa-calendar-check",
  mappin: "fa-solid fa-location-dot",
  location: "fa-solid fa-location-dot",
  phone: "fa-solid fa-phone",
  mail: "fa-solid fa-envelope",
  rocket: "fa-solid fa-rocket",
  lightbulb: "fa-solid fa-lightbulb",
  heart: "fa-solid fa-heart",
  play: "fa-solid fa-play",
  bolt: "fa-solid fa-bolt",
  zap: "fa-solid fa-bolt",
  target: "fa-solid fa-bullseye",
  laptop: "fa-solid fa-laptop-code",
  compass: "fa-solid fa-compass",
  arrowright: "fa-solid fa-arrow-right",
  star: "fa-solid fa-star",
  info: "fa-solid fa-circle-info",
  quote: "fa-solid fa-quote-left",
  megaphone: "fa-solid fa-bullhorn",
  creditcard: "fa-solid fa-credit-card",
  facebook: "fa-brands fa-facebook-f",
  instagram: "fa-brands fa-instagram",
  youtube: "fa-brands fa-youtube",
  linkedin: "fa-brands fa-linkedin-in",
  twitter: "fa-brands fa-x-twitter",
  x: "fa-brands fa-x-twitter",
  "x-twitter": "fa-brands fa-x-twitter",
  whatsapp: "fa-brands fa-whatsapp",
  tiktok: "fa-brands fa-tiktok",
  telegram: "fa-brands fa-telegram",
  github: "fa-brands fa-github",
};

const ASPECT_RATIO_CLASS = {
  auto: "",
  "16:9": "aspect-video",
  "4:3": "aspect-[4/3]",
  "1:1": "aspect-square",
  "3:4": "aspect-[3/4]",
  "21:9": "aspect-[21/9]",
};

const ALIGN_TEXT_CLASS = {
  left: "text-start",
  center: "text-center",
  right: "text-end",
};

const ALIGN_FLEX_CLASS = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
};

function resolveIconClass(icon, fallback = "fa-solid fa-sparkles") {
  if (!icon || typeof icon !== "string") return fallback;
  const trimmed = icon.trim();
  if (!trimmed) return fallback;
  if (
    trimmed.includes("fa-solid") ||
    trimmed.includes("fa-regular") ||
    trimmed.includes("fa-brands") ||
    trimmed.startsWith("fas ") ||
    trimmed.startsWith("far ") ||
    trimmed.startsWith("fab ")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("fa-")) {
    return `fa-solid ${trimmed}`;
  }
  const normalized = trimmed.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return (
    ICON_CLASS_MAP[normalized] ||
    ICON_CLASS_MAP[normalized.replace(/-/g, "")] ||
    fallback
  );
}

function resolveMediaUrl(src) {
  if (!src || typeof src !== "string") return "";
  const trimmed = src.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("/assets/")
  ) {
    return trimmed;
  }
  return getFileUrl(trimmed);
}

function getButtonRadius(globalStyles) {
  const style = globalStyles?.buttonStyle;
  if (style === "pill") return "9999px";
  if (style === "square") return "4px";
  return "var(--el-radius, 12px)";
}

function sanitizeHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== "string") return "";
  return rawHtml
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

function parseVideoEmbed(rawUrl, { autoplay, muted, loop, controls }) {
  if (!rawUrl || typeof rawUrl !== "string") return { kind: "empty", src: "" };
  const url = rawUrl.trim();
  if (!url) return { kind: "empty", src: "" };

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    const params = new URLSearchParams({
      rel: "0",
      autoplay: autoplay ? "1" : "0",
      mute: muted ? "1" : "0",
      loop: loop ? "1" : "0",
      controls: controls === false ? "0" : "1",
    });
    if (loop) params.set("playlist", id);
    return {
      kind: "iframe",
      src: `https://www.youtube.com/embed/${id}?${params.toString()}`,
    };
  }

  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    const id = vimeoMatch[1];
    const params = new URLSearchParams({
      autoplay: autoplay ? "1" : "0",
      muted: muted ? "1" : "0",
      loop: loop ? "1" : "0",
    });
    return {
      kind: "iframe",
      src: `https://player.vimeo.com/video/${id}?${params.toString()}`,
    };
  }

  return { kind: "video", src: resolveMediaUrl(url) };
}

function formatPrice(amount) {
  if (amount === null || amount === undefined || amount === "") return "";
  const num = Number(amount);
  if (Number.isFinite(num)) {
    return formatCurrency(num, "DZD");
  }
  return String(amount);
}

function formatLevelLabel(level) {
  if (!level) return "";
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" • ");
}

function SmartLink({ href, isEditor, openInNewTab, className, style, children }) {
  const targetUrl = href || "#";
  if (isEditor || !href) {
    return (
      <a
        href={targetUrl}
        onClick={(e) => e.preventDefault()}
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  if (targetUrl.startsWith("/") && !targetUrl.startsWith("//")) {
    return (
      <Link to={targetUrl} className={className} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={targetUrl}
      target={openInNewTab ? "_blank" : undefined}
      rel={openInNewTab ? "noopener noreferrer" : undefined}
      className={className}
      style={style}
    >
      {children}
    </a>
  );
}

function InlineEditableText({
  as = "span",
  value,
  isEditor,
  multiline = false,
  className = "",
  style,
  onCommit,
}) {
  const { t } = useTranslation();
  const ElementTag = as;
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (editing && ref.current) {
      ref.current.focus();
      const range = document.createRange();
      range.selectNodeContents(ref.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editing]);

  const commit = () => {
    const next = (ref.current?.textContent ?? "").trim();
    setEditing(false);
    if (next !== String(value ?? "").trim()) {
      onCommit?.(next);
    }
  };

  if (!isEditor) {
    return (
      <ElementTag className={className} style={style}>
        {value}
      </ElementTag>
    );
  }

  return (
    <ElementTag
      ref={ref}
      contentEditable={editing}
      suppressContentEditableWarning
      title={editing ? undefined : t("widgetDoubleClickEdit")}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      onBlur={() => {
        if (editing) commit();
      }}
      onKeyDown={(e) => {
        if (!editing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          if (ref.current) ref.current.textContent = value ?? "";
          setEditing(false);
        } else if (e.key === "Enter" && (!multiline || !e.shiftKey)) {
          e.preventDefault();
          commit();
        }
      }}
      className={`${className} ${
        editing
          ? "outline-2 outline-offset-2 outline-[var(--el-primary,#1d4ed8)] rounded px-1"
          : "cursor-text hover:outline-1 hover:outline-dashed hover:outline-[var(--el-primary,#1d4ed8)]/50 rounded"
      }`}
      style={style}
    >
      {value}
    </ElementTag>
  );
}

function ImageWidget({ settings, isEditor }) {
  const { t } = useTranslation();
  const src = resolveMediaUrl(settings.src || settings.url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const aspectCls = ASPECT_RATIO_CLASS[settings.aspectRatio] || "";
  const fitCls =
    settings.objectFit === "contain"
      ? "object-contain"
      : settings.objectFit === "fill"
        ? "object-fill"
        : "object-cover";

  const effectiveSrc = src && !failed ? src : campusHero;
  const mediaNode = (
    <div className="relative h-full w-full" style={{ borderRadius: "inherit" }}>
      <img
        src={effectiveSrc}
        alt={settings.alt || t("widgetCampusAlt")}
        onError={() => {
          if (src && !failed) setFailed(true);
        }}
        className={`h-full min-h-[200px] w-full ${fitCls}`}
        style={{ borderRadius: "inherit" }}
        loading="eager"
      />
      {isEditor && !src ? (
        <span className="pointer-events-none absolute bottom-2 end-2 rounded bg-slate-900/85 px-2 py-0.5 text-xs font-medium text-white">
          {t("widgetDefaultCampusPreview")}
        </span>
      ) : null}
    </div>
  );

  const frame = (
    <div
      className={`overflow-hidden bg-slate-100 ${aspectCls}`}
      style={{ borderRadius: "inherit" }}
    >
      {mediaNode}
    </div>
  );

  const linkUrl = settings.linkUrl || settings.link;

  return (
    <figure className="w-full" style={{ borderRadius: "inherit" }}>
      {linkUrl ? (
        <SmartLink href={linkUrl} isEditor={isEditor} className="block" style={{ borderRadius: "inherit" }}>
          {frame}
        </SmartLink>
      ) : (
        frame
      )}
      {settings.caption ? (
        <figcaption
          className="mt-2.5 text-center text-xs"
          style={{ color: "var(--el-muted, #475569)" }}
        >
          {settings.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

function CounterWidget({ settings, isEditor }) {
  const { i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const target = Number(settings.value ?? settings.target ?? 0) || 0;
  const duration = Math.max(200, Number(settings.duration ?? 1200));
  const [displayValue, setDisplayValue] = useState(isEditor ? target : 0);
  const [started, setStarted] = useState(isEditor);
  const containerRef = useRef(null);

  useEffect(() => {
    if (isEditor) {
      setDisplayValue(target);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isEditor, target]);

  useEffect(() => {
    if (!started || isEditor) return;
    let rafId = 0;
    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [started, target, duration, isEditor]);

  return (
    <div
      ref={containerRef}
      className="flex flex-col items-center gap-2 rounded-[24px] border border-current/10 bg-white/5 px-5 py-6 text-center"
    >
      {settings.icon ? (
        <div
          className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl"
          style={{
            backgroundColor: "color-mix(in srgb, var(--el-secondary, #f59e0b) 18%, transparent)",
            color: "var(--el-secondary, #f59e0b)",
          }}
        >
          <i className={`${resolveIconClass(settings.icon)} text-lg`} />
        </div>
      ) : null}
      <div
        className="text-3xl font-extrabold tracking-tight sm:text-4xl"
        style={{ fontFamily: "var(--el-heading-font, inherit)" }}
      >
        {settings.prefix || ""}
        {displayValue.toLocaleString(locale)}
        {settings.suffix || ""}
      </div>
      {settings.label ? (
        <p className="text-sm font-medium opacity-80">{settings.label}</p>
      ) : null}
    </div>
  );
}

function ProgressWidget({ settings, isEditor }) {
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, Number(settings.percentage ?? settings.value ?? 0)));
  const [visible, setVisible] = useState(isEditor);
  const barRef = useRef(null);

  useEffect(() => {
    if (isEditor) {
      setVisible(true);
      return;
    }
    const el = barRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isEditor]);

  const barColor = settings.color || "var(--el-primary, #1d4ed8)";
  const trackColor = settings.trackColor || "#e2e8f0";
  const height = Number(settings.height ?? 12);

  return (
    <div ref={barRef} className="w-full space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{settings.title || settings.label || t("widgetProgress")}</span>
        {settings.showPercentage !== false && (
          <span style={{ color: barColor }}>{pct}%</span>
        )}
      </div>
      <div
        className="w-full overflow-hidden rounded-full"
        style={{ backgroundColor: trackColor, height: `${height}px` }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-1000 ease-out"
          style={{
            width: `${visible ? pct : 0}%`,
            backgroundColor: barColor,
            backgroundImage: settings.striped
              ? "linear-gradient(45deg, rgba(255,255,255,0.2) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.2) 50%, rgba(255,255,255,0.2) 75%, transparent 75%, transparent)"
              : undefined,
            backgroundSize: settings.striped ? "1rem 1rem" : undefined,
          }}
        />
      </div>
    </div>
  );
}

function AccordionWidget({ settings }) {
  const { t } = useTranslation();
  const items = useMemo(
    () => (Array.isArray(settings.items) ? settings.items : []),
    [settings.items]
  );
  const allowMultiple = Boolean(settings.allowMultiple);
  const defaultOpenFirst = settings.defaultOpenFirst !== false;
  const [openIndices, setOpenIndices] = useState(() =>
    defaultOpenFirst && items.length > 0 ? [0] : []
  );

  const toggleIndex = (idx) => {
    setOpenIndices((prev) => {
      const isOpen = prev.includes(idx);
      if (allowMultiple) {
        return isOpen ? prev.filter((i) => i !== idx) : [...prev, idx];
      }
      return isOpen ? [] : [idx];
    });
  };

  return (
    <div className="w-full space-y-4">
      {settings.title ? (
        <h3
          className="text-xl font-bold tracking-tight sm:text-2xl"
          style={{ fontFamily: "var(--el-heading-font, inherit)" }}
        >
          {settings.title}
        </h3>
      ) : null}
      <div className="divide-y divide-slate-200/80 overflow-hidden rounded-[24px] border border-slate-200/80 bg-white/95">
        {items.map((item, idx) => {
          const isOpen = openIndices.includes(idx);
          const question = item?.question || item?.title || t("builderItemIndex", { index: idx + 1 });
          const answer = item?.answer || item?.content || "";
          return (
            <div key={idx} className="transition-colors">
              <button
                type="button"
                onClick={() => toggleIndex(idx)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--el-primary,#1d4ed8)] sm:text-base"
              >
                <span>{question}</span>
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs leading-none transition-transform duration-200"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
                    color: "var(--el-primary, #1d4ed8)",
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                  }}
                >
                  <i className="fa-solid fa-chevron-down" aria-hidden="true" />
                </span>
              </button>
              {isOpen && (
                <div className="px-5 pb-4 text-sm leading-relaxed text-slate-600">
                  {answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TabsWidget({ settings }) {
  const { t } = useTranslation();
  const items = useMemo(
    () => (Array.isArray(settings.items || settings.tabs) ? settings.items || settings.tabs : []),
    [settings.items, settings.tabs]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < items.length ? activeIndex : 0;
  const activeItem = items[safeIndex];
  const tabStyle = settings.style || settings.variant || "pills";
  const alignCls = ALIGN_FLEX_CLASS[settings.alignment || settings.align] || "justify-start";

  if (items.length === 0) return null;

  return (
    <div className="w-full space-y-4">
      <div
        role="tablist"
        className={`flex flex-wrap gap-2 ${alignCls} ${
          tabStyle === "underline" ? "border-b border-slate-200 pb-0" : ""
        }`}
      >
        {items.map((item, idx) => {
          const active = idx === safeIndex;
          const label = item?.title || item?.label || t("widgetTabIndex", { index: idx + 1 });
          let btnCls =
            "inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--el-primary,#1d4ed8)]";
          let btnStyle = {};

          if (tabStyle === "underline") {
            btnCls += ` border-b-2 -mb-px ${
              active ? "border-current" : "border-transparent text-slate-600 hover:text-slate-900"
            }`;
            if (active) {
              btnStyle = {
                color: "var(--el-primary, #1d4ed8)",
                borderColor: "var(--el-primary, #1d4ed8)",
              };
            }
          } else if (tabStyle === "boxed") {
            btnCls += ` rounded-t-lg border ${
              active
                ? "border-slate-200 border-b-white bg-white"
                : "border-transparent bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            }`;
            if (active) {
              btnStyle = { color: "var(--el-primary, #1d4ed8)" };
            }
          } else {
            btnCls += " rounded-full border";
            btnStyle = active
              ? {
                  backgroundColor: "var(--el-primary, #1d4ed8)",
                  borderColor: "var(--el-primary, #1d4ed8)",
                  color: "#ffffff",
                }
              : {
                  backgroundColor: "var(--el-surface, #f8fafc)",
                  borderColor: "rgba(148, 163, 184, 0.35)",
                  color: "var(--el-muted, #475569)",
                };
          }

          return (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveIndex(idx)}
              className={btnCls}
              style={btnStyle}
            >
              {item?.icon ? (
                <i className={`${resolveIconClass(item.icon)} text-xs`} aria-hidden="true" />
              ) : null}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {activeItem && (
        <div
          role="tabpanel"
          className="rounded-[20px] border border-slate-200/80 bg-white/95 p-5 text-sm leading-relaxed text-slate-700"
          style={{ borderRadius: "var(--el-radius, 20px)" }}
        >
          {activeItem.content || activeItem.body || ""}
        </div>
      )}
    </div>
  );
}

function AlertWidget({ settings, isEditor }) {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);
  const variant = settings.variant || settings.type || "info";

  const palette = {
    info: {
      wrap: "border-sky-200 bg-sky-50 text-sky-950",
      icon: "fa-solid fa-circle-info text-sky-600",
    },
    success: {
      wrap: "border-emerald-200 bg-emerald-50 text-emerald-950",
      icon: "fa-solid fa-circle-check text-emerald-600",
    },
    warning: {
      wrap: "border-amber-200 bg-amber-50 text-amber-950",
      icon: "fa-solid fa-triangle-exclamation text-amber-600",
    },
    danger: {
      wrap: "border-rose-200 bg-rose-50 text-rose-950",
      icon: "fa-solid fa-circle-exclamation text-rose-600",
    },
  }[variant] || {
    wrap: "border-sky-200 bg-sky-50 text-sky-950",
    icon: "fa-solid fa-circle-info text-sky-600",
  };

  if (dismissed && !isEditor) return null;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-[20px] border px-4 py-3.5 ${palette.wrap} ${
        dismissed ? "opacity-50" : ""
      }`}
    >
      {settings.showIcon !== false && (
        <i className={`${palette.icon} mt-0.5 shrink-0 text-base`} aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        {settings.title ? (
          <div className="text-sm font-bold">{settings.title}</div>
        ) : null}
        {settings.message || settings.description ? (
          <p className="text-sm opacity-90">
            {settings.message || settings.description}
          </p>
        ) : null}
      </div>
      {settings.dismissible && (
        <ActionTooltip
          label={dismissed ? t("widgetRestoreNotice") : t("widgetDismissNotice")}
        >
          <button
            type="button"
            onClick={() => setDismissed((prev) => !prev)}
            aria-label={dismissed ? t("widgetRestoreNotice") : t("widgetDismissNotice")}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current/20 bg-white/60 text-current/80 leading-none transition-[border-radius,background-color,color] hover:bg-white hover:text-current active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          >
            <i
              className={`fa-solid ${dismissed ? "fa-rotate-left" : "fa-xmark"} text-sm`}
              aria-hidden="true"
            />
          </button>
        </ActionTooltip>
      )}
    </div>
  );
}

function ContactFormWidget({ settings, school, liveData, isEditor }) {
  const { t } = useTranslation();
  const formId = useId();
  const contactFormSchema = useMemo(
    () =>
      z.object({
        name: z.string({ error: t("widgetErrNameRequired") }).trim().min(1, t("widgetErrNameRequired")),
        email: z
          .string({ error: t("widgetErrEmailRequired") })
          .trim()
          .min(1, t("widgetErrEmailRequired"))
          .email(t("widgetErrEmailInvalid")),
        phone_number: z
          .string({ error: t("widgetErrPhoneRequired") })
          .trim()
          .min(8, t("widgetErrPhoneInvalid"))
          .max(20, t("widgetErrPhoneTooLong")),
        message: z
          .string({ error: t("widgetErrMessageRequired") })
          .trim()
          .min(5, t("widgetErrMessageMin")),
      }),
    [t]
  );
  const departments = Array.isArray(liveData?.departments) ? liveData.departments : [];
  const showPhone = settings.showPhone !== false;
  const showSubject = Boolean(settings.showSubject);
  const showDept = Boolean(settings.showDepartmentSelect) && departments.length > 0;

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone_number: "",
    subject: "",
    department: "",
    message: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setSubmitted(false);
    setFormError("");
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isEditor) {
      notifyInfo(t("widgetContactDisabledPreview"));
      return;
    }

    const payloadToValidate = {
      name: form.name,
      email: form.email,
      phone_number: showPhone ? form.phone_number : "0000000000",
      message: form.message,
    };

    const validation = validateSchema(contactFormSchema, payloadToValidate);
    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    const prefixParts = [];
    if (showDept && form.department) prefixParts.push(`[Department: ${form.department}]`);
    if (showSubject && form.subject.trim()) prefixParts.push(`[Subject: ${form.subject.trim()}]`);
    const finalMessage =
      prefixParts.length > 0
        ? `${prefixParts.join(" ")}\n${validation.data.message}`
        : validation.data.message;

    setLoading(true);
    setFieldErrors({});
    setFormError("");

    try {
      await sendContact({
        name: validation.data.name,
        email: validation.data.email,
        phone_number: validation.data.phone_number,
        message: finalMessage,
        ...(school?.id ? { school_id: school.id } : {}),
      });
      setSubmitted(true);
      setForm({
        name: "",
        email: "",
        phone_number: "",
        subject: "",
        department: "",
        message: "",
      });
      notifySuccess(
        settings.successMessage || t("widgetInquiryReceived")
      );
    } catch (err) {
      const { message, fieldErrors: apiErrors } = extractApiErrors(err);
      setFieldErrors(apiErrors);
      setFormError(message);
      notifyError(message);
    } finally {
      setLoading(false);
    }
  };

  const inputCls = (hasErr) =>
    `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
      hasErr
        ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20"
        : "border-slate-200 focus:border-[var(--el-primary,#1d4ed8)] focus:ring-[var(--el-primary,#1d4ed8)]/20"
    }`;

  return (
    <div
      className="w-full rounded-[24px] border border-slate-200/80 bg-white p-6 text-slate-900 sm:p-7"
      style={{ borderRadius: "var(--el-radius, 24px)" }}
    >
      {settings.title ? (
        <h3
          className="text-xl font-bold tracking-tight text-slate-900"
          style={{ fontFamily: "var(--el-heading-font, inherit)" }}
        >
          {settings.title}
        </h3>
      ) : null}
      {settings.subtitle ? (
        <p className="mt-1 text-sm text-slate-500">{settings.subtitle}</p>
      ) : null}

      {submitted ? (
        <div className="mt-5 flex items-start gap-3 rounded-[20px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <i className="fa-solid fa-circle-check mt-0.5 text-emerald-600" aria-hidden="true" />
          <div className="space-y-2.5">
            <p className="font-medium">
              {settings.successMessage || t("widgetInquiryReceivedOffice")}
            </p>
            <ActionButton
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setSubmitted(false)}
              className="border-emerald-300 bg-white text-emerald-900 hover:border-emerald-400 hover:bg-emerald-100"
            >
              {t("widgetSendAnotherInquiry")}
            </ActionButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <FormErrorBanner message={formError} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${formId}-name`}
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {t("widgetFullNameRequired")}
              </label>
              <input
                id={`${formId}-name`}
                type="text"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder={t("widgetFullNamePlaceholder")}
                className={inputCls(Boolean(fieldErrors.name))}
              />
              <FieldError error={fieldErrors.name} />
            </div>

            <div>
              <label
                htmlFor={`${formId}-email`}
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {t("widgetEmailRequired")}
              </label>
              <input
                id={`${formId}-email`}
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder={t("widgetEmailPlaceholder")}
                className={inputCls(Boolean(fieldErrors.email))}
              />
              <FieldError error={fieldErrors.email} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {showPhone && (
              <div>
                <label
                  htmlFor={`${formId}-phone`}
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  {t("widgetPhoneRequired")}
                </label>
                <input
                  id={`${formId}-phone`}
                  type="tel"
                  value={form.phone_number}
                  onChange={(e) => updateField("phone_number", e.target.value)}
                  placeholder="+213 550 00 00 00"
                  className={inputCls(Boolean(fieldErrors.phone_number))}
                />
                <FieldError error={fieldErrors.phone_number} />
              </div>
            )}

            {showDept && (
              <div>
                <label
                  htmlFor={`${formId}-department`}
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  {t("department")}
                </label>
                <select
                  id={`${formId}-department`}
                  value={form.department}
                  onChange={(e) => updateField("department", e.target.value)}
                  className={inputCls(false)}
                >
                  <option value="">{t("widgetGeneralAdmissions")}</option>
                  {departments.map((dept) => (
                    <option key={dept.id || dept.slug} value={dept.name}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {showSubject && (
            <div>
              <label
                htmlFor={`${formId}-subject`}
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                {t("subject")}
              </label>
              <input
                id={`${formId}-subject`}
                type="text"
                value={form.subject}
                onChange={(e) => updateField("subject", e.target.value)}
                placeholder={t("widgetSubjectPlaceholder")}
                className={inputCls(false)}
              />
            </div>
          )}

          <div>
            <label
              htmlFor={`${formId}-message`}
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              {t("widgetMessageRequired")}
            </label>
            <textarea
              id={`${formId}-message`}
              rows={4}
              value={form.message}
              onChange={(e) => updateField("message", e.target.value)}
              placeholder={t("widgetMessagePlaceholder")}
              className={inputCls(Boolean(fieldErrors.message))}
            />
            <FieldError error={fieldErrors.message} />
          </div>

          <ActionButton
            type="submit"
            size="lg"
            loading={loading}
            loadingText={t("builderSending")}
            className="w-full text-sm font-semibold text-white"
            style={{
              backgroundColor: "var(--el-primary, #1d4ed8)",
              borderRadius: "var(--el-radius, 12px)",
            }}
          >
            {settings.submitLabel || t("sendInquiry")}
          </ActionButton>
        </form>
      )}
    </div>
  );
}

function GalleryWidget({ settings, isEditor }) {
  const { t } = useTranslation();
  const items = useMemo(
    () => (Array.isArray(settings.items || settings.images) ? settings.items || settings.images : []),
    [settings.items, settings.images]
  );
  const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 3)));
  const gap = Number(settings.gap ?? 16);
  const aspectCls = ASPECT_RATIO_CLASS[settings.aspectRatio] || "aspect-[4/3]";
  const lightboxEnabled = settings.lightbox !== false;
  const [activeIndex, setActiveIndex] = useState(null);

  useEffect(() => {
    if (activeIndex === null || items.length === 0) return;
    const onKeyDown = (e) => {
      if (e.key === "ArrowRight") setActiveIndex((prev) => (prev + 1) % items.length);
      if (e.key === "ArrowLeft")
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, items.length]);

  const gridColsCls =
    cols === 1
      ? "grid-cols-1"
      : cols === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : cols === 4
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const activeItem = activeIndex !== null ? items[activeIndex] : null;
  const activeTitle =
    activeItem?.caption ||
    activeItem?.alt ||
    (activeItem
      ? t("widgetImageCount", { index: activeIndex + 1, total: items.length })
      : t("widgetImageLightbox"));

  return (
    <>
      <div className={`grid ${gridColsCls}`} style={{ gap: `${gap}px` }}>
        {items.map((item, idx) => {
          const src = resolveMediaUrl(item?.src || item?.url);
          const canOpenLightbox = !isEditor && lightboxEnabled && Boolean(src);
          const itemClassName = `group relative overflow-hidden rounded-[20px] border border-slate-200/80 bg-slate-100 text-start ${aspectCls} ${
            canOpenLightbox
              ? "cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--el-primary,#1d4ed8)]"
              : "cursor-default"
          }`;
          const itemContent = (
            <>
              {src ? (
                <img
                  src={src}
                  alt={item?.alt || item?.caption || t("widgetGalleryImageIndex", { index: idx + 1 })}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-slate-400">
                  <i className="fa-solid fa-image text-2xl" aria-hidden="true" />
                </div>
              )}
              {item?.caption ? (
                <div className="absolute inset-x-0 bottom-0 bg-slate-950/80 px-3.5 py-2.5 text-xs font-medium text-white">
                  {item.caption}
                </div>
              ) : null}
            </>
          );

          if (!canOpenLightbox) {
            return (
              <div
                key={idx}
                className={itemClassName}
                style={{ borderRadius: "var(--el-radius, 20px)" }}
              >
                {itemContent}
              </div>
            );
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={t("widgetViewGalleryImage", {
                target:
                  item?.caption ||
                  item?.alt ||
                  t("widgetGalleryImageIndex", { index: idx + 1 }),
              })}
              className={itemClassName}
              style={{ borderRadius: "var(--el-radius, 20px)" }}
            >
              {itemContent}
            </button>
          );
        })}
      </div>

      <Dialog
        open={Boolean(activeItem)}
        onClose={() => setActiveIndex(null)}
        title={activeTitle}
        size="xl"
        fixedHeight
        tone="dark"
        closeLabel={t("widgetCloseLightbox")}
        bodyClassName="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 sm:p-6"
        footer={
          activeItem ? (
            <div className="flex w-full items-center justify-between gap-4">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + items.length) % items.length)
                }
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[#353945] bg-[#262932] px-3.5 text-xs font-medium leading-none text-slate-100 transition-[border-radius,background-color,border-color] hover:border-slate-500 hover:bg-[#2d313d] hover:text-white active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <i className="fa-solid fa-chevron-left text-xs rtl:rotate-180" aria-hidden="true" />
                <span>{t("previous")}</span>
              </button>
              <span className="font-mono-num truncate text-xs text-slate-300">
                {activeIndex + 1} / {items.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % items.length)}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-[#353945] bg-[#262932] px-3.5 text-xs font-medium leading-none text-slate-100 transition-[border-radius,background-color,border-color] hover:border-slate-500 hover:bg-[#2d313d] hover:text-white active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span>{t("next")}</span>
                <i className="fa-solid fa-chevron-right text-xs rtl:rotate-180" aria-hidden="true" />
              </button>
            </div>
          ) : null
        }
      >
        {activeItem ? (
          <img
            src={resolveMediaUrl(activeItem.src || activeItem.url)}
            alt={activeItem.alt || activeItem.caption || ""}
            className="max-h-full max-w-full rounded-2xl object-contain"
          />
        ) : null}
      </Dialog>
    </>
  );
}

function getGridClass(cols, device) {
  if (device === "mobile") return "grid-cols-1";
  if (device === "tablet") return cols >= 2 ? "grid-cols-2" : "grid-cols-1";
  if (cols === 1) return "grid-cols-1";
  if (cols === 2) return "grid-cols-1 sm:grid-cols-2";
  if (cols === 4) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
  return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
}

function DynamicEmptyBanner({ label, isEditor }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 px-6 py-8 text-center">
      <i className="fa-solid fa-database mb-2 text-lg text-slate-400" />
      <p className="text-sm font-medium text-slate-600">
        {isEditor
          ? t("widgetLiveEmptyEditor", { label })
          : t("widgetLiveEmptyPublic", { label: label.toLowerCase() })}
      </p>
    </div>
  );
}

export function WidgetRenderer({
  widget,
  globalStyles = {},
  liveData = {},
  school = null,
  department = null,
  isEditor = false,
  device = "desktop",
  onInlineEdit,
  onSelect,
}) {
  const { t } = useTranslation();
  if (!widget || widget.hidden) return null;

  const type = widget.type;
  const settings = widget.settings || {};
  const {
    style: compiledStyle,
    visibilityClass,
    animationClass,
  } = compileElementStyles(widget.styles || {}, device);

  const handleWrapperClick = (e) => {
    if (isEditor && onSelect) {
      e.stopPropagation();
      onSelect(widget.id);
    }
  };

  const renderContent = () => {
    switch (type) {
      case "heading": {
        const level = ["h1", "h2", "h3", "h4", "h5", "h6"].includes(
          settings.level || settings.tag
        )
          ? settings.level || settings.tag
          : "h2";
        const alignCls =
          ALIGN_TEXT_CLASS[settings.alignment || settings.align] || "text-start";
        const sizeCls =
          level === "h1"
            ? "text-3xl sm:text-4xl lg:text-5xl font-extrabold"
            : level === "h2"
              ? "text-2xl sm:text-3xl font-bold"
              : level === "h3"
                ? "text-xl sm:text-2xl font-bold"
                : level === "h4"
                  ? "text-lg font-semibold"
                  : "text-base font-semibold";
        const titleValue = settings.title ?? settings.text ?? t("widgetHeadingTitle");
        const linkHref = settings.linkHref || settings.link;

        const headingInner = (
          <InlineEditableText
            as={level}
            value={titleValue}
            isEditor={isEditor}
            className={`tracking-tight leading-tight ${sizeCls}`}
            style={{ fontFamily: "var(--el-heading-font, inherit)" }}
            onCommit={(next) =>
              onInlineEdit?.(widget.id, {
                text: next,
                ...(settings.title !== undefined ? { title: next } : {}),
              })
            }
          />
        );

        return (
          <div className={`space-y-2 ${alignCls}`}>
            {settings.eyebrow ? (
              <div
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor:
                    "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
                  color: "var(--el-primary, #1d4ed8)",
                }}
              >
                {settings.eyebrow}
              </div>
            ) : null}
            {linkHref ? (
              <SmartLink
                href={linkHref}
                isEditor={isEditor}
                className="inline-block hover:opacity-85"
              >
                {headingInner}
              </SmartLink>
            ) : (
              headingInner
            )}
            {settings.subtitle ? (
              <p
                className="mx-auto max-w-2xl text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--el-muted, #475569)" }}
              >
                {settings.subtitle}
              </p>
            ) : null}
          </div>
        );
      }

      case "text":
      case "text-editor": {
        const alignCls =
          ALIGN_TEXT_CLASS[settings.alignment || settings.align] || "text-start";
        const contentValue = settings.content ?? settings.text ?? "";
        const dropCapCls = settings.dropCap
          ? "first-letter:float-start first-letter:me-2 first-letter:text-4xl first-letter:font-bold first-letter:leading-none"
          : "";

        return (
          <div className={`${alignCls} text-base leading-relaxed`}>
            <InlineEditableText
              as="p"
              value={contentValue}
              isEditor={isEditor}
              multiline
              className={`whitespace-pre-line ${dropCapCls}`}
              style={{ color: "var(--el-muted, #475569)" }}
              onCommit={(next) => onInlineEdit?.(widget.id, { content: next })}
            />
          </div>
        );
      }

      case "button": {
        const alignCls =
          ALIGN_FLEX_CLASS[settings.alignment || settings.align] || "justify-start";
        const variant = settings.variant || "primary";
        const size = settings.size || "md";
        const label = settings.label ?? settings.text ?? t("widgetClickHere");
        const href = settings.href || settings.url || settings.link || "#";
        const sizeCls =
          size === "sm"
            ? "px-3.5 py-2 text-xs"
            : size === "lg"
              ? "px-6 py-3.5 text-base"
              : "px-5 py-2.5 text-sm";

        let btnStyle = { borderRadius: getButtonRadius(globalStyles) };
        let variantCls = "";
        if (variant === "secondary") {
          btnStyle = {
            ...btnStyle,
            backgroundColor: "var(--el-secondary, #f59e0b)",
            color: "#ffffff",
          };
        } else if (variant === "outline") {
          variantCls = "border-2 bg-transparent hover:bg-black/5";
          btnStyle = {
            ...btnStyle,
            borderColor: "var(--el-primary, #1d4ed8)",
            color: "var(--el-primary, #1d4ed8)",
          };
        } else if (variant === "ghost") {
          variantCls = "bg-transparent hover:bg-black/5";
          btnStyle = {
            ...btnStyle,
            color: "var(--el-primary, #1d4ed8)",
          };
        } else {
          btnStyle = {
            ...btnStyle,
            backgroundColor: "var(--el-primary, #1d4ed8)",
            color: "#ffffff",
          };
        }

        return (
          <div className={`flex ${alignCls}`}>
            <SmartLink
              href={href}
              isEditor={isEditor}
              openInNewTab={Boolean(settings.openInNewTab)}
              className={`inline-flex items-center justify-center gap-2 font-semibold leading-none transition-opacity hover:opacity-90 ${sizeCls} ${variantCls} ${
                settings.fullWidth ? "w-full" : ""
              }`}
              style={btnStyle}
            >
              <InlineEditableText
                as="span"
                value={label}
                isEditor={isEditor}
                onCommit={(next) =>
                  onInlineEdit?.(widget.id, {
                    text: next,
                    ...(settings.label !== undefined ? { label: next } : {}),
                  })
                }
              />
              {settings.icon ? (
                <i className={`${resolveIconClass(settings.icon)} text-xs`} />
              ) : null}
            </SmartLink>
          </div>
        );
      }

      case "image":
        return <ImageWidget settings={settings} isEditor={isEditor} />;

      case "video": {
        const aspectCls = ASPECT_RATIO_CLASS[settings.aspectRatio] || "aspect-video";
        const parsed = parseVideoEmbed(settings.url || settings.src, {
          autoplay: Boolean(settings.autoplay),
          muted: Boolean(settings.muted),
          loop: Boolean(settings.loop),
          controls: settings.controls !== false,
        });

        return (
          <div
            className={`w-full overflow-hidden rounded-[24px] bg-slate-900 ${aspectCls}`}
            style={{ borderRadius: "var(--el-radius, 24px)" }}
          >
            {parsed.kind === "iframe" ? (
              <iframe
                src={parsed.src}
                title={settings.title || t("widgetEmbeddedVideo")}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : parsed.kind === "video" ? (
              <video
                src={parsed.src}
                poster={resolveMediaUrl(settings.poster)}
                controls={settings.controls !== false}
                autoPlay={Boolean(settings.autoplay)}
                muted={Boolean(settings.muted)}
                loop={Boolean(settings.loop)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 text-slate-300">
                <i className="fa-solid fa-circle-play text-3xl" />
                <span className="text-xs">{t("widgetAddVideoUrl")}</span>
              </div>
            )}
          </div>
        );
      }

      case "divider": {
        const alignCls =
          ALIGN_FLEX_CLASS[settings.alignment || settings.align] || "justify-center";
        const borderStyle = settings.style || "solid";
        const weight = Math.max(1, Number(settings.weight ?? settings.thickness ?? 1));
        const color = settings.color || "#e2e8f0";
        const width = settings.width || "100%";

        return (
          <div className={`flex w-full items-center ${alignCls}`}>
            {settings.label || settings.icon ? (
              <div className="flex items-center gap-3" style={{ width }}>
                <span
                  className="flex-1"
                  style={{ borderTop: `${weight}px ${borderStyle} ${color}` }}
                />
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: "var(--el-muted, #64748b)" }}
                >
                  {settings.icon ? (
                    <i className={resolveIconClass(settings.icon)} />
                  ) : null}
                  {settings.label}
                </span>
                <span
                  className="flex-1"
                  style={{ borderTop: `${weight}px ${borderStyle} ${color}` }}
                />
              </div>
            ) : (
              <hr
                style={{
                  width,
                  border: 0,
                  borderTop: `${weight}px ${borderStyle} ${color}`,
                }}
              />
            )}
          </div>
        );
      }

      case "spacer": {
        const rawHeight =
          device === "mobile"
            ? (settings.mobileHeight ?? settings.height ?? 24)
            : device === "tablet"
              ? (settings.tabletHeight ?? settings.height ?? 36)
              : (settings.height ?? 48);
        const h = typeof rawHeight === "number" ? `${rawHeight}px` : String(rawHeight);
        return (
          <div
            style={{ height: h }}
            className={
              isEditor
                ? "flex w-full items-center justify-center rounded-2xl border border-dashed border-slate-300/80 text-xs font-medium text-slate-400"
                : "w-full"
            }
          >
            {isEditor ? <span>{t("widgetSpacer", { height: h })}</span> : null}
          </div>
        );
      }

      case "icon": {
        const alignCls =
          ALIGN_FLEX_CLASS[settings.alignment || settings.align] || "justify-start";
        const size = Number(settings.size ?? 32);
        const shape = settings.shape || "circle";
        const shapeCls =
          shape === "none"
            ? ""
            : shape === "square"
              ? "rounded-none"
              : shape === "rounded"
                ? "rounded-2xl"
                : "rounded-full";
        const node = (
          <span
            className={`inline-flex items-center justify-center ${shapeCls}`}
            style={{
              width: shape === "none" ? "auto" : `${size * 1.9}px`,
              height: shape === "none" ? "auto" : `${size * 1.9}px`,
              backgroundColor:
                shape === "none"
                  ? "transparent"
                  : settings.backgroundColor ||
                    "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
              color: settings.color || "var(--el-primary, #1d4ed8)",
              fontSize: `${size}px`,
            }}
          >
            <i className={resolveIconClass(settings.icon)} />
          </span>
        );

        return (
          <div className={`flex ${alignCls}`}>
            {settings.linkHref || settings.link ? (
              <SmartLink href={settings.linkHref || settings.link} isEditor={isEditor}>
                {node}
              </SmartLink>
            ) : (
              node
            )}
          </div>
        );
      }

      case "icon-box":
      case "feature-card": {
        const isLeft = settings.layout === "left";
        const iconColor = settings.iconColor || "var(--el-primary, #1d4ed8)";
        const iconBg =
          settings.iconBg ||
          `color-mix(in srgb, ${iconColor} 12%, transparent)`;
        const linkHref = settings.linkHref || settings.href || settings.link;
        const linkLabel = settings.linkLabel || settings.ctaLabel;

        return (
          <div
            className={`h-full rounded-[24px] border border-slate-200/80 bg-white p-6 transition-colors hover:border-slate-300 ${
              isLeft ? "flex items-start gap-4" : "flex flex-col gap-4"
            }`}
            style={{ borderRadius: "var(--el-radius, 24px)" }}
          >
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg"
              style={{ backgroundColor: iconBg, color: iconColor }}
            >
              <i className={resolveIconClass(settings.icon)} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              {settings.title ? (
                <h3
                  className="text-lg font-bold text-slate-900"
                  style={{ fontFamily: "var(--el-heading-font, inherit)" }}
                >
                  {settings.title}
                </h3>
              ) : null}
              {settings.description || settings.text ? (
                <p className="text-sm leading-relaxed text-slate-600">
                  {settings.description || settings.text}
                </p>
              ) : null}
              {linkHref && linkLabel ? (
                <SmartLink
                  href={linkHref}
                  isEditor={isEditor}
                  className="inline-flex items-center gap-1.5 pt-1 text-sm font-semibold hover:underline"
                  style={{ color: "var(--el-primary, #1d4ed8)" }}
                >
                  <span>{linkLabel}</span>
                  <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                </SmartLink>
              ) : null}
            </div>
          </div>
        );
      }

      case "image-box": {
        const pos = settings.imagePosition || settings.layout || "top";
        const horizontal = pos === "left" || pos === "right";
        const linkHref = settings.linkHref || settings.href || settings.link;
        const linkLabel = settings.linkLabel || settings.ctaLabel;

        return (
          <div
            className={`overflow-hidden rounded-[24px] border border-slate-200/80 bg-white ${
              horizontal
                ? `grid grid-cols-1 md:grid-cols-2 ${pos === "right" ? "md:[&>*:first-child]:order-2" : ""}`
                : "flex flex-col"
            }`}
            style={{ borderRadius: "var(--el-radius, 24px)" }}
          >
            <div className={horizontal ? "h-full min-h-[200px]" : "aspect-[16/10] w-full"}>
              <ImageWidget
                settings={{
                  src: settings.src || settings.image || settings.url,
                  alt: settings.alt || settings.title,
                  aspectRatio: horizontal ? "auto" : "16:9",
                  objectFit: "cover",
                }}
                isEditor={isEditor}
              />
            </div>
            <div className="flex flex-col justify-center gap-2.5 p-6">
              {settings.badge ? (
                <span
                  className="self-start rounded-full px-2.5 py-0.5 text-xs font-bold"
                  style={{
                    backgroundColor:
                      "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
                    color: "var(--el-primary, #1d4ed8)",
                  }}
                >
                  {settings.badge}
                </span>
              ) : null}
              {settings.title ? (
                <h3
                  className="text-lg font-bold text-slate-900"
                  style={{ fontFamily: "var(--el-heading-font, inherit)" }}
                >
                  {settings.title}
                </h3>
              ) : null}
              {settings.description || settings.text ? (
                <p className="text-sm leading-relaxed text-slate-600">
                  {settings.description || settings.text}
                </p>
              ) : null}
              {linkHref && linkLabel ? (
                <SmartLink
                  href={linkHref}
                  isEditor={isEditor}
                  className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                  style={{ color: "var(--el-primary, #1d4ed8)" }}
                >
                  <span>{linkLabel}</span>
                  <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                </SmartLink>
              ) : null}
            </div>
          </div>
        );
      }

      case "hero": {
        const align = settings.alignment || settings.align || "left";
        const centered = align === "center";
        const right = align === "right";
        const alignCls = centered
          ? "text-center items-center"
          : right
            ? "text-end items-end"
            : "text-start items-start";
        const btnAlign = centered
          ? "justify-center"
          : right
            ? "justify-end"
            : "justify-start";

        const primaryLabel = settings.primaryCtaLabel || settings.primaryText;
        const primaryHref = settings.primaryCtaHref || settings.primaryHref || "#";
        const secondaryLabel = settings.secondaryCtaLabel || settings.secondaryText;
        const secondaryHref = settings.secondaryCtaHref || settings.secondaryHref || "#";
        const bgImage = resolveMediaUrl(settings.backgroundImage || settings.image || settings.src);

        return (
          <div
            className="relative overflow-hidden"
            style={
              bgImage
                ? {
                    backgroundImage: `url(${bgImage})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    borderRadius: "var(--el-radius, 20px)",
                    padding: "48px 32px",
                    color: "#ffffff",
                  }
                : undefined
            }
          >
            {bgImage ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-slate-950/65"
              />
            ) : null}
            <div className={`relative z-10 flex flex-col gap-5 ${alignCls}`}>
              {settings.badge ? (
                <span
                  className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: bgImage
                      ? "rgba(255,255,255,0.18)"
                      : "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
                    color: bgImage ? "#ffffff" : "var(--el-primary, #1d4ed8)",
                  }}
                >
                  <i className="fa-solid fa-sparkles text-xs" />
                  <span>{settings.badge}</span>
                </span>
              ) : null}

              <h1
                className={`max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl ${
                  centered ? "mx-auto" : ""
                }`}
                style={{ fontFamily: "var(--el-heading-font, inherit)" }}
              >
                {settings.title || settings.heading || t("widgetWelcomeCampus")}
              </h1>

              {settings.subtitle || settings.description ? (
                <p
                  className={`max-w-2xl text-base leading-relaxed sm:text-lg ${
                    centered ? "mx-auto" : ""
                  }`}
                  style={{
                    color: bgImage
                      ? "rgba(255,255,255,0.88)"
                      : "var(--el-muted, #475569)",
                  }}
                >
                  {settings.subtitle || settings.description}
                </p>
              ) : null}

              {(primaryLabel || secondaryLabel) && (
                <div className={`flex flex-wrap items-center gap-3 pt-1 ${btnAlign}`}>
                  {primaryLabel ? (
                    <SmartLink
                      href={primaryHref}
                      isEditor={isEditor}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: "var(--el-primary, #1d4ed8)",
                        borderRadius: getButtonRadius(globalStyles),
                      }}
                    >
                      <span>{primaryLabel}</span>
                      <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                    </SmartLink>
                  ) : null}
                  {secondaryLabel ? (
                    <SmartLink
                      href={secondaryHref}
                      isEditor={isEditor}
                      className="inline-flex items-center gap-2 border px-6 py-3 text-sm font-semibold transition-colors hover:bg-black/5"
                      style={{
                        borderColor: bgImage
                          ? "rgba(255,255,255,0.4)"
                          : "color-mix(in srgb, currentColor 20%, transparent)",
                        borderRadius: getButtonRadius(globalStyles),
                      }}
                    >
                      <span>{secondaryLabel}</span>
                    </SmartLink>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        );
      }

      case "counter":
        return <CounterWidget settings={settings} isEditor={isEditor} />;

      case "progress":
        return <ProgressWidget settings={settings} isEditor={isEditor} />;

      case "testimonial": {
        const rating = Math.min(5, Math.max(0, Number(settings.rating ?? 5)));
        const author = settings.author || settings.name || t("widgetCampusMember");
        const avatar = resolveMediaUrl(settings.avatar || settings.image);
        const initials = author
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase())
          .join("");

        return (
          <div
            className="flex h-full flex-col justify-between gap-5 rounded-[24px] border border-slate-200/80 bg-white p-6 text-slate-900"
            style={{ borderRadius: "var(--el-radius, 24px)" }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <i
                      key={idx}
                      className={`${idx < rating ? "fa-solid" : "fa-regular"} fa-star text-xs`}
                    />
                  ))}
                </div>
                <i
                  className="fa-solid fa-quote-right text-xl opacity-20"
                  style={{ color: "var(--el-primary, #1d4ed8)" }}
                />
              </div>
              <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                &ldquo;{settings.quote || settings.content || settings.text}&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-3 border-t border-slate-100 pt-4">
              {avatar ? (
                <img
                  src={avatar}
                  alt={author}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: "var(--el-primary, #1d4ed8)" }}
                >
                  {initials || "N"}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">{author}</div>
                {settings.role || settings.title ? (
                  <div className="truncate text-xs text-slate-500">
                    {settings.role || settings.title}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        );
      }

      case "accordion":
      case "faq":
        return <AccordionWidget settings={settings} />;

      case "tabs":
        return <TabsWidget settings={settings} />;

      case "pricing":
      case "pricing-card": {
        const highlighted = Boolean(settings.highlighted || settings.featured);
        const accent = settings.accentColor || "var(--el-primary, #1d4ed8)";
        const features = Array.isArray(settings.features) ? settings.features : [];
        const ctaLabel = settings.ctaLabel || settings.buttonText || t("widgetEnrollNow");
        const ctaHref = settings.ctaHref || settings.buttonHref || "#contact";

        return (
          <div
            className={`relative flex h-full flex-col justify-between rounded-[24px] border bg-white p-7 text-slate-900 ${
              highlighted ? "border-2" : "border-slate-200/80"
            }`}
            style={{
              borderColor: highlighted ? accent : undefined,
              borderRadius: "var(--el-radius, 24px)",
            }}
          >
            <div>
              {settings.badge ? (
                <span
                  className="mb-4 inline-flex rounded-full px-3 py-1 text-xs font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {settings.badge}
                </span>
              ) : null}
              <h3
                className="text-xl font-bold text-slate-900"
                style={{ fontFamily: "var(--el-heading-font, inherit)" }}
              >
                {settings.title || settings.name || t("plan")}
              </h3>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                  {settings.price}
                </span>
                {settings.period ? (
                  <span className="text-xs font-medium text-slate-500">
                    {settings.period}
                  </span>
                ) : null}
              </div>
              {settings.description ? (
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {settings.description}
                </p>
              ) : null}

              {features.length > 0 && (
                <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 text-sm">
                  {features.map((feat, idx) => {
                    const text =
                      typeof feat === "string" ? feat : feat?.text || "";
                    const included =
                      typeof feat === "object" && feat !== null
                        ? feat.included !== false
                        : true;
                    return (
                      <li key={idx} className="flex items-start gap-2.5">
                        <i
                          className={`fa-solid mt-0.5 text-xs ${
                            included
                              ? "fa-circle-check text-emerald-600"
                              : "fa-circle-xmark text-slate-300"
                          }`}
                        />
                        <span className={included ? "text-slate-700" : "text-slate-400 line-through"}>
                          {text}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {ctaLabel ? (
              <SmartLink
                href={ctaHref}
                isEditor={isEditor}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: accent,
                  borderRadius: getButtonRadius(globalStyles),
                }}
              >
                <span>{ctaLabel}</span>
                <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
              </SmartLink>
            ) : null}
          </div>
        );
      }

      case "cta": {
        const centered = settings.layout === "centered";
        const primaryLabel =
          settings.primaryLabel || settings.primaryCtaLabel || settings.buttonText;
        const primaryHref =
          settings.primaryHref || settings.primaryCtaHref || settings.buttonHref || "#";
        const secondaryLabel = settings.secondaryLabel || settings.secondaryCtaLabel;
        const secondaryHref =
          settings.secondaryHref || settings.secondaryCtaHref || "#";
        const darkMode = settings.variant === "dark" || settings.variant === "primary";

        return (
          <div
            className={`rounded-[28px] border p-7 sm:p-9 ${
              centered
                ? "flex flex-col items-center text-center gap-5"
                : "flex flex-col justify-between gap-6 lg:flex-row lg:items-center"
            } ${
              settings.variant === "dark"
                ? "border-slate-800 bg-slate-900 text-white"
                : settings.variant === "primary"
                  ? "border-transparent text-white"
                  : "border-slate-200/80 bg-slate-50 text-slate-900"
            }`}
            style={{
              backgroundColor:
                settings.variant === "primary"
                  ? "var(--el-primary, #1d4ed8)"
                  : undefined,
              borderRadius: "var(--el-radius, 28px)",
            }}
          >
            <div className="max-w-2xl space-y-2">
              {settings.eyebrow || settings.badge ? (
                <span
                  className="inline-block text-xs font-semibold"
                  style={{
                    color: darkMode
                      ? "rgba(255,255,255,0.8)"
                      : "var(--el-primary, #1d4ed8)",
                  }}
                >
                  {settings.eyebrow || settings.badge}
                </span>
              ) : null}
              <h3
                className="text-2xl font-bold tracking-tight sm:text-3xl"
                style={{ fontFamily: "var(--el-heading-font, inherit)" }}
              >
                {settings.title || t("widgetReadyGetStarted")}
              </h3>
              {settings.description || settings.subtitle ? (
                <p
                  className={`text-sm leading-relaxed sm:text-base ${
                    darkMode ? "text-white/85" : "text-slate-600"
                  }`}
                >
                  {settings.description || settings.subtitle}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {primaryLabel ? (
                <SmartLink
                  href={primaryHref}
                  isEditor={isEditor}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor:
                      settings.variant === "primary"
                        ? "#ffffff"
                        : "var(--el-primary, #1d4ed8)",
                    color:
                      settings.variant === "primary"
                        ? "var(--el-primary, #1d4ed8)"
                        : "#ffffff",
                    borderRadius: getButtonRadius(globalStyles),
                  }}
                >
                  <span>{primaryLabel}</span>
                  <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                </SmartLink>
              ) : null}
              {secondaryLabel ? (
                <SmartLink
                  href={secondaryHref}
                  isEditor={isEditor}
                  className={`inline-flex items-center gap-2 border px-5 py-3 text-sm font-semibold transition-colors ${
                    darkMode
                      ? "border-white/30 text-white hover:bg-white/10"
                      : "border-slate-300 text-slate-800 hover:bg-slate-100"
                  }`}
                  style={{ borderRadius: getButtonRadius(globalStyles) }}
                >
                  <span>{secondaryLabel}</span>
                </SmartLink>
              ) : null}
            </div>
          </div>
        );
      }

      case "alert":
        return <AlertWidget settings={settings} isEditor={isEditor} />;

      case "social-icons": {
        const items = Array.isArray(settings.items || settings.links)
          ? settings.items || settings.links
          : [];
        const alignCls =
          ALIGN_FLEX_CLASS[settings.alignment || settings.align] || "justify-start";
        const sizeCls =
          settings.size === "sm"
            ? "h-8 w-8 text-xs"
            : settings.size === "lg"
              ? "h-11 w-11 text-base"
              : "h-9 w-9 text-sm";
        const shapeCls =
          settings.shape === "square"
            ? "rounded-none"
            : settings.shape === "rounded"
              ? "rounded-2xl"
              : "rounded-full";

        return (
          <div className={`flex flex-wrap items-center gap-2.5 ${alignCls}`}>
            {items.map((item, idx) => {
              const platform = item?.platform || item?.network || item?.icon || "globe";
              const iconCls = resolveIconClass(platform, "fa-solid fa-globe");
              const href = item?.url || item?.href || "#";
              const isGhost = settings.shape === "ghost";
              return (
                <SmartLink
                  key={idx}
                  href={href}
                  isEditor={isEditor}
                  openInNewTab
                  className={`inline-flex items-center justify-center leading-none transition-[transform,color,background-color,border-color] hover:-translate-y-0.5 ${sizeCls} ${shapeCls} ${
                    isGhost
                      ? "bg-transparent hover:bg-black/5"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-[var(--el-primary,#1d4ed8)] hover:bg-[var(--el-primary,#1d4ed8)] hover:text-white"
                  }`}
                  style={
                    isGhost
                      ? { color: "var(--el-primary, #1d4ed8)" }
                      : undefined
                  }
                >
                  <span className="sr-only">{item?.label || platform}</span>
                  <i className={iconCls} aria-hidden="true" />
                </SmartLink>
              );
            })}
          </div>
        );
      }

      case "map": {
        const height = Number(settings.height ?? 320);
        const query = settings.address
          ? encodeURIComponent(settings.address)
          : settings.latitude && settings.longitude
            ? `${settings.latitude},${settings.longitude}`
            : "";
        const zoom = Number(settings.zoom ?? 14);
        const embedSrc =
          settings.embedUrl ||
          (query
            ? `https://maps.google.com/maps?q=${query}&z=${zoom}&output=embed`
            : "");

        return (
          <div
            className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white"
            style={{ borderRadius: "var(--el-radius, 24px)" }}
          >
            {embedSrc ? (
              <iframe
                src={embedSrc}
                title={settings.title || t("widgetCampusLocationMap")}
                style={{ height: `${height}px` }}
                className="w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div
                style={{ height: `${height}px` }}
                className="flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500"
              >
                <i className="fa-solid fa-location-dot text-2xl" />
                <span className="text-xs">{t("widgetEnterAddress")}</span>
              </div>
            )}
            {(settings.title || settings.address) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <i
                    className="fa-solid fa-location-dot"
                    style={{ color: "var(--el-primary, #1d4ed8)" }}
                  />
                  <span>{settings.title || t("widgetLocation")}</span>
                </div>
                {settings.address ? <span>{settings.address}</span> : null}
              </div>
            )}
          </div>
        );
      }

      case "contact-form":
        return (
          <ContactFormWidget
            settings={settings}
            school={school}
            liveData={liveData}
            isEditor={isEditor}
          />
        );

      case "gallery":
        return <GalleryWidget settings={settings} isEditor={isEditor} />;

      case "html": {
        const raw = settings.code ?? settings.html ?? settings.content ?? "";
        const safeHtml =
          settings.sandboxed === false ? raw : sanitizeHtml(raw);
        return (
          <div
            className="w-full overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        );
      }

      case "inner-section": {
        const nestedColumns = Array.isArray(widget.columns || settings.columns)
          ? widget.columns || settings.columns
          : null;
        const gap = settings.gap || "16px";
        const alignMap = {
          stretch: "items-stretch",
          start: "items-start",
          top: "items-start",
          center: "items-center",
          end: "items-end",
          bottom: "items-end",
        };
        const vAlignCls = alignMap[settings.verticalAlign] || "items-stretch";

        if (nestedColumns && nestedColumns.length > 0) {
          const gridTemplate =
            device === "mobile"
              ? "1fr"
              : nestedColumns
                  .map((col) => `${Math.max(10, Number(col?.width || 100))}fr`)
                  .join(" ");
          return (
            <div
              className={`grid ${vAlignCls}`}
              style={{ gridTemplateColumns: gridTemplate, gap }}
            >
              {nestedColumns.map((col, cIdx) => (
                <div
                  key={col?.id || cIdx}
                  className="flex min-w-0 flex-col gap-4"
                  style={compileElementStyles(col?.styles || {}, device).style}
                >
                  {(col?.widgets || []).map((childWidget, wIdx) => (
                    <WidgetRenderer
                      key={childWidget?.id || wIdx}
                      widget={childWidget}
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
              ))}
            </div>
          );
        }

        const innerCards = Array.isArray(settings.items) ? settings.items : [];
        const colCount = Math.min(4, Math.max(2, Number(settings.columnsCount ?? 2)));
        return (
          <div
            className={`grid ${getGridClass(colCount, device)} ${vAlignCls}`}
            style={{ gap }}
          >
            {innerCards.map((card, idx) => (
              <div
                key={idx}
                className="rounded-[20px] border border-slate-200/80 bg-white p-5"
                style={{ borderRadius: "var(--el-radius, 20px)" }}
              >
                {card?.title ? (
                  <h4
                    className="text-base font-bold text-slate-900"
                    style={{ fontFamily: "var(--el-heading-font, inherit)" }}
                  >
                    {card.title}
                  </h4>
                ) : null}
                {card?.description ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {card.description}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        );
      }

      case "live-departments": {
        const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 3)));
        const limit = Math.max(1, Number(settings.limit ?? 6));
        const rawList = Array.isArray(liveData?.departments)
          ? liveData.departments
          : [];
        const items =
          rawList.length > 0
            ? rawList.slice(0, limit)
            : isEditor
              ? [
                  {
                    id: "preview-1",
                    name: "General School",
                    slug: "school",
                    icon: "GraduationCap",
                    accent_color: "#1d4ed8",
                    description: "K-12 academic tutoring and national exam preparation.",
                  },
                  {
                    id: "preview-2",
                    name: "Language Academy",
                    slug: "academy",
                    icon: "Languages",
                    accent_color: "#0ea5e9",
                    description: "CEFR immersion programs and international certifications.",
                  },
                  {
                    id: "preview-3",
                    name: "Dawarat & Workshops",
                    slug: "dawarat",
                    icon: "Sparkles",
                    accent_color: "#f59e0b",
                    description: "Intensive revision bootcamps and amphitheater seminars.",
                  },
                ]
              : [];

        if (items.length === 0) {
          return <DynamicEmptyBanner label={t("navDepartments")} isEditor={isEditor} />;
        }

        return (
          <div className={`grid gap-5 ${getGridClass(cols, device)}`}>
            {items.map((dept) => {
              const accent = dept.accent_color || "var(--el-primary, #1d4ed8)";
              const href =
                school?.slug && dept.slug
                  ? `/s/${school.slug}/${dept.slug}`
                  : "#";
              return (
                <div
                  key={dept.id || dept.slug}
                  className="group flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-6 text-slate-900 transition-[transform,border-color] hover:-translate-y-0.5 hover:border-slate-300"
                  style={{ borderRadius: "var(--el-radius, 24px)" }}
                >
                  <div>
                    <div
                      className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl text-lg"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
                        color: accent,
                      }}
                    >
                      <i className={resolveIconClass(dept.icon, "fa-solid fa-building-columns")} />
                    </div>
                    <h3
                      className="text-lg font-bold text-slate-900"
                      style={{ fontFamily: "var(--el-heading-font, inherit)" }}
                    >
                      {dept.name}
                    </h3>
                    {settings.showDescription !== false && dept.description ? (
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                        {dept.description}
                      </p>
                    ) : null}
                  </div>
                  {settings.showActionLink !== false && (
                    <SmartLink
                      href={href}
                      isEditor={isEditor}
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
                      style={{ color: accent }}
                    >
                      <span>{settings.ctaLabel || t("widgetViewDepartment")}</span>
                      <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                    </SmartLink>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case "live-groups": {
        const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 3)));
        const limit = Math.max(1, Number(settings.limit ?? 6));
        const rawGroups = Array.isArray(liveData?.groups) ? liveData.groups : [];
        const filtered = settings.departmentId
          ? rawGroups.filter((g) => String(g.department_id) === String(settings.departmentId))
          : rawGroups;
        const items =
          filtered.length > 0
            ? filtered.slice(0, limit)
            : isEditor
              ? [
                  {
                    id: "preview-g1",
                    name: "Mathematics BAC Scientific A",
                    module: "Mathematics",
                    price_per_month: 3500,
                    capacity: 24,
                    nb_session: 4,
                    level: { education: "High School", year: "3AS" },
                    teacher: { user: { firstname: "Karim", lastname: "Ziani" } },
                  },
                  {
                    id: "preview-g2",
                    name: "English B2 Conversation Cohort",
                    module: "English",
                    price_per_month: 4000,
                    capacity: 15,
                    nb_session: 8,
                    level: { education: "Academy", year: "B2" },
                    teacher: { user: { firstname: "Salma", lastname: "Haddad" } },
                  },
                ]
              : [];

        if (items.length === 0) {
          return <DynamicEmptyBanner label={t("builderGroups")} isEditor={isEditor} />;
        }

        return (
          <div className="space-y-4">
            {settings.title ? (
              <h3
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "var(--el-heading-font, inherit)" }}
              >
                {settings.title}
              </h3>
            ) : null}
            <div className={`grid gap-5 ${getGridClass(cols, device)}`}>
              {items.map((g) => {
                const teacherName = g.teacher?.user
                  ? `${g.teacher.user.firstname || ""} ${g.teacher.user.lastname || ""}`.trim()
                  : "";
                const levelText = formatLevelLabel(g.level);
                return (
                  <div
                    key={g.id}
                    className="flex flex-col justify-between rounded-[24px] border border-slate-200/80 bg-white p-5 text-slate-900 transition-colors hover:border-slate-300"
                    style={{ borderRadius: "var(--el-radius, 24px)" }}
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {g.module ? (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor:
                                "color-mix(in srgb, var(--el-primary, #1d4ed8) 12%, transparent)",
                              color: "var(--el-primary, #1d4ed8)",
                            }}
                          >
                            {g.module}
                          </span>
                        ) : null}
                        {g.price_per_month ? (
                          <span className="text-sm font-extrabold text-slate-900">
                            {formatPrice(g.price_per_month)}
                            <span className="text-xs font-normal text-slate-500">/{t("widgetMoShort")}</span>
                          </span>
                        ) : null}
                      </div>
                      <h4 className="text-base font-bold text-slate-900">{g.name}</h4>
                      {levelText ? (
                        <p className="text-xs font-medium text-slate-500">{levelText}</p>
                      ) : null}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-slate-600">
                        {teacherName ? (
                          <span className="inline-flex items-center gap-1.5">
                            <i className="fa-solid fa-chalkboard-user text-slate-400" />
                            {teacherName}
                          </span>
                        ) : null}
                        {settings.showSchedule !== false && g.nb_session ? (
                          <span className="inline-flex items-center gap-1.5">
                            <i className="fa-solid fa-clock text-slate-400" />
                            {t("widgetSessionsCount", { count: g.nb_session })}
                          </span>
                        ) : null}
                        {settings.showCapacity !== false && g.capacity ? (
                          <span className="inline-flex items-center gap-1.5">
                            <i className="fa-solid fa-users text-slate-400" />
                            {t("programSeatsCount", { count: g.capacity })}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <SmartLink
                      href={
                        school?.slug
                          ? `/group/${g.id}?school=${encodeURIComponent(school.slug)}`
                          : `/group/${g.id}`
                      }
                      isEditor={isEditor}
                      className="mt-5 inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: "var(--el-primary, #1d4ed8)",
                        borderRadius: getButtonRadius(globalStyles),
                      }}
                    >
                      <span>{settings.ctaLabel || t("widgetJoinGroup")}</span>
                      <i className="fa-solid fa-arrow-right text-xs rtl:rotate-180" />
                    </SmartLink>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case "live-teachers": {
        const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 3)));
        const limit = Math.max(1, Number(settings.limit ?? 6));
        const rawTeachers = Array.isArray(liveData?.teachers) ? liveData.teachers : [];
        const filtered = settings.departmentId
          ? rawTeachers.filter(
              (t) => String(t.department_id) === String(settings.departmentId)
            )
          : rawTeachers;
        const items =
          filtered.length > 0
            ? filtered.slice(0, limit)
            : isEditor
              ? [
                  {
                    id: "preview-t1",
                    firstname: "Nadia",
                    lastname: "Bouchama",
                    teacher: { modules: "Physics & Chemistry", levels: "High School • BAC" },
                  },
                  {
                    id: "preview-t2",
                    firstname: "Omar",
                    lastname: "Taleb",
                    teacher: { modules: "Full-Stack Web Engineering", levels: "Vocational Track" },
                  },
                  {
                    id: "preview-t3",
                    firstname: "Lina",
                    lastname: "Ferhat",
                    teacher: { modules: "IELTS & Academic English", levels: "CEFR B1–C2" },
                  },
                ]
              : [];

        if (items.length === 0) {
          return <DynamicEmptyBanner label={t("teachers")} isEditor={isEditor} />;
        }

        return (
          <div className="space-y-4">
            {settings.title ? (
              <h3
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: "var(--el-heading-font, inherit)" }}
              >
                {settings.title}
              </h3>
            ) : null}
            <div className={`grid gap-5 ${getGridClass(cols, device)}`}>
              {items.map((teacherUser) => {
                const fullName =
                  `${teacherUser.firstname || ""} ${teacherUser.lastname || ""}`.trim() ||
                  t("widgetCampusInstructor");
                const initials = fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase())
                  .join("");
                const modules = teacherUser.teacher?.modules;
                const levels = teacherUser.teacher?.levels;
                return (
                  <SmartLink
                    key={teacherUser.id}
                    href="/our-teachers"
                    isEditor={isEditor}
                    className="flex items-start gap-4 rounded-[24px] border border-slate-200/80 bg-white p-5 text-slate-900 transition-colors hover:border-slate-300"
                    style={{ borderRadius: "var(--el-radius, 24px)" }}
                  >
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-bold text-white"
                      style={{ backgroundColor: "var(--el-primary, #1d4ed8)" }}
                    >
                      {initials || "T"}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="truncate text-base font-bold text-slate-900">
                        {fullName}
                      </h4>
                      {settings.showSpecialty !== false && modules ? (
                        <p
                          className="text-xs font-semibold"
                          style={{ color: "var(--el-primary, #1d4ed8)" }}
                        >
                          {modules}
                        </p>
                      ) : null}
                      {settings.showBio !== false && levels ? (
                        <p className="text-xs text-slate-500">{levels}</p>
                      ) : null}
                    </div>
                  </SmartLink>
                );
              })}
            </div>
          </div>
        );
      }

      case "live-dawarat": {
        const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 3)));
        const limit = Math.max(1, Number(settings.limit ?? 6));
        const rawList = Array.isArray(liveData?.dawarat) ? liveData.dawarat : [];
        const filtered = settings.departmentId
          ? rawList.filter((d) => String(d.department_id) === String(settings.departmentId))
          : rawList;
        const items =
          filtered.length > 0
            ? filtered.slice(0, limit)
            : isEditor
              ? [
                  {
                    id: "preview-d1",
                    name: "Final BAC Physics Marathon",
                    module: "Physics",
                    capacity: 120,
                    price_per_month: 1500,
                    amphi: { name: "Main Amphitheater A", capacity: 120 },
                  },
                  {
                    id: "preview-d2",
                    name: "TCF & IELTS Speaking Intensive",
                    module: "Languages",
                    capacity: 60,
                    price_per_month: 2000,
                    amphi: { name: "Seminar Hall B", capacity: 60 },
                  },
                ]
              : [];

        if (items.length === 0) {
          return <DynamicEmptyBanner label={t("widgetDawaratWorkshops")} isEditor={isEditor} />;
        }

        return (
          <div className={`grid gap-5 ${getGridClass(cols, device)}`}>
            {items.map((d) => {
              const photo = resolveMediaUrl(
                d.photos?.[0]?.path || d.photos?.[0]?.url
              );
              const seats = d.amphi?.capacity ?? d.capacity;
              return (
                <div
                  key={d.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-slate-200/80 bg-white text-slate-900 transition-colors hover:border-slate-300"
                  style={{ borderRadius: "var(--el-radius, 24px)" }}
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full bg-slate-100">
                      {photo ? (
                        <img
                          src={photo}
                          alt={d.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <i className="fa-solid fa-microphone-lines text-3xl" />
                        </div>
                      )}
                      {d.module ? (
                        <span
                          className="absolute start-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold text-white"
                          style={{ backgroundColor: "var(--el-primary, #1d4ed8)" }}
                        >
                          {d.module}
                        </span>
                      ) : null}
                    </div>
                    <div className="space-y-2 p-5">
                      <h4 className="text-base font-bold text-slate-900">{d.name}</h4>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        {d.amphi?.name ? (
                          <span className="inline-flex items-center gap-1">
                            <i className="fa-solid fa-building" />
                            {d.amphi.name}
                          </span>
                        ) : null}
                        {settings.showSeatsRemaining !== false && seats ? (
                          <span className="inline-flex items-center gap-1">
                            <i className="fa-solid fa-chair" />
                            {t("programSeatsCount", { count: seats })}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
                    {settings.showPrice !== false ? (
                      <span className="text-sm font-extrabold text-slate-900">
                        {d.price_per_month ? formatPrice(d.price_per_month) : t("widgetFree")}
                      </span>
                    ) : (
                      <span />
                    )}
                    <SmartLink
                      href={`/dawarat/${d.id}/register`}
                      isEditor={isEditor}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: "var(--el-primary, #1d4ed8)",
                        borderRadius: getButtonRadius(globalStyles),
                      }}
                    >
                      <span>{settings.ctaLabel || t("widgetReserveTicket")}</span>
                      <i className="fa-solid fa-ticket text-xs" />
                    </SmartLink>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case "live-library": {
        const cols = Math.min(4, Math.max(1, Number(settings.columns ?? 4)));
        const limit = Math.max(1, Number(settings.limit ?? 8));
        const rawProducts = Array.isArray(liveData?.products) ? liveData.products : [];
        const filtered = settings.category
          ? rawProducts.filter((p) =>
              String(p.level || p.tags || "")
                .toLowerCase()
                .includes(String(settings.category).toLowerCase())
            )
          : rawProducts;
        const items =
          filtered.length > 0
            ? filtered.slice(0, limit)
            : isEditor
              ? [
                  {
                    id: "preview-p1",
                    name: "BAC Mathematics Solved Annales 2026",
                    level: "3AS Scientific",
                    price: 950,
                    qte: 18,
                  },
                  {
                    id: "preview-p2",
                    name: "Oxford Academic Writing Workbook",
                    level: "B2–C1 English",
                    price: 1200,
                    qte: 9,
                  },
                  {
                    id: "preview-p3",
                    name: "Algorithmic Problem Solving Guide",
                    level: "Vocational IT",
                    price: 1600,
                    qte: 12,
                  },
                  {
                    id: "preview-p4",
                    name: "Complete Physics Formula Compendium",
                    level: "High School",
                    price: 700,
                    qte: 25,
                  },
                ]
              : [];

        if (items.length === 0) {
          return <DynamicEmptyBanner label={t("libraryProductsLabel")} isEditor={isEditor} />;
        }

        return (
          <div className={`grid gap-5 ${getGridClass(cols, device)}`}>
            {items.map((p) => {
              const photo = resolveMediaUrl(
                p.photos?.[0]?.path ||
                  p.photos?.[0]?.url ||
                  p.pictures?.[0]?.path ||
                  p.pictures?.[0]?.url
              );
              const inStock = Number(p.qte ?? 1) > 0;
              return (
                <div
                  key={p.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-slate-200/80 bg-white text-slate-900 transition-colors hover:border-slate-300"
                  style={{ borderRadius: "var(--el-radius, 24px)" }}
                >
                  <div>
                    <div className="relative aspect-[4/3] w-full bg-slate-100">
                      {photo ? (
                        <img
                          src={photo}
                          alt={p.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-400">
                          <i className="fa-solid fa-book-open text-3xl" />
                        </div>
                      )}
                      {settings.showLevelBadge !== false && p.level ? (
                        <span className="absolute start-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                          {p.level}
                        </span>
                      ) : null}
                    </div>
                    <div className="space-y-1.5 p-4">
                      <h4 className="line-clamp-2 text-sm font-bold text-slate-900">
                        {p.name}
                      </h4>
                      <span
                        className={`inline-block text-xs font-semibold ${
                          inStock ? "text-emerald-600" : "text-rose-500"
                        }`}
                      >
                        {inStock ? t("widgetInStock") : t("widgetOutOfStock")}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
                    {settings.showPrice !== false ? (
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatPrice(p.price)}
                      </span>
                    ) : (
                      <span />
                    )}
                    <SmartLink
                      href={`/products/${p.id}`}
                      isEditor={isEditor}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: "var(--el-primary, #1d4ed8)",
                        borderRadius: getButtonRadius(globalStyles),
                      }}
                    >
                      <span>{settings.ctaLabel || t("widgetOrderItem")}</span>
                    </SmartLink>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      default:
        return (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            {t("widgetUnsupported")} <code>{type}</code>
          </div>
        );
    }
  };

  return (
    <div
      data-el-id={widget.id}
      style={compiledStyle}
      onClick={handleWrapperClick}
      className={`min-w-0 w-full ${visibilityClass} ${animationClass}`.trim()}
    >
      {renderContent()}
    </div>
  );
}

export default WidgetRenderer;
