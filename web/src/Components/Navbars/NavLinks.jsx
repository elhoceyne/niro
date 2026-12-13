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
      <div className="inline-flex items-center gap-1 rounded-md bg-surface-elevated p-1">
        {items.map((item) => {
          const isActive = pathname === item.link;
          return (
            <Link
              key={item.link}
              to={item.link}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                isActive
                  ? "bg-surface text-foreground shadow-2xs"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {item.icon ? <i className={`fa-solid ${item.icon} text-[11px]`} /> : null}
              <span className="capitalize">{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default NavLinks;
