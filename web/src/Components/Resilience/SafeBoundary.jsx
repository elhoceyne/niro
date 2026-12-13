import React, { Suspense } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { SectionLoader } from "./Skeletons";

export function SafeBoundary({
  children,
  fallback,
  errorFallback,
  variant = "section",
  title,
  description,
  resetKeys,
  onReset,
}) {
  const suspenseFallback = fallback ?? <SectionLoader />;

  return (
    <ErrorBoundary
      variant={variant}
      title={title}
      description={description}
      fallback={errorFallback}
      resetKeys={resetKeys}
      onReset={onReset}
    >
      <Suspense fallback={suspenseFallback}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default SafeBoundary;
