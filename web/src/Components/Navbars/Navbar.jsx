import React from "react";
import { Link } from "react-router-dom";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { NotificationDropdown } from "@/Components/Dropdowns/NotificationDropdown";
import { UserDropdown } from "@/Components/Dropdowns/UserDropdown";
import { TenantSwitcher } from "@/Components/Saas/TenantSwitcher";
import { SafeBoundary } from "@/Components/Resilience";

export function Navbar({
  sidebar,
  setSidebar,
  collapsed = false,
  onToggleCollapse,
}) {
  const isMobileOpen = sidebar === "flex" || sidebar === true;

  const handleMobileToggle = () => {
    if (typeof setSidebar === "function") {
      setSidebar((prev) =>
        prev === "hidden" || prev === false ? "flex" : "hidden"
      );
    }
  };

  return (
    <header className="sticky top-0 z-20 w-full border-b border-border bg-surface/95 text-foreground backdrop-blur-md">
      <nav className="flex w-full items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          {/* Mobile drawer toggle */}
          <button
            type="button"
            onClick={handleMobileToggle}
            aria-label={isMobileOpen ? "Close sidebar" : "Open sidebar"}
            aria-expanded={isMobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated lg:hidden"
          >
            <i
              className={`fa-solid ${
                isMobileOpen ? "fa-xmark" : "fa-bars"
              } text-sm`}
            />
          </button>

          {/* Desktop sidebar collapse toggle */}
          {typeof onToggleCollapse === "function" && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground lg:inline-flex"
            >
              <i
                className={`fa-solid ${
                  collapsed ? "fa-angles-right" : "fa-angles-left"
                } text-sm rtl:rotate-180`}
              />
            </button>
          )}

          <Link to="/dashboard" className="inline-flex items-center">
            <NiroLogo size="sm" />
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <SafeBoundary variant="inline" fallback={null}>
            <TenantSwitcher />
          </SafeBoundary>
          <Translate />
          <ThemeSwitcher />
          <NotificationDropdown />
          <UserDropdown />
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
