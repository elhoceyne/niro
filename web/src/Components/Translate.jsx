import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Globe } from "lucide-react";
import { applyDocumentLocale } from "@/config/i18n.js";

export const Translate = ({ className = "" }) => {
  const [openOptions, setOpenOptions] = useState(false);
  const { t, i18n } = useTranslation();
  const containerRef = useRef(null);

  const selectLanguage = (language) => {
    const normalized = language === "ar" ? "ar" : "en";
    i18n.changeLanguage(normalized);
    window.localStorage.setItem("lang", normalized);
    applyDocumentLocale(normalized);
    setOpenOptions(false);
  };

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpenOptions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isArabic = i18n.language === "ar";

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpenOptions((prev) => !prev)}
        aria-expanded={openOptions}
        aria-label={t("language")}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground whitespace-nowrap transition-colors hover:bg-surface-elevated"
      >
        <Globe className="h-3.5 w-3.5 text-muted" />
        <span>{isArabic ? "العربية (RTL)" : "EN"}</span>
        <ChevronDown
          className={`h-3 w-3 text-muted transition-transform ${openOptions ? "rotate-180" : ""}`}
        />
      </button>

      {openOptions ? (
        <div className="absolute end-0 top-full z-50 mt-1.5 flex w-44 flex-col gap-1 rounded-lg border border-border bg-surface p-1.5 text-xs text-foreground shadow-xl">
          <button
            type="button"
            onClick={() => selectLanguage("en")}
            className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-start transition-colors hover:bg-surface-elevated ${
              !isArabic ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>English (LTR)</span>
            {!isArabic ? <Check className="h-3.5 w-3.5" /> : null}
          </button>
          <button
            type="button"
            onClick={() => selectLanguage("ar")}
            className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-start transition-colors hover:bg-surface-elevated ${
              isArabic ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>العربية (RTL)</span>
            {isArabic ? <Check className="h-3.5 w-3.5" /> : null}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default Translate;
