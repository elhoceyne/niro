import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, Globe } from "lucide-react";
import { ActionButton } from "@/Components/Resilience";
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
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenOptions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isArabic = i18n.language === "ar";

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpenOptions((prev) => !prev)}
        aria-expanded={openOptions}
        aria-haspopup="menu"
        aria-label={t("language")}
        className="rounded-lg bg-surface-elevated/80 px-2.5"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span>{isArabic ? "العربية (RTL)" : "EN"}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-muted transition-transform ${openOptions ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </ActionButton>

      {openOptions ? (
        <div
          role="menu"
          aria-label={t("language")}
          className="absolute end-0 top-full z-50 mt-1.5 flex w-44 flex-col gap-1 rounded-lg border border-border-strong bg-surface p-1.5 text-xs text-foreground shadow-xs"
        >
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!isArabic}
            onClick={() => selectLanguage("en")}
            className={`inline-flex w-full items-center justify-between rounded-md px-2.5 py-2 text-start leading-none transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
              !isArabic ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>English (LTR)</span>
            {!isArabic ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={isArabic}
            onClick={() => selectLanguage("ar")}
            className={`inline-flex w-full items-center justify-between rounded-md px-2.5 py-2 text-start leading-none transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${
              isArabic ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>العربية (RTL)</span>
            {isArabic ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default Translate;
