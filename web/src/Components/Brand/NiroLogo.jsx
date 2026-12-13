import React from "react";

const SIZE_MAP = {
  sm: { box: "h-8 w-8", text: "text-lg", sub: "text-[10px]" },
  md: { box: "h-10 w-10", text: "text-xl", sub: "text-[11px]" },
  lg: { box: "h-12 w-12", text: "text-2xl", sub: "text-xs" },
};

export function NiroLogo({
  variant = "primary",
  size = "md",
  showText = true,
  subBrand = "",
  className = "",
}) {
  const s = SIZE_MAP[size] || SIZE_MAP.md;

  const markBg =
    variant === "white"
      ? "bg-white/15 text-white ring-1 ring-white/25"
      : variant === "mono"
        ? "bg-slate-900 text-white"
        : "bg-primary text-on-primary shadow-sm";

  const textColor =
    variant === "white"
      ? "text-white"
      : variant === "mono"
        ? "text-slate-900"
        : "text-foreground";

  const subColor =
    variant === "white"
      ? "text-white/75"
      : variant === "mono"
        ? "text-slate-600"
        : "text-muted";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-xl ${s.box} ${markBg}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-[62%] w-[62%]"
        >
          <path
            d="M7 28V8L18 21.5V8M29 8V28L18 14.5"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="8" r="2.2" fill="#F59E0B" />
        </svg>
      </span>
      {showText && (
        <span className="flex flex-col leading-none">
          <span className={`font-display font-bold tracking-tight ${s.text} ${textColor}`}>
            Niro
          </span>
          {subBrand ? (
            <span className={`mt-0.5 font-medium tracking-wide ${s.sub} ${subColor}`}>
              {subBrand}
            </span>
          ) : null}
        </span>
      )}
    </span>
  );
}

export default NiroLogo;
