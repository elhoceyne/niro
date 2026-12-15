import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

export const NavLinks = ({ items = [] }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label={t("navSectionAria", { defaultValue: "Section navigation" })}
      className="scrollbar-hide mb-6 flex w-full overflow-x-auto pb-1"
    >
      <div className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1">
        {items.map((item) => {
          const isActive = pathname === item.link;
          return (
            <Link
              key={item.link}
              to={item.link}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium leading-none whitespace-nowrap transition-[border-radius,background-color,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? "border-md-outline-variant/60 bg-md-secondary-container text-md-on-secondary-container"
                  : "border-transparent text-muted hover:bg-md-surface-high hover:text-foreground"
              }`}
            >
              {item.icon ? (
                <i
                  className={`fa-solid ${item.icon} inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center text-xs leading-none ${
                    isActive ? "text-primary" : "text-muted"
                  }`}
                  aria-hidden="true"
                />
              ) : null}
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default NavLinks;
