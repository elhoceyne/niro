import React from "react";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { InlineSpinner } from "./Skeletons";

const VARIANT_CLASSES = {
  primary:
    "border border-primary bg-primary text-on-primary hover:bg-primary-hover hover:border-primary-hover",
  secondary:
    "border border-md-outline-variant/60 bg-md-secondary-container text-md-on-secondary-container hover:bg-md-surface-highest hover:border-md-outline",
  outline:
    "border border-md-outline-variant bg-md-surface-lowest text-foreground hover:bg-md-surface-high hover:border-md-outline",
  danger:
    "border border-danger bg-danger text-white hover:bg-danger-hover hover:border-danger-hover",
  "danger-subtle":
    "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/20",
  success:
    "border border-success bg-success text-white hover:bg-success-hover hover:border-success-hover",
  warning:
    "border border-warning bg-warning text-white hover:bg-warning-hover hover:border-warning-hover",
  ghost:
    "border border-transparent bg-transparent text-foreground hover:border-md-outline-variant hover:bg-md-surface-high",
};

const SIZE_CLASSES = {
  xs: "h-7 px-3 text-xs gap-1.5 rounded-full active:rounded-xl",
  sm: "h-8 px-3.5 text-xs gap-1.5 rounded-full active:rounded-xl",
  md: "h-9 px-4 text-xs gap-2 rounded-full active:rounded-xl",
  lg: "h-10 px-5 text-sm gap-2 rounded-full active:rounded-xl",
  "icon-sm": "h-7 w-7 p-0 text-xs rounded-full active:rounded-lg shrink-0",
  icon: "h-8 w-8 p-0 text-xs rounded-full active:rounded-xl shrink-0",
  "icon-lg": "h-9 w-9 p-0 text-sm rounded-full active:rounded-xl shrink-0",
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
  tooltip,
  tooltipDescription,
  tooltipPlacement = "top",
  dataLabel,
  "data-label": dataLabelAttr,
  onClick,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const isIconSize = String(size).startsWith("icon");
  const { title: nativeTitle, ...spreadRest } = rest;
  const resolvedTooltip =
    tooltip ?? (isIconSize ? (spreadRest["aria-label"] || nativeTitle) : undefined);
  const resolvedDataLabel =
    dataLabelAttr ||
    dataLabel ||
    (typeof children === "string" && children.trim() ? children.trim() : undefined) ||
    spreadRest["aria-label"] ||
    nativeTitle ||
    tooltip ||
    undefined;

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
      data-label={resolvedDataLabel}
      title={resolvedTooltip ? undefined : nativeTitle}
      onClick={handleClick}
      className={`inline-flex items-center justify-center leading-none font-medium whitespace-nowrap transition-[border-radius,background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-55 ${sizeCls} ${variantCls} ${className}`}
      {...spreadRest}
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

  if (!resolvedTooltip) {
    return buttonEl;
  }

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

export default ActionButton;
