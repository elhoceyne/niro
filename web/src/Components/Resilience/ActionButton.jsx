import React from "react";
import { InlineSpinner } from "./Skeletons";

const VARIANT_CLASSES = {
  primary:
    "border border-primary bg-primary text-on-primary shadow-2xs hover:bg-primary-hover hover:border-primary-hover",
  secondary:
    "border border-border bg-surface-elevated text-foreground shadow-2xs hover:bg-accent hover:border-border-strong",
  outline:
    "border border-border bg-surface text-foreground shadow-2xs hover:bg-surface-elevated hover:border-border-strong",
  danger:
    "border border-danger bg-danger text-white shadow-2xs hover:bg-danger-hover hover:border-danger-hover",
  "danger-subtle":
    "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/20",
  success:
    "border border-success bg-success text-white shadow-2xs hover:bg-success-hover hover:border-success-hover",
  warning:
    "border border-warning bg-warning text-white shadow-2xs hover:bg-warning-hover hover:border-warning-hover",
  ghost:
    "border border-transparent bg-transparent text-foreground hover:border-border hover:bg-surface-elevated",
};

const SIZE_CLASSES = {
  xs: "h-7 px-2.5 text-[11px] gap-1.5 rounded-md",
  sm: "h-8 px-3 text-xs gap-1.5 rounded-md",
  md: "h-9 px-3.5 text-xs gap-2 rounded-lg",
  lg: "h-10 px-4 text-sm gap-2 rounded-lg",
  "icon-sm": "h-7 w-7 p-0 text-xs rounded-md shrink-0",
  icon: "h-8 w-8 p-0 text-xs rounded-lg shrink-0",
  "icon-lg": "h-9 w-9 p-0 text-sm rounded-lg shrink-0",
};

export function ActionButton({
  children,
  loading = false,
  disabled = false,
  type = "button",
  variant = "primary",
  size = "md",
  className = "",
  loadingText,
  dataLabel,
  "data-label": dataLabelAttr,
  onClick,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const isIconSize = String(size).startsWith("icon");
  const resolvedDataLabel =
    dataLabelAttr ||
    dataLabel ||
    (typeof children === "string" && children.trim() ? children.trim() : undefined) ||
    rest["aria-label"] ||
    rest.title ||
    undefined;

  const handleClick = (event) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading ? "true" : undefined}
      data-label={resolvedDataLabel}
      onClick={handleClick}
      className={`inline-flex items-center justify-center leading-none font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-55 ${sizeCls} ${variantCls} ${className}`}
      {...rest}
    >
      {isIconSize ? (
        loading ? (
          <InlineSpinner className="h-3.5 w-3.5" />
        ) : (
          children
        )
      ) : (
        <>
          {loading ? <InlineSpinner className="h-3.5 w-3.5 shrink-0" /> : null}
          {loading && loadingText ? <span>{loadingText}</span> : children}
        </>
      )}
    </button>
  );
}

export default ActionButton;
