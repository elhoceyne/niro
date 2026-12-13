import React from "react";
import { Link, useLocation } from "react-router-dom";

export const NavLinks = ({ items = [] }) => {
  const { pathname } = useLocation();

  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label="Section navigation"
      className="scrollbar-hide mb-6 flex w-full items-center gap-2 overflow-x-auto pb-1"
    >
      {items.map((item) => {
        const isActive = pathname === item.link;
        return (
          <Link
            key={item.link}
            to={item.link}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
              isActive
                ? "bg-primary text-on-primary shadow-sm"
                : "border border-border bg-surface text-muted hover:bg-surface-elevated hover:text-foreground"
            }`}
          >
            {item.icon ? <i className={`fa-solid ${item.icon} text-xs`} /> : null}
            <span className="capitalize">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
};

export default NavLinks;
