import React, { Suspense } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { InlineSpinner, SectionLoader } from "./Skeletons";

export function SafeBoundary({
  children,
  fallback,
  errorFallback,
  variant = "section",
  title,
  description,
  resetKeys,
  onReset,
  onError,
}) {
  const defaultFallback =
    variant === "inline" ? (
      <div className="inline-flex items-center justify-center py-1 text-muted">
        <InlineSpinner className="h-4 w-4 text-primary" />
      </div>
    ) : (
      <SectionLoader />
    );

  const suspenseFallback = fallback === undefined ? defaultFallback : fallback;

  return (
    <ErrorBoundary
      variant={variant}
      title={title}
      description={description}
      fallback={errorFallback}
      resetKeys={resetKeys}
      onReset={onReset}
      onError={onError}
    >
      <Suspense fallback={suspenseFallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default SafeBoundary;
