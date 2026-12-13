import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
  DetailSkeleton,
  PageLoader,
  SafeBoundary,
} from "@/Components/Resilience";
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

export function TenantLandingPage() {
  const { schoolSlug, departmentSlug, pageSlug } = useParams();
  const navigate = useNavigate();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        setErrorMessage(message || "Unable to load this campus page.");
      }
    } finally {
      setLoading(false);
    }
  }, [schoolSlug, departmentSlug, pageSlug]);

  useEffect(() => {
    setMobileMenuOpen(false);
    loadPage();
  }, [loadPage]);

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

    const seoDesc = page?.seo?.description || department?.description || school.description || school.tagline;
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
      <div className="min-h-screen bg-canvas text-foreground">
        <PageLoader label="Loading campus portal..." />
        <div className="mx-auto max-w-5xl px-6 pb-16">
          <DetailSkeleton />
        </div>
      </div>
    );
  }

  if (notFound || !school) {
    return <Error404 />;
  }

  if (errorMessage) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-16 text-foreground">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-danger/10 text-danger">
            <i className="fa-solid fa-triangle-exclamation text-lg" />
          </div>
          <h1 className="font-display text-xl font-bold text-foreground">
            Unable to Load Campus Page
          </h1>
          <p className="mt-2 text-sm text-muted">{errorMessage}</p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <ActionButton onClick={loadPage} variant="primary">
              Try Again
            </ActionButton>
            <ActionButton onClick={() => navigate("/")} variant="secondary">
              Go Home
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  const brandColor =
    school.primary_color || page?.global_styles?.primaryColor || "#1d4ed8";
  const logoSrc = resolveLogoUrl(school.logo_url);
  const schoolInitials = String(school.name || "N")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const sections = page?.published_schema || page?.draft_schema || [];
  const globalStyles = page?.global_styles || {};

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      {/* Tenant Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to={`/s/${school.slug}`}
            className="flex min-w-0 items-center gap-3 group"
          >
            {logoSrc ? (
              <img
                src={logoSrc}
                alt={school.name}
                className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover shadow-2xs"
              />
            ) : (
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-xs"
                style={{ backgroundColor: brandColor }}
              >
                {schoolInitials || "N"}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                  {school.name}
                </span>
                {department ? (
                  <span
                    className="hidden rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white sm:inline-block"
                    style={{ backgroundColor: department.accent_color || brandColor }}
                  >
                    {department.name}
                  </span>
                ) : null}
              </div>
              {school.tagline ? (
                <p className="hidden truncate text-xs text-muted sm:block">
                  {school.tagline}
                </p>
              ) : null}
            </div>
          </Link>

          {/* Desktop Department Nav */}
          <nav
            aria-label="Campus Departments"
            className="hidden items-center gap-1 lg:flex"
          >
            <Link
              to={`/s/${school.slug}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                !department
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-muted hover:bg-surface-elevated hover:text-foreground"
              }`}
              style={!department ? { color: brandColor } : undefined}
            >
              Overview
            </Link>
            {departments.map((dept) => {
              const active = department?.slug === dept.slug;
              return (
                <Link
                  key={dept.id || dept.slug}
                  to={`/s/${school.slug}/${dept.slug}`}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary/10 font-semibold"
                      : "text-muted hover:bg-surface-elevated hover:text-foreground"
                  }`}
                  style={
                    active
                      ? { color: dept.accent_color || brandColor }
                      : undefined
                  }
                >
                  {dept.name}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 sm:flex">
              <Translate />
              <ThemeSwitcher />
            </div>

            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold text-white shadow-2xs transition-opacity hover:opacity-90"
              style={{ backgroundColor: brandColor }}
            >
              <i
                className={`fa-solid ${
                  isAuthenticated ? "fa-gauge-high" : "fa-right-to-bracket"
                } text-xs`}
              />
              <span>{isAuthenticated ? "Dashboard" : "Sign in"}</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-elevated lg:hidden"
            >
              <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"} text-sm`} />
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to={`/s/${school.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  !department
                    ? "bg-primary/10 font-semibold text-primary"
                    : "text-foreground hover:bg-surface-elevated"
                }`}
              >
                Overview
              </Link>
              {departments.map((dept) => {
                const active = department?.slug === dept.slug;
                return (
                  <Link
                    key={dept.id || dept.slug}
                    to={`/s/${school.slug}/${dept.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-primary/10 font-semibold text-primary"
                        : "text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    {dept.name}
                  </Link>
                );
              })}
              <div className="mt-2 flex items-center gap-2 border-t border-border pt-3 sm:hidden">
                <Translate />
                <ThemeSwitcher />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Builder Content */}
      <main className="flex-1">
        <SafeBoundary variant="page" title="Unable to display campus page">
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
      <footer className="border-t border-border bg-surface text-foreground">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="max-w-sm space-y-2">
              <div className="flex items-center gap-2.5">
                {logoSrc ? (
                  <img
                    src={logoSrc}
                    alt={school.name}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    {schoolInitials || "N"}
                  </span>
                )}
                <span className="font-display text-base font-bold text-foreground">
                  {school.name}
                </span>
              </div>
              {school.tagline || school.description ? (
                <p className="text-xs leading-relaxed text-muted">
                  {school.tagline || school.description}
                </p>
              ) : null}
            </div>

            {departments.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Departments
                </h3>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {departments.map((dept) => (
                    <li key={dept.id || dept.slug}>
                      <Link
                        to={`/s/${school.slug}/${dept.slug}`}
                        className="text-foreground/85 transition-colors hover:text-primary"
                      >
                        {dept.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted sm:flex-row">
            <span>
              &copy; {new Date().getFullYear()} {school.name}. All rights reserved.
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-muted transition-colors hover:text-foreground"
            >
              <span>Powered by</span>
              <NiroLogo size="sm" />
            </Link>
          </div>
        </div>
      </footer>

      {/* Floating Builder Shortcut for Authenticated Staff */}
      {isAuthenticated && page?.id && (
        <Link
          to={`/builder/${page.id}`}
          className="fixed bottom-5 start-5 z-40 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-transform hover:-translate-y-0.5 sm:text-sm"
          style={{ backgroundColor: brandColor }}
        >
          <i className="fa-solid fa-wand-magic-sparkles" />
          <span>Edit in Elementor Builder</span>
        </Link>
      )}

      {/* Per-School AI Assistant Chat Widget */}
      <SafeBoundary variant="inline" fallback={null}>
        <SchoolAiChatWidget school={school} department={department} />
      </SafeBoundary>
    </div>
  );
}

export default TenantLandingPage;
