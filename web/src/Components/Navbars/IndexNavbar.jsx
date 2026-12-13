import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LayoutDashboard, Menu, Search, X } from "lucide-react";
import { clearAuthStorage } from "@/config/axios.js";
import { verifyToken } from "@/services/auth.js";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { UserDropdown } from "@/Components/Dropdowns/UserDropdown";
import { InlineSpinner } from "@/Components/Resilience";

export function IndexNavbar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [authStatus, setAuthStatus] = useState("loading");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = [
    { to: "/", label: t("home") },
    { to: "/about", label: t("about") },
    { to: "/program", label: t("programs") },
    { to: "/our-teachers", label: t("teachers") },
    { to: "/library", label: t("library") },
    { to: "/dawarat", label: t("dawarat") },
    { to: "/contact", label: t("contact") },
  ];

  useEffect(() => {
    const token = window.localStorage.getItem("token");
    if (!token || token === "null" || token === "undefined") {
      setAuthStatus("unauthenticated");
      return;
    }

    let cancelled = false;
    verifyToken({ silentAuth: true, silent: true })
      .then(() => {
        if (!cancelled) setAuthStatus("authenticated");
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.code !== "ERR_NETWORK") {
          clearAuthStorage();
          window.localStorage.removeItem("profile_picture_url");
          window.localStorage.removeItem("access_token_id");
          setAuthStatus("unauthenticated");
        } else {
          setAuthStatus("authenticated");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const isActive = (to) =>
    to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-surface/95 text-foreground backdrop-blur-xs">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6"
        >
          {/* Zone 1: Brand + Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link to="/" className="inline-flex items-center">
              <NiroLogo size="md" />
            </Link>
          </div>

          {/* Zone 2: Horizontal Navigation Links */}
          <ul className="hidden items-center gap-5 lg:flex">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "font-semibold text-primary"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Zone 3: Search, Locale, Theme & Auth */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/library"
              aria-label={t("searchAlt")}
              title={t("library")}
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
            </Link>

            <div className="hidden items-center gap-2 sm:flex">
              <Translate />
              <ThemeSwitcher />
            </div>

            {authStatus === "loading" ? (
              <div className="inline-flex h-8 w-8 items-center justify-center">
                <InlineSpinner className="h-4 w-4 text-primary" />
              </div>
            ) : authStatus === "authenticated" ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="hidden items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover sm:inline-flex"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>{t("dashboard")}</span>
                </Link>
                <UserDropdown />
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-8 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover"
              >
                {t("login")}
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-e border-border bg-surface p-5 text-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <Link to="/" onClick={() => setDrawerOpen(false)}>
                <NiroLogo size="md" />
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t("close")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="mt-4 flex flex-1 flex-col gap-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = isActive(item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? "bg-primary/10 font-semibold text-primary"
                          : "text-foreground hover:bg-surface-elevated"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <Translate />
                <ThemeSwitcher showLabel />
              </div>
              {authStatus === "authenticated" ? (
                <Link
                  to="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>{t("dashboard")}</span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover"
                >
                  {t("login")}
                </Link>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

export default IndexNavbar;
