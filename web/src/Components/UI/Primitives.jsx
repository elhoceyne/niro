import React, { useState } from "react";
import { Building2 } from "lucide-react";

const DETAIL_TONES = {
  neutral: "text-muted",
  success: "text-emerald-700 dark:text-emerald-400",
  warning: "text-amber-700 dark:text-amber-400",
  danger: "text-red-700 dark:text-red-400",
  primary: "text-primary",
};

const BADGE_TONES = {
  neutral: "border-border bg-surface-elevated text-muted",
  primary: "border-primary/25 bg-primary/10 text-primary",
  success: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warning: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  danger: "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400",
  info: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

export function SectionHeader({ title, subtitle, action, className = "" }) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end ${className}`}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-2xl text-sm text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{action}</div>
      ) : null}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  detail,
  detailTone = "neutral",
  onClick,
  icon: Icon,
  className = "",
}) {
  const toneClass = DETAIL_TONES[detailTone] || DETAIL_TONES.neutral;
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`w-full rounded-lg border border-border bg-surface p-5 text-start transition-colors ${
        onClick
          ? "hover:border-primary/50 hover:bg-surface-elevated/40 focus-visible:outline-2 focus-visible:outline-primary"
          : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-muted" /> : null}
      </div>
      <div className="font-mono-num mt-2 text-2xl font-bold tracking-tight text-foreground">
        {value}
      </div>
      {detail ? (
        <div className={`mt-2 text-xs ${toneClass}`}>{detail}</div>
      ) : null}
    </Wrapper>
  );
}

export function SegmentedTabs({
  items = [],
  activeId,
  onChange,
  className = "",
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 rounded-md bg-surface-elevated p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              active
                ? "bg-surface text-foreground shadow-2xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackTitle,
  ...rest
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-surface-elevated p-4 text-muted ${className}`}
      >
        <Building2 className="mb-1.5 h-6 w-6 opacity-60" />
        <span className="text-center text-xs font-medium">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      {...rest}
    />
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className = "",
}) {
  return (
    <div
      className={`rounded-lg border border-dashed border-border bg-surface-elevated/40 px-6 py-12 text-center ${className}`}
    >
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function StatusBadge({ tone = "neutral", children, className = "" }) {
  const cls = BADGE_TONES[tone] || BADGE_TONES.neutral;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls} ${className}`}
    >
      {children}
    </span>
  );
}
