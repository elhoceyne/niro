import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Building2, Search, X } from "lucide-react";
import { ActionButton } from "@/Components/Resilience/ActionButton";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { InlineSpinner } from "@/Components/Resilience/Skeletons";
export { ActionTooltip } from "@/Components/UI/ActionTooltip";
export { DataTable } from "@/Components/UI/DataTable";
export { Dialog } from "@/Components/UI/Dialog";

const DETAIL_TONES = {
  neutral: "text-muted",
  success: "text-emerald-700 dark:text-emerald-400",
  warning: "text-amber-700 dark:text-amber-400",
  danger: "text-red-700 dark:text-red-400",
  primary: "text-primary",
};

const BADGE_TONES = {
  neutral: "border-md-outline-variant bg-md-surface-container text-muted",
  primary: "border-primary/25 bg-md-primary-container text-md-on-primary-container",
  success: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warning: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  danger: "border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-400",
  info: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

const ICON_BUTTON_TONES = {
  neutral:
    "border-md-outline-variant bg-md-surface-low text-foreground hover:border-md-outline hover:bg-md-surface-highest",
  primary:
    "border-primary/30 bg-md-primary-container/60 text-primary hover:border-primary/50 hover:bg-md-primary-container",
  info: "border-info/30 bg-info/10 text-info hover:border-info/50 hover:bg-info/20",
  warning:
    "border-warning/30 bg-warning/10 text-warning hover:border-warning/50 hover:bg-warning/20",
  danger:
    "border-danger/30 bg-danger/10 text-danger hover:border-danger/50 hover:bg-danger/20",
  success:
    "border-success/30 bg-success/10 text-success hover:border-success/50 hover:bg-success/20",
};

const ICON_BUTTON_SIZES = {
  sm: "h-7 w-7 text-xs rounded-full active:rounded-lg",
  md: "h-8 w-8 text-xs rounded-full active:rounded-xl",
  lg: "h-9 w-9 text-sm rounded-full active:rounded-xl",
};

const ROW_TONES = {
  default: "bg-md-surface-lowest hover:bg-md-surface-low",
  selected: "bg-md-primary-container/50 hover:bg-md-primary-container/75",
  danger: "bg-danger/10 hover:bg-danger/15",
  warning: "bg-warning/10 hover:bg-warning/15",
  success: "bg-success/10 hover:bg-success/15",
  group: "bg-md-surface-container font-semibold hover:bg-md-surface-high",
};

export function SectionHeader({ title, subtitle, action, className = "" }) {
  return (
    <div
      className={`flex flex-col justify-between gap-4 border-b border-md-outline-variant pb-5 sm:flex-row sm:items-end ${className}`}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-foreground sm:text-3xl">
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
  dataLabel,
  className = "",
}) {
  const toneClass = DETAIL_TONES[detailTone] || DETAIL_TONES.neutral;
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      data-label={dataLabel || (typeof label === "string" ? label : undefined)}
      className={`w-full rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 text-start transition-colors ${
        onClick
          ? "hover:border-primary/50 hover:bg-md-surface-container focus-visible:outline-2 focus-visible:outline-primary"
          : ""
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-muted" /> : null}
      </div>
      <div className="font-mono-num mt-1.5 text-3xl font-bold tracking-tight text-foreground">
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
      className={`inline-flex flex-wrap items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1 ${className}`}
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
            data-label={item.dataLabel || item.id}
            onClick={() => onChange?.(item.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium leading-none whitespace-nowrap transition-[border-radius,background-color,color] active:rounded-xl ${
              active
                ? "border-md-outline-variant/60 bg-md-secondary-container text-md-on-secondary-container"
                : "border-transparent text-muted hover:text-foreground"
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
      className={`rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 px-6 py-12 text-center ${className}`}
    >
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted">{description}</p>
      {actionLabel && onAction ? (
        <ActionButton
          type="button"
          onClick={onAction}
          className="mt-4"
        >
          {actionLabel}
        </ActionButton>
      ) : null}
    </div>
  );
}

export function StatusBadge({ tone = "neutral", children, className = "", dataLabel, ...rest }) {
  const cls = BADGE_TONES[tone] || BADGE_TONES.neutral;
  return (
    <span
      data-label={rest["data-label"] || dataLabel}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls} ${className}`}
      {...rest}
    >
      {children}
    </span>
  );
}

export function IconButton({
  icon,
  children,
  tone = "neutral",
  size = "md",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  title,
  tooltip,
  tooltipDescription,
  tooltipPlacement = "top",
  "aria-label": ariaLabel,
  dataLabel,
  "data-label": dataLabelAttr,
  onClick,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const toneCls = ICON_BUTTON_TONES[tone] || ICON_BUTTON_TONES.neutral;
  const sizeCls = ICON_BUTTON_SIZES[size] || ICON_BUTTON_SIZES.md;
  const resolvedLabel = ariaLabel || title || tooltip;
  const resolvedTooltip = tooltip ?? resolvedLabel;

  const handleClick = (event) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  const buttonEl = (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading ? "true" : undefined}
      aria-label={resolvedLabel}
      data-label={dataLabelAttr || dataLabel || resolvedLabel || undefined}
      title={resolvedTooltip ? undefined : title}
      onClick={handleClick}
      className={`inline-flex shrink-0 items-center justify-center border leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${sizeCls} ${toneCls} ${className}`}
      {...rest}
    >
      {loading ? (
        <InlineSpinner className="h-3.5 w-3.5" />
      ) : (
        children ?? icon
      )}
    </button>
  );

  return (
    <ActionTooltip
      label={resolvedTooltip}
      description={tooltipDescription}
      placement={tooltipPlacement}
    >
      {buttonEl}
    </ActionTooltip>
  );
}

export function DataTableShell({
  header,
  toolbar,
  footer,
  children,
  className = "",
  tableWrapperClassName = "",
}) {
  return (
    <div
      className={`w-full overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest ${className}`}
    >
      {header ? (
        <div className="border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
          {header}
        </div>
      ) : null}
      {toolbar ? (
        <div className="border-b border-md-outline-variant bg-md-surface-low/40 px-5 py-3.5">
          {toolbar}
        </div>
      ) : null}
      <div className={`w-full overflow-x-auto ${tableWrapperClassName}`}>
        {children}
      </div>
      {footer ? (
        <div className="border-t border-md-outline-variant bg-md-surface-low/50 px-5 py-3.5">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export function Table({ children, className = "", ...rest }) {
  return (
    <table
      className={`w-full border-collapse text-start text-sm ${className}`}
      {...rest}
    >
      {children}
    </table>
  );
}

export function TableHead({ children, className = "", ...rest }) {
  return (
    <thead
      className={`border-b border-md-outline-variant bg-md-surface-container/85 text-xs font-medium text-muted whitespace-nowrap ${className}`}
      {...rest}
    >
      {children}
    </thead>
  );
}

export function TableHeaderCell({
  children,
  align = "start",
  sortable = false,
  active = false,
  sortDirection = "asc",
  onSort,
  className = "",
  ...rest
}) {
  const alignCls =
    align === "end"
      ? "text-end"
      : align === "center"
        ? "text-center"
        : "text-start";

  return (
    <th
      className={`px-4 py-3 align-middle font-medium ${alignCls} ${className}`}
      {...rest}
    >
      {sortable && onSort ? (
        <button
          type="button"
          onClick={onSort}
          className="inline-flex items-center gap-1.5 font-medium text-muted transition-colors hover:text-foreground"
        >
          <span>{children}</span>
          <i
            className={
              active
                ? sortDirection === "asc"
                  ? "fa-solid fa-arrow-up-short-wide text-primary"
                  : "fa-solid fa-arrow-down-wide-short text-primary"
                : "fa-solid fa-sort text-xs opacity-60"
            }
            aria-hidden="true"
          />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function TableBody({ children, className = "", ...rest }) {
  return (
    <tbody className={`divide-y divide-border ${className}`} {...rest}>
      {children}
    </tbody>
  );
}

export function TableRow({
  children,
  tone = "default",
  className = "",
  ...rest
}) {
  const toneCls = ROW_TONES[tone] || ROW_TONES.default;
  return (
    <tr className={`transition-colors ${toneCls} ${className}`} {...rest}>
      {children}
    </tr>
  );
}

export function TableCell({
  children,
  align = "start",
  nowrap = true,
  className = "",
  ...rest
}) {
  const alignCls =
    align === "end"
      ? "text-end"
      : align === "center"
        ? "text-center"
        : "text-start";
  return (
    <td
      className={`px-4 py-3 align-middle text-sm text-foreground ${
        nowrap ? "whitespace-nowrap" : ""
      } ${alignCls} ${className}`}
      {...rest}
    >
      {children}
    </td>
  );
}

export function TableActionsCell({
  children,
  align = "end",
  className = "",
  ...rest
}) {
  const alignCls = align === "start" ? "text-start" : "text-end";
  const flexJustify = align === "start" ? "justify-start" : "justify-end";
  return (
    <td
      className={`px-4 py-2.5 align-middle whitespace-nowrap ${alignCls} ${className}`}
      {...rest}
    >
      <div className={`inline-flex items-center gap-1.5 ${flexJustify}`}>
        {children}
      </div>
    </td>
  );
}

export function TableEmptyRow({ colSpan = 1, children, className = "" }) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className={`px-4 py-10 text-center text-sm text-muted ${className}`}
      >
        {children}
      </td>
    </tr>
  );
}

export function TablePagination({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  disabled = false,
  className = "",
  prevLabel,
  nextLabel,
}) {
  const { t } = useTranslation();
  const resolvedPrevLabel = prevLabel ?? t("previous");
  const resolvedNextLabel = nextLabel ?? t("next");
  const safeTotal = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.max(1, Number(currentPage) || 1);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <span className="font-mono-num text-xs text-muted">
        {t("paginationPageOf", {
          defaultValue: "Page {{page}} / {{total}}",
          page: safePage,
          total: safeTotal,
        })}
      </span>
      <div className="inline-flex items-center gap-2">
        <ActionButton
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || safePage <= 1}
          onClick={() => onPageChange?.(safePage - 1)}
        >
          <i className="fa-solid fa-chevron-left text-xs rtl:rotate-180" aria-hidden="true" />
          <span>{resolvedPrevLabel}</span>
        </ActionButton>
        <ActionButton
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || safePage >= safeTotal}
          onClick={() => onPageChange?.(safePage + 1)}
        >
          <span>{resolvedNextLabel}</span>
          <i className="fa-solid fa-chevron-right text-xs rtl:rotate-180" aria-hidden="true" />
        </ActionButton>
      </div>
    </div>
  );
}

export function SearchInput({
  id,
  value = "",
  onChange,
  placeholder,
  className = "",
  inputClassName = "",
  ariaLabel,
  dataLabel,
  "data-label": dataLabelAttr,
}) {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder ?? t("searchPlaceholder");
  return (
    <div
      className={`flex h-9 w-full items-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground transition-colors focus-within:border-primary focus-within:bg-md-surface-lowest focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-primary/25 ${className}`}
    >
      <Search className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
      <input
        id={id}
        type="text"
        value={value}
        aria-label={ariaLabel || resolvedPlaceholder}
        data-label={dataLabelAttr || dataLabel || ariaLabel || resolvedPlaceholder}
        placeholder={resolvedPlaceholder}
        onChange={(event) => onChange?.(event.target.value, event)}
        className={`w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none ${inputClassName}`}
      />
      {value ? (
        <ActionTooltip label={t("clearSearchAria", { defaultValue: "Clear search" })}>
          <button
            type="button"
            aria-label={t("clearSearchAria", { defaultValue: "Clear search" })}
            data-label="clear-search"
            onClick={() => onChange?.("")}
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-md-surface-highest hover:text-foreground"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </ActionTooltip>
      ) : null}
    </div>
  );
}
