import React from "react";
import { Link, useLocation } from "react-router-dom";

export const NavLinks = ({ items = [] }) => {
  const { pathname } = useLocation();

  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label="Section navigation"
      className="scrollbar-hide mb-6 flex w-full overflow-x-auto pb-1"
    >
      <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated p-1">
        {items.map((item) => {
          const isActive = pathname === item.link;
          return (
            <Link
              key={item.link}
              to={item.link}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium leading-none whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? "border-border bg-surface text-foreground shadow-2xs"
                  : "border-transparent text-muted hover:bg-surface/60 hover:text-foreground"
              }`}
            >
              {item.icon ? (
                <i
                  className={`fa-solid ${item.icon} inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center text-[11px] leading-none ${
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
