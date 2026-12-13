import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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

  const currentLang = i18n.language === "ar" ? "AR" : "EN";

  return (
    <div ref={containerRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpenOptions((prev) => !prev)}
        aria-expanded={openOptions}
        aria-label={t("language")}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
      >
        <i className="fa-solid fa-globe text-xs text-primary" />
        <span>{currentLang}</span>
        <i className={`fa-solid fa-chevron-down text-[10px] text-muted transition-transform ${openOptions ? "rotate-180" : ""}`} />
      </button>

      {openOptions && (
        <div className="absolute end-0 top-full z-50 mt-1.5 flex w-40 flex-col gap-1 rounded-xl border border-border bg-surface p-1.5 text-sm text-foreground shadow-lg">
          <button
            type="button"
            onClick={() => selectLanguage("en")}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start transition-colors hover:bg-surface-elevated ${
              i18n.language !== "ar" ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>English</span>
            {i18n.language !== "ar" && <i className="fa-solid fa-check text-xs" />}
          </button>
          <button
            type="button"
            onClick={() => selectLanguage("ar")}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start transition-colors hover:bg-surface-elevated ${
              i18n.language === "ar" ? "bg-primary/10 font-semibold text-primary" : ""
            }`}
          >
            <span>العربية</span>
            {i18n.language === "ar" && <i className="fa-solid fa-check text-xs" />}
          </button>
        </div>
      )}
    </div>
  );
};

export default Translate;
