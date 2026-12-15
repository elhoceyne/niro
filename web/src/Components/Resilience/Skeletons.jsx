import React from "react";
import { useTranslation } from "react-i18next";

export function InlineSpinner({ className = "h-4 w-4", label }) {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t("commonLoading", { defaultValue: "Loading..." });
  return (
    <span
      className="inline-flex items-center justify-center gap-2 leading-none"
      role="status"
      aria-label={resolvedLabel}
    >
      <svg
        className={`animate-spin ${className}`}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
        />
      </svg>
    </span>
  );
}

export function PageLoader({ label }) {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t("commonLoadingNiro", { defaultValue: "Loading Niro..." });
  return (
    <div className="flex min-h-[65vh] w-full flex-col items-center justify-center gap-4 bg-md-surface px-6 py-16 text-foreground">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
        <InlineSpinner className="h-6 w-6" label={resolvedLabel} />
      </div>
      <p className="text-sm font-medium text-muted">{resolvedLabel}</p>
    </div>
  );
}

export function SectionLoader({ label }) {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t("commonLoading", { defaultValue: "Loading..." });
  return (
    <div className="flex min-h-[180px] w-full flex-col items-center justify-center gap-2.5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 text-muted">
      <InlineSpinner className="h-5 w-5 text-primary" label={resolvedLabel} />
      <span className="text-xs font-medium">{resolvedLabel}</span>
    </div>
  );
}

const ROW_WIDTHS = ["w-3/4", "w-5/6", "w-2/3", "w-4/5", "w-1/2"];

export function TableSkeleton({
  rows = 6,
  columns = 5,
  showToolbar = false,
  showHeader = true,
  compact = false,
  hasActions = true,
  bare = false,
  className = "",
}) {
  const safeCols = Math.max(1, Number(columns) || 5);
  const safeRows = Math.max(1, Number(rows) || 6);
  const cellPad = compact ? "px-4 py-2.5" : "px-4 py-3";

  const content = (
    <>
      {showToolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-3.5">
          <div className="h-5 w-36 rounded-full bg-skeleton" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-48 rounded-full bg-skeleton" />
            <div className="h-9 w-24 rounded-full bg-skeleton" />
          </div>
        </div>
      ) : null}

      {showHeader ? (
        <div
          className="grid gap-4 border-b border-md-outline-variant bg-md-surface-container/85 px-4 py-3"
          style={{ gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: safeCols }).map((_, colIdx) => {
            const isLast = colIdx === safeCols - 1;
            return (
              <div
                key={colIdx}
                className={`h-3 rounded-full bg-skeleton ${
                  isLast && hasActions && safeCols >= 3
                    ? "ms-auto w-16"
                    : colIdx === 0
                      ? "w-24"
                      : "w-20"
                }`}
              />
            );
          })}
        </div>
      ) : null}

      <div className="divide-y divide-md-outline-variant">
        {Array.from({ length: safeRows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className={`grid items-center gap-4 ${cellPad}`}
            style={{ gridTemplateColumns: `repeat(${safeCols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: safeCols }).map((__, colIdx) => {
              const isLast = colIdx === safeCols - 1;
              if (isLast && hasActions && safeCols >= 3) {
                return (
                  <div
                    key={colIdx}
                    className="flex items-center justify-end gap-1.5"
                  >
                    <div className="h-7 w-7 rounded-full bg-skeleton" />
                    <div className="h-7 w-7 rounded-full bg-skeleton" />
                  </div>
                );
              }
              const widthCls =
                ROW_WIDTHS[(rowIdx + colIdx) % ROW_WIDTHS.length];
              return (
                <div
                  key={colIdx}
                  className={`h-4 rounded-full bg-skeleton ${widthCls}`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </>
  );

  if (bare) {
    return (
      <div className={`w-full animate-pulse ${className}`}>{content}</div>
    );
  }

  return (
    <div
      className={`w-full animate-pulse overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest ${className}`}
    >
      {content}
    </div>
  );
}

export function CardGridSkeleton({ count = 4, columns = 4, className = "" }) {
  const gridCols =
    columns === 3
      ? "sm:grid-cols-2 lg:grid-cols-3"
      : columns === 2
        ? "sm:grid-cols-2"
        : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <div className={`grid animate-pulse grid-cols-1 gap-4 ${gridCols} ${className}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-3.5 w-24 rounded-full bg-skeleton" />
            <div className="h-4 w-4 rounded-full bg-skeleton" />
          </div>
          <div className="mt-2.5 h-7 w-24 rounded-full bg-skeleton" />
          <div className="mt-2.5 h-3 w-32 rounded-full bg-skeleton" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton({ variant = "page", className = "" }) {
  if (variant === "sidebar") {
    return (
      <div className={`animate-pulse space-y-4 p-2 ${className}`}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-24 w-24 rounded-2xl bg-skeleton" />
          <div className="h-4 w-36 rounded-full bg-skeleton" />
        </div>
        <div className="space-y-2.5">
          <div className="h-3.5 w-full rounded-full bg-skeleton" />
          <div className="h-3.5 w-4/5 rounded-full bg-skeleton" />
          <div className="h-3.5 w-3/5 rounded-full bg-skeleton" />
        </div>
        <div className="flex items-center justify-between rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3">
          <div className="space-y-2">
            <div className="h-3 w-20 rounded-full bg-skeleton" />
            <div className="h-5 w-24 rounded-full bg-skeleton" />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="h-7 w-7 rounded-full bg-skeleton" />
            <div className="h-7 w-7 rounded-full bg-skeleton" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "modal") {
    return (
      <div className={`animate-pulse space-y-5 ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="h-9 w-72 rounded-full bg-skeleton" />
          <div className="h-9 w-28 rounded-full bg-skeleton" />
        </div>
        <TableSkeleton rows={5} columns={4} />
      </div>
    );
  }

  return (
    <div
      className={`animate-pulse space-y-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 ${className}`}
    >
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-skeleton" />
        <div className="space-y-2">
          <div className="h-5 w-48 rounded-full bg-skeleton" />
          <div className="h-4 w-32 rounded-full bg-skeleton" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-24 rounded-[20px] bg-skeleton" />
        <div className="h-24 rounded-[20px] bg-skeleton" />
        <div className="h-24 rounded-[20px] bg-skeleton" />
      </div>
      <TableSkeleton rows={4} columns={4} bare />
    </div>
  );
}

export function ChartSkeleton({ height = "h-72", className = "" }) {
  return (
    <div
      className={`flex ${height} w-full animate-pulse flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 ${className}`}
    >
      <div className="flex items-center justify-between">
        <div className="h-4 w-36 rounded-full bg-skeleton" />
        <div className="h-4 w-20 rounded-full bg-skeleton" />
      </div>
      <div className="flex h-44 items-end gap-3 pt-4">
        {[40, 70, 55, 85, 65, 90, 50, 75].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-xl bg-skeleton"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    </div>
  );
}

export function CalendarSkeleton({ className = "" }) {
  return (
    <div
      className={`w-full animate-pulse rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 ${className}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="h-6 w-32 rounded-full bg-skeleton" />
        <div className="flex gap-2">
          <div className="h-8 w-20 rounded-full bg-skeleton" />
          <div className="h-8 w-20 rounded-full bg-skeleton" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 28 }).map((_, i) => (
          <div key={i} className="h-14 rounded-2xl bg-skeleton" />
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4, columns = 2, className = "" }) {
  return (
    <div className={`w-full animate-pulse space-y-5 ${className}`}>
      <div
        className={`grid grid-cols-1 gap-4 ${
          columns === 2 ? "md:grid-cols-2" : ""
        }`}
      >
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className="space-y-2">
            <div className="h-3.5 w-24 rounded-full bg-skeleton" />
            <div className="h-10 w-full rounded-xl bg-skeleton" />
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2.5 pt-2">
        <div className="h-9 w-24 rounded-full bg-skeleton" />
        <div className="h-9 w-28 rounded-full bg-skeleton" />
      </div>
    </div>
  );
}
