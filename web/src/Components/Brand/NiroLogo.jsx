import React from "react";
import { NiroBrandLogo, NiroIcon } from "@/Components/Brand/NiroBrand";

const SIZE_MAP = {
  sm: { icon: 22, sub: "text-[10px]" },
  md: { icon: 26, sub: "text-[11px]" },
  lg: { icon: 34, sub: "text-xs" },
};

function mapVariant(variant) {
  if (variant === "white") return "mono-light";
  if (variant === "mono") return "mono-dark";
  return variant || "primary";
}

export function NiroLogo({
  variant = "primary",
  size = "md",
  showText = true,
  showIcon = false,
  subBrand = "",
  className = "",
}) {
  const mappedVariant = mapVariant(variant);
  const s = SIZE_MAP[size] || SIZE_MAP.md;

  const textWrapColor =
    mappedVariant === "mono-light"
      ? "text-white"
      : mappedVariant === "mono-dark"
        ? "text-slate-900"
        : "text-foreground";

  const subColor =
    mappedVariant === "mono-light"
      ? "text-white/75"
      : mappedVariant === "mono-dark"
        ? "text-slate-500"
        : "text-muted";

  if (!showText) {
    return (
      <span
        dir="ltr"
        className={`inline-flex shrink-0 items-center select-none ${textWrapColor} ${className}`}
      >
        <NiroIcon size={s.icon} variant={mappedVariant} />
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-col leading-none select-none ${textWrapColor} ${className}`}>
      <NiroBrandLogo size={size} variant={mappedVariant} showIcon={showIcon} />
      {subBrand ? (
        <span className={`font-mono-num mt-1 font-medium ${s.sub} ${subColor}`}>
          {subBrand}
        </span>
      ) : null}
    </span>
  );
}

export default NiroLogo;
