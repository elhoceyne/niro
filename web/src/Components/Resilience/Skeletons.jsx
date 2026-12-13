import React from "react";

export function InlineSpinner({ className = "h-4 w-4", label = "Loading..." }) {
  return (
    <span className="inline-flex items-center gap-2" role="status" aria-label={label}>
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

export function PageLoader({ label = "Loading Niro..." }) {
  return (
    <div className="flex min-h-[65vh] w-full flex-col items-center justify-center gap-4 bg-canvas px-6 py-16 text-foreground">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <InlineSpinner className="h-6 w-6" label={label} />
      </div>
      <p className="text-sm font-medium text-muted">{label}</p>
    </div>
  );
}

export function SectionLoader({ label = "Loading..." }) {
  return (
    <div className="flex min-h-[180px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface p-6 text-muted">
      <InlineSpinner className="h-5 w-5 text-primary" label={label} />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

export function TableSkeleton({ rows = 6, columns = 5 }) {
  return (
    <div className="w-full animate-pulse overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="h-5 w-40 rounded bg-accent" />
        <div className="h-8 w-28 rounded-lg bg-accent" />
      </div>
      <div className="divide-y divide-border p-4">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid gap-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className={`h-4 rounded bg-accent ${colIdx === 0 ? "w-3/4" : "w-full"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 4 }) {
  return (
    <div className="grid animate-pulse grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-border bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="h-4 w-24 rounded bg-accent" />
            <div className="h-9 w-9 rounded-lg bg-accent" />
          </div>
          <div className="h-7 w-20 rounded bg-accent" />
          <div className="mt-3 h-3 w-32 rounded bg-accent" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-6 rounded-xl border border-border bg-surface p-6">
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-accent" />
        <div className="space-y-2">
          <div className="h-5 w-48 rounded bg-accent" />
          <div className="h-4 w-32 rounded bg-accent" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-24 rounded-xl bg-accent" />
        <div className="h-24 rounded-xl bg-accent" />
        <div className="h-24 rounded-xl bg-accent" />
      </div>
      <div className="h-48 rounded-xl bg-accent" />
    </div>
  );
}

export function ChartSkeleton({ height = "h-72" }) {
  return (
    <div className={`flex ${height} w-full animate-pulse flex-col justify-between rounded-xl border border-border bg-surface p-5`}>
      <div className="flex items-center justify-between">
        <div className="h-4 w-36 rounded bg-accent" />
        <div className="h-4 w-20 rounded bg-accent" />
      </div>
      <div className="flex h-44 items-end gap-3 pt-4">
        {[40, 70, 55, 85, 65, 90, 50, 75].map((h, i) => (
          <div key={i} className="flex-1 rounded-t bg-accent" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div className="w-full animate-pulse rounded-xl border border-border bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="h-6 w-32 rounded bg-accent" />
        <div className="flex gap-2">
          <div className="h-8 w-20 rounded-lg bg-accent" />
          <div className="h-8 w-20 rounded-lg bg-accent" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 28 }).map((_, i) => (
          <div key={i} className="h-16 rounded-lg bg-accent" />
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4 }) {
  return (
    <div className="w-full min-w-[280px] animate-pulse space-y-4 p-2">
      {Array.from({ length: fields }).map((_, idx) => (
        <div key={idx} className="space-y-2">
          <div className="h-3.5 w-24 rounded bg-accent" />
          <div className="h-10 w-full rounded-lg bg-accent" />
        </div>
      ))}
      <div className="h-10 w-32 rounded-lg bg-accent" />
    </div>
  );
}
