import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LayoutDashboard, Menu, Search } from "lucide-react";
import { clearAuthStorage } from "@/config/axios.js";
import { verifyToken } from "@/services/auth.js";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { UserDropdown } from "@/Components/Dropdowns/UserDropdown";
import { InlineSpinner } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";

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

  const isActive = (to) =>
    to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-md-outline-variant bg-md-surface/95 text-foreground backdrop-blur-md">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6"
        >
          {/* Zone 1: Brand + Mobile Trigger */}
          <div className="flex shrink-0 items-center gap-3">
            <IconButton
              tone="neutral"
              size="md"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <Link
              to="/"
              className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <NiroLogo size="md" />
            </Link>
          </div>

          {/* Zone 2: Horizontal Navigation Links */}
          <ul className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const active = isActive(item.to);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      active
                        ? "bg-md-secondary-container font-semibold text-md-on-secondary-container"
                        : "text-muted hover:bg-md-surface-high hover:text-foreground"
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
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-foreground leading-none transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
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
              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard"
                  className="hidden h-9 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("dashboard")}</span>
                </Link>
                <UserDropdown />
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("login")}
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Drawer */}
      <Dialog
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        variant="drawer"
        size="sm"
        title="Mobile navigation"
        closeLabel={t("close")}
        bodyClassName="p-4"
        className="lg:hidden"
        footer={
          <div className="flex w-full flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <Translate />
              <ThemeSwitcher showLabel />
            </div>
            {authStatus === "authenticated" ? (
              <Link
                to="/dashboard"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("dashboard")}</span>
              </Link>
            ) : (
              <Link
                to="/login"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("login")}
              </Link>
            )}
          </div>
        }
      >
        <div className="mb-3 border-b border-md-outline-variant pb-3">
          <Link
            to="/"
            onClick={() => setDrawerOpen(false)}
            className="inline-flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <NiroLogo size="md" />
          </Link>
        </div>

        <ul className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isActive(item.to);
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => setDrawerOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center rounded-full px-3.5 py-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? "bg-md-secondary-container font-semibold text-md-on-secondary-container"
                      : "text-foreground hover:bg-md-surface-high"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </Dialog>
    </>
  );
}

export default IndexNavbar;
