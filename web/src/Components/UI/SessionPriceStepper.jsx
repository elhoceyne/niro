import React from "react";
import { useTranslation } from "react-i18next";
import { Minus, Plus } from "lucide-react";
import { IconButton } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Checkout pricing & discount stepper that adds or subtracts by one session price
 * instead of 1 DZD unit, while keeping the numeric input freely editable.
 */
export function SessionPriceStepper({
  value,
  onChange,
  sessionPrice,
  min = 0,
  max,
  disabled = false,
  size = "sm",
  ariaLabel,
  dataLabel,
  showHint = false,
  className = "",
}) {
  const { t } = useTranslation();
  const numericStep = Number(sessionPrice);
  const step = Number.isFinite(numericStep) && numericStep > 0 ? round2(numericStep) : 1;
  const numericVal = Number(value === "" || value === null || value === undefined ? 0 : value);

  const canDecrease = !disabled && numericVal > min + 0.0001;
  const canIncrease =
    !disabled && (max === undefined || max === null || numericVal < Number(max) - 0.0001);

  const handleDecrease = () => {
    if (!canDecrease) return;
    const next = round2(Math.max(min, numericVal - step));
    onChange?.(next);
  };

  const handleIncrease = () => {
    if (!canIncrease) return;
    const rawNext = round2(numericVal + step);
    const next =
      max !== undefined && max !== null ? round2(Math.min(Number(max), rawNext)) : rawNext;
    onChange?.(next);
  };

  const isXs = size === "xs";
  const btnSize = isXs ? "sm" : "sm";
  const inputCls = isXs
    ? "font-mono-num h-7 min-w-[68px] flex-1 rounded-lg border border-md-outline-variant bg-md-surface-lowest px-1.5 text-center text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
    : "font-mono-num h-9 min-w-[84px] flex-1 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 text-center text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center gap-1">
        <IconButton
          type="button"
          tone="neutral"
          size={btnSize}
          disabled={!canDecrease}
          onClick={handleDecrease}
          aria-label={t("checkoutStepMinusSession", {
            defaultValue: "Remove 1 session (−{{amount}})",
            amount: formatCurrency(step, "DZD"),
          })}
          tooltip={t("checkoutStepMinusSession", {
            defaultValue: "Remove 1 session (−{{amount}})",
            amount: formatCurrency(step, "DZD"),
          })}
          dataLabel={dataLabel ? `${dataLabel}-minus` : undefined}
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>

        <input
          type="number"
          min={min}
          max={max}
          step="any"
          disabled={disabled}
          value={value ?? ""}
          aria-label={ariaLabel}
          data-label={dataLabel ? `${dataLabel}-input` : undefined}
          onWheel={(e) => e.target.blur()}
          onChange={(e) => {
            const raw = e.target.value;
            onChange?.(raw === "" ? "" : Number(raw));
          }}
          className={inputCls}
        />

        <IconButton
          type="button"
          tone="neutral"
          size={btnSize}
          disabled={!canIncrease}
          onClick={handleIncrease}
          aria-label={t("checkoutStepPlusSession", {
            defaultValue: "Add 1 session (+{{amount}})",
            amount: formatCurrency(step, "DZD"),
          })}
          tooltip={t("checkoutStepPlusSession", {
            defaultValue: "Add 1 session (+{{amount}})",
            amount: formatCurrency(step, "DZD"),
          })}
          dataLabel={dataLabel ? `${dataLabel}-plus` : undefined}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      </div>
      {showHint && step > 0 ? (
        <div className="text-[10px] font-medium text-muted">
          {t("sessionPriceStepHint", {
            defaultValue: "Step: {{amount}} / session",
            amount: formatCurrency(step, "DZD"),
          })}
        </div>
      ) : null}
    </div>
  );
}

export default SessionPriceStepper;
