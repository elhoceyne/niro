import React from "react";
import { InlineSpinner } from "./Skeletons";

const VARIANT_CLASSES = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-border bg-surface-elevated text-foreground hover:bg-accent",
  danger: "bg-danger text-white hover:bg-danger-hover",
  success: "bg-success text-white hover:bg-success-hover",
  warning: "bg-warning text-white hover:bg-warning-hover",
  ghost: "bg-transparent text-foreground hover:bg-accent",
};

export function ActionButton({
  children,
  loading = false,
  disabled = false,
  type = "button",
  variant = "primary",
  className = "",
  loadingText,
  onClick,
  ...rest
}) {
  const isDisabled = Boolean(disabled || loading);
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;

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
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 ${variantCls} ${className}`}
      {...rest}
    >
      {loading && <InlineSpinner className="h-4 w-4" />}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}

export default ActionButton;
