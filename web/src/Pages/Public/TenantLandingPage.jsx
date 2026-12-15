import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LayoutDashboard, LogIn, Menu, Paintbrush, TriangleAlert, X } from "lucide-react";
import { fetchPublicPage } from "@/services/landingPages.js";
import { getFileUrl } from "@/services/files.js";
import { extractApiErrors } from "@/config/axios.js";
import { PageRenderer } from "@/Builder/renderer/PageRenderer";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { SchoolAiChatWidget } from "@/Components/AiAgent/SchoolAiChatWidget";
import {
  ActionButton,
  PageLoader,
  SafeBoundary,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { Error404 } from "@/Pages/Errors/Error404";

function hasAuthToken() {
  if (typeof window === "undefined") return false;
  const token = window.localStorage.getItem("token");
  return Boolean(token && token !== "null" && token !== "undefined" && token.trim());
}

function resolveLogoUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("/assets/")
  ) {
    return trimmed;
  }
  return getFileUrl(trimmed);
}

function getContrastTextColor(color) {
  if (typeof color !== "string") return "#ffffff";
  const hex = color.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(hex)) {
    return "#ffffff";
  }
  const fullHex =
    hex.length === 3
      ? hex
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : hex;
  const r = parseInt(fullHex.slice(0, 2), 16);
  const g = parseInt(fullHex.slice(2, 4), 16);
  const b = parseInt(fullHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65 ? "#0f172a" : "#ffffff";
}

export function TenantLandingPage() {
  const { t } = useTranslation();
  const { schoolSlug, departmentSlug, pageSlug } = useParams();
  const navigate = useNavigate();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const isAuthenticated = hasAuthToken();

  const loadPage = useCallback(async () => {
    if (!schoolSlug) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setErrorMessage("");

    try {
      const data = await fetchPublicPage(
        schoolSlug,
        departmentSlug || null,
        pageSlug || null,
        {
          silent404: true,
          silentAuth: true,
          silent: true,
        }
      );
      setPayload(data || null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 404) {
        setNotFound(true);
      } else {
        const { message } = extractApiErrors(err);
        setErrorMessage(message || t("tenantLoadError"));
      }
    } finally {
      setLoading(false);
    }
  }, [schoolSlug, departmentSlug, pageSlug, t]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setLogoError(false);
    loadPage();
  }, [loadPage]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const school = payload?.school || null;
  const department = payload?.department || null;
  const departments = useMemo(
    () => (Array.isArray(payload?.departments) ? payload.departments : []),
    [payload?.departments]
  );
  const page = payload?.page || null;
  const liveData = useMemo(
    () => ({
      ...(payload?.live_data || {}),
      departments,
    }),
    [payload?.live_data, departments]
  );

  useEffect(() => {
    if (!school) return;
    const seoTitle = page?.seo?.title;
    const fallbackTitle = `${school.name}${department ? ` — ${department.name}` : ""}`;
    document.title = seoTitle || fallbackTitle;

    const seoDesc =
      page?.seo?.description || department?.description || school.description || school.tagline;
    if (seoDesc) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "description");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", seoDesc);
    }
  }, [school, department, page]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-md-surface text-foreground">
        <PageLoader label={t("loadingCampusPortal")} />
      </div>
    );
  }

  if (notFound) {
    return <Error404 />;
  }

  if (errorMessage) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-md-surface px-6 py-16 text-foreground">
        <div className="w-full max-w-md rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-8 text-center">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-danger/25 bg-danger/10 text-danger">
            <TriangleAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-lg font-bold text-foreground">
            {t("tenantLoadErrorTitle")}
          </h1>
          <p role="alert" className="mt-2 text-xs text-muted">
            {errorMessage}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <ActionButton onClick={loadPage} variant="primary">
              {t("tryAgain")}
            </ActionButton>
            <ActionButton onClick={() => navigate("/")} variant="secondary">
              {t("goHome")}
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  if (!school) {
    return <Error404 />;
  }

  const brandColor =
    school.primary_color || page?.global_styles?.primaryColor || "#1d4ed8";
  const brandTextColor = getContrastTextColor(brandColor);
  const isLightBrand = brandTextColor === "#0f172a";
  const logoSrc = resolveLogoUrl(school.logo_url);
  const showLogo = Boolean(logoSrc && !logoError);
  const schoolInitials = String(school.name || "N")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const sections = page?.published_schema || page?.draft_schema || [];
  const globalStyles = page?.global_styles || {};

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-md-outline-variant bg-md-surface-lowest">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-6 sm:px-6">
          <Link
            to={`/s/${school.slug}`}
            className="flex min-w-0 items-center gap-2.5"
          >
            {showLogo ? (
              <img
                src={logoSrc}
                alt={school.name}
                onError={() => setLogoError(true)}
                className="h-8 w-8 shrink-0 rounded-xl border border-md-outline-variant object-cover"
              />
            ) : (
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 text-xs font-bold"
                style={{ backgroundColor: brandColor, color: brandTextColor }}
              >
                {schoolInitials || "N"}
              </span>
            )}
            <span className="truncate font-display text-base font-bold tracking-tight text-foreground">
              {school.name}
            </span>
          </Link>

          {/* Desktop Department Nav */}
          <nav
            aria-label={t("campusDepartmentsNav")}
            className="hidden items-center gap-5 lg:flex"
          >
            <Link
              to={`/s/${school.slug}`}
              className={`text-xs font-medium whitespace-nowrap transition-colors ${
                !department ? "font-semibold text-primary" : "text-muted hover:text-foreground"
              }`}
              style={!department ? { color: brandColor } : undefined}
            >
              {t("tenantCampusHome")}
            </Link>
            {departments.slice(0, 5).map((dept) => {
              const active = department?.slug === dept.slug;
              return (
                <Link
                  key={dept.id || dept.slug}
                  to={`/s/${school.slug}/${dept.slug}`}
                  className={`text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? "font-semibold" : "text-muted hover:text-foreground"
                  }`}
                  style={active ? { color: dept.accent_color || brandColor } : undefined}
                >
                  {dept.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <Translate />
              <ThemeSwitcher />
            </div>

            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-medium leading-none whitespace-nowrap transition-[border-radius,opacity] hover:opacity-90 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              style={{
                backgroundColor: brandColor,
                borderColor: isLightBrand ? "rgba(15, 23, 42, 0.18)" : brandColor,
                color: brandTextColor,
              }}
            >
              {isAuthenticated ? (
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isAuthenticated ? t("dashboard") : t("login")}</span>
            </Link>

            <IconButton
              tone="neutral"
              size="md"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={t("toggleNavMenu")}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </IconButton>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-md-outline-variant bg-md-surface-lowest px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to={`/s/${school.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                  !department
                    ? "bg-md-secondary-container font-semibold text-md-on-secondary-container"
                    : "text-foreground hover:bg-md-surface-high"
                }`}
              >
                {t("tenantCampusHome")}
              </Link>
              {departments.map((dept) => {
                const active = department?.slug === dept.slug;
                return (
                  <Link
                    key={dept.id || dept.slug}
                    to={`/s/${school.slug}/${dept.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "bg-md-secondary-container font-semibold text-md-on-secondary-container"
                        : "text-foreground hover:bg-md-surface-high"
                    }`}
                  >
                    {dept.name}
                  </Link>
                );
              })}
              <div className="mt-2 flex items-center gap-2 border-t border-md-outline-variant pt-3 sm:hidden">
                <Translate />
                <ThemeSwitcher />
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {/* Tenant Sub-Route Bar (/s/:slug & /s/:slug/:deptSlug) */}
      <div className="border-b border-md-outline-variant bg-md-surface-low">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
          <div
            dir="ltr"
            className="font-mono-num min-w-0 max-w-full truncate text-muted"
          >
            {school.domain ? `https://${school.domain}` : ""}/s/{school.slug}
            {department ? `/${department.slug}` : ""}
          </div>
          {departments.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1">
              <Link
                to={`/s/${school.slug}`}
                className={`rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  !department
                    ? "border-md-outline-variant bg-md-surface-lowest text-foreground"
                    : "border-transparent text-muted hover:border-md-outline-variant/60 hover:bg-md-surface-lowest/60 hover:text-foreground"
                }`}
              >
                {t("tenantOverview")}
              </Link>
              {departments.map((dept) => (
                <Link
                  key={dept.id || dept.slug}
                  to={`/s/${school.slug}/${dept.slug}`}
                  className={`rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    department?.slug === dept.slug
                      ? "border-md-outline-variant bg-md-surface-lowest text-foreground"
                      : "border-transparent text-muted hover:border-md-outline-variant/60 hover:bg-md-surface-lowest/60 hover:text-foreground"
                  }`}
                >
                  {dept.name}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Main Builder Content */}
      <main className="flex-1">
        <SafeBoundary variant="page" title={t("tenantDisplayError")}>
          <PageRenderer
            sections={sections}
            globalStyles={globalStyles}
            liveData={liveData}
            school={school}
            department={department}
            device="desktop"
          />
        </SafeBoundary>
      </main>

      {/* Tenant Footer */}
      <footer className="border-t border-md-outline-variant bg-md-surface-low text-foreground">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="max-w-sm space-y-2">
              <div className="flex items-center gap-2.5">
                {showLogo ? (
                  <img
                    src={logoSrc}
                    alt={school.name}
                    onError={() => setLogoError(true)}
                    className="h-7 w-7 shrink-0 rounded-xl border border-md-outline-variant object-cover"
                  />
                ) : (
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-black/10 text-xs font-bold"
                    style={{ backgroundColor: brandColor, color: brandTextColor }}
                  >
                    {schoolInitials || "N"}
                  </span>
                )}
                <span className="font-display text-sm font-bold text-foreground">
                  {school.name}
                </span>
              </div>
              {school.tagline || school.description ? (
                <p className="text-xs leading-relaxed text-muted">
                  {school.tagline || school.description}
                </p>
              ) : null}
            </div>

            {departments.length > 0 ? (
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  {t("departmentsLabel")}
                </h3>
                <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                  {departments.map((dept) => (
                    <li key={dept.id || dept.slug}>
                      <Link
                        to={`/s/${school.slug}/${dept.slug}`}
                        className="text-muted transition-colors hover:text-foreground"
                      >
                        {dept.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-md-outline-variant pt-6 text-xs text-muted sm:flex-row">
            <span>
              {t("allRightsReserved", { year: new Date().getFullYear(), name: school.name })}
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-muted transition-colors hover:text-foreground"
            >
              <span>{t("tenantPoweredBy")}</span>
              <NiroLogo size="sm" />
            </Link>
          </div>
        </div>
      </footer>

      {/* Floating Builder Shortcut for Authenticated Staff */}
      {isAuthenticated && page?.id ? (
        <Link
          to={`/builder/${page.id}`}
          className="fixed bottom-5 start-5 z-40 inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-medium leading-none shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          style={{
            backgroundColor: brandColor,
            borderColor: isLightBrand ? "rgba(15, 23, 42, 0.18)" : brandColor,
            color: brandTextColor,
          }}
        >
          <Paintbrush className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t("tenantEditBuilder")}</span>
        </Link>
      ) : null}

      {/* Per-School AI Assistant Chat Widget */}
      <SafeBoundary variant="inline" fallback={null}>
        <SchoolAiChatWidget
          school={school}
          department={department}
          hasBottomStartFloatingAction={Boolean(isAuthenticated && page?.id)}
        />
      </SafeBoundary>
    </div>
  );
}

export default TenantLandingPage;
