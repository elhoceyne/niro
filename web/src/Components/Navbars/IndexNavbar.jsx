import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
      <header className="sticky top-0 z-40 w-full border-b border-border bg-surface/95 text-foreground backdrop-blur-md">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8"
        >
          {/* Start: Mobile Toggle + Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated lg:hidden"
            >
              <i className="fa-solid fa-bars text-base" />
            </button>
            <Link to="/" className="inline-flex items-center">
              <NiroLogo size="md" />
            </Link>
          </div>

          {/* Center: Desktop Nav Links */}
          <ul className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`inline-flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-muted hover:bg-surface-elevated hover:text-foreground"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* End: Search, Locale, Theme, Auth */}
          <div className="flex items-center gap-2">
            <Link
              to="/library"
              aria-label={t("searchAlt")}
              title={t("library")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <i className="fa-solid fa-magnifying-glass text-sm" />
            </Link>

            <div className="hidden items-center gap-2 sm:flex">
              <Translate />
              <ThemeSwitcher />
            </div>

            {authStatus === "loading" ? (
              <div className="inline-flex h-9 w-9 items-center justify-center">
                <InlineSpinner className="h-4 w-4 text-primary" />
              </div>
            ) : authStatus === "authenticated" ? (
              <UserDropdown />
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>{t("login")}</span>
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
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
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-foreground"
              >
                <i className="fa-solid fa-xmark text-sm" />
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
                      className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-primary text-on-primary"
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
                <ThemeSwitcher />
              </div>
              {authStatus === "authenticated" ? (
                <Link
                  to="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
                >
                  <i className="fa-solid fa-gauge-high text-xs" />
                  <span>{t("dashboard")}</span>
                </Link>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
                >
                  <span>{t("login")}</span>
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export default IndexNavbar;
