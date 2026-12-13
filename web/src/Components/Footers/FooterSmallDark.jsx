import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

export function FooterSmallDark() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-20 w-full border-t border-white/10 bg-slate-950/80 text-slate-200 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-5 sm:flex-row lg:px-12">
        <div className="flex items-center gap-3">
          <Link to="/" className="inline-flex items-center">
            <NiroLogo variant="white" size="sm" />
          </Link>
          <span className="text-xs text-slate-400">
            © {year} Niro Education
          </span>
        </div>

        <ul className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-300">
          <li>
            <Link to="/" className="transition-colors hover:text-white">
              {t("home")}
            </Link>
          </li>
          <li>
            <Link to="/about" className="transition-colors hover:text-white">
              {t("about")}
            </Link>
          </li>
          <li>
            <Link to="/library" className="transition-colors hover:text-white">
              {t("library")}
            </Link>
          </li>
          <li>
            <Link to="/dawarat" className="transition-colors hover:text-white">
              {t("dawarat")}
            </Link>
          </li>
          <li>
            <Link to="/contact" className="transition-colors hover:text-white">
              {t("contact")}
            </Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}

export default FooterSmallDark;
