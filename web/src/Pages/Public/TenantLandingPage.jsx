import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAtom, useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import moment from "moment";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  MapPin,
  Menu,
  MonitorPlay,
  Paintbrush,
  Plus,
  ShoppingCart,
  Sparkles,
  Ticket,
  TriangleAlert,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { fetchPublicPage } from "@/services/landingPages.js";
import { fetchPublicSchoolCatalog } from "@/services/schools.js";
import { listPublicSchoolCourses, resolveELearnAssetUrl } from "@/services/elearn.js";
import { getFileUrl } from "@/services/files.js";
import { extractApiErrors } from "@/config/axios.js";
import { PageRenderer } from "@/Builder/renderer/PageRenderer";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { SchoolAiChatWidget } from "@/Components/AiAgent/SchoolAiChatWidget";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { cartCountAtom, cartProductsAtom } from "@/Components/Atoms/CartFormAtoms";
import {
  ActionButton,
  PageLoader,
  SafeBoundary,
} from "@/Components/Resilience";
import { IconButton, SearchInput, StatusBadge } from "@/Components/UI/Primitives";
import { Error404 } from "@/Pages/Errors/Error404";
import { formatCurrency, translateDay } from "@/utils/i18nDynamic.js";
import { notifySuccess } from "@/utils/feedback.js";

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

function formatLevel(level, fallback) {
  if (!level) return fallback;
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || fallback;
}

function getTeacherName(teacher, fallback) {
  const user = teacher?.user ?? teacher;
  const full = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
  return full || user?.name || teacher?.name || fallback;
}

function translateGroupType(type, t) {
  switch (String(type || "").toLowerCase()) {
    case "normal":
      return t("groupTypeNormal");
    case "special":
      return t("groupTypeSpecial");
    case "individual":
      return t("groupTypeIndividual");
    case "dawarat":
      return t("dawarat");
    default:
      return type || t("groupTypeStandard");
  }
}

function formatCatalogSession(session, t) {
  if (!session) return { day: "—", time: "—", classroom: "—", dateLabel: "—" };
  if (session.starts_at) {
    const start = moment(session.starts_at);
    const end = session.ends_at ? moment(session.ends_at) : null;
    if (start.isValid()) {
      const dayLabel = translateDay(start.format("dddd"));
      const startTime = start.format("HH:mm");
      const endTime = end && end.isValid() ? end.format("HH:mm") : "";
      return {
        day: dayLabel,
        dateLabel:
          session.repeating === "weekly"
            ? t("everyDay", { day: dayLabel })
            : start.format("YYYY-MM-DD"),
        time: endTime ? `${startTime} – ${endTime}` : startTime,
        classroom: session.classroom || "—",
      };
    }
  }
  return {
    day: session.day ? translateDay(session.day) : "—",
    dateLabel: session.date || "—",
    time:
      session.startTime && session.endTime
        ? `${session.startTime} – ${session.endTime}`
        : session.startTime || "—",
    classroom: session.classroom || "—",
  };
}

function scopeCollectionByDepartment(items, department, scopeMode) {
  if (!Array.isArray(items) || items.length === 0) return [];
  if (!department || scopeMode === "global") return items;
  const deptMatched = items.filter((item) => item?.department_id === department.id);
  return deptMatched.length > 0 ? deptMatched : items;
}

export function TenantLandingPage() {
  const { t } = useTranslation();
  const { schoolSlug, departmentSlug, pageSlug } = useParams();
  const navigate = useNavigate();

  const [payload, setPayload] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [elearnCourses, setElearnCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [groupQuery, setGroupQuery] = useState("");
  const [selectedGroupLevel, setSelectedGroupLevel] = useState("all");

  const [cartCount, setCartCount] = useAtom(cartCountAtom);
  const [, setCartProducts] = useAtom(cartProductsAtom);

  const isAuthenticated = hasAuthToken();
  const currentUser = useAtomValue(userAtom);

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
      const [pageResult, catalogResult, elearnResult] = await Promise.allSettled([
        fetchPublicPage(schoolSlug, departmentSlug || null, pageSlug || null, {
          silent404: true,
          silentAuth: true,
          silent: true,
        }),
        fetchPublicSchoolCatalog(schoolSlug, {
          silent404: true,
          silentAuth: true,
          silent: true,
        }),
        listPublicSchoolCourses(schoolSlug),
      ]);

      if (pageResult.status === "rejected") {
        const err = pageResult.reason;
        const status = err?.response?.status;
        if (status === 404) {
          setNotFound(true);
        } else {
          const { message } = extractApiErrors(err);
          setErrorMessage(message || t("tenantLoadError"));
        }
        return;
      }

      setPayload(pageResult.value || null);
      if (catalogResult.status === "fulfilled") {
        setCatalog(catalogResult.value || null);
      } else {
        setCatalog(null);
      }
      if (elearnResult.status === "fulfilled" && elearnResult.value?.elearn_enabled) {
        setElearnCourses(elearnResult.value?.data || []);
      } else {
        setElearnCourses([]);
      }
    } finally {
      setLoading(false);
    }
  }, [schoolSlug, departmentSlug, pageSlug, t]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setLogoError(false);
    setGroupQuery("");
    setSelectedGroupLevel("all");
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

  const school = payload?.school || catalog?.school || null;
  const department = payload?.department || null;
  const departments = useMemo(() => {
    if (Array.isArray(payload?.departments) && payload.departments.length > 0) {
      return payload.departments;
    }
    return Array.isArray(catalog?.school?.departments) ? catalog.school.departments : [];
  }, [payload?.departments, catalog?.school?.departments]);

  const page = payload?.page || null;
  const storedRole = typeof window !== "undefined" ? window.localStorage.getItem("role") : "";
  const storedUserId = typeof window !== "undefined" ? window.localStorage.getItem("user_id") : "";
  const resolvedRole = String(currentUser?.role || currentUser?.user?.role || storedRole || "").toLowerCase();
  const resolvedUserId = currentUser?.id || currentUser?.user?.id || storedUserId || "";
  const isSchoolOwner = Boolean(
    school?.owner_id && resolvedUserId && String(school.owner_id) === String(resolvedUserId)
  );
  const canEditInBuilder =
    isAuthenticated && (isSchoolOwner || ["admin", "owner", "employee"].includes(resolvedRole));
  const liveData = useMemo(
    () => ({
      ...(payload?.live_data || {}),
      departments,
    }),
    [payload?.live_data, departments]
  );

  const moduleScopes = useMemo(
    () => catalog?.school?.module_scopes || school?.module_scopes || {},
    [catalog?.school?.module_scopes, school?.module_scopes]
  );

  const rawGroups = useMemo(() => {
    const source = Array.isArray(catalog?.groups)
      ? catalog.groups
      : Array.isArray(payload?.live_data?.groups)
        ? payload.live_data.groups
        : [];
    return scopeCollectionByDepartment(source, department, moduleScopes.groups);
  }, [catalog?.groups, payload?.live_data?.groups, department, moduleScopes.groups]);

  const dawarats = useMemo(() => {
    const source = Array.isArray(catalog?.dawarats)
      ? catalog.dawarats
      : Array.isArray(payload?.live_data?.dawarat)
        ? payload.live_data.dawarat
        : [];
    return scopeCollectionByDepartment(source, department, moduleScopes.dawarat);
  }, [catalog?.dawarats, payload?.live_data?.dawarat, department, moduleScopes.dawarat]);

  const products = useMemo(() => {
    const source = Array.isArray(catalog?.products)
      ? catalog.products
      : Array.isArray(payload?.live_data?.products)
        ? payload.live_data.products
        : [];
    return scopeCollectionByDepartment(source, department, moduleScopes.library);
  }, [catalog?.products, payload?.live_data?.products, department, moduleScopes.library]);

  const groupLevels = useMemo(() => {
    const map = new Map();
    const fallbackLevel = t("generalLevel");
    for (const grp of rawGroups) {
      if (grp?.level?.id) {
        map.set(String(grp.level.id), formatLevel(grp.level, fallbackLevel));
      } else if (grp?.level) {
        const label = formatLevel(grp.level, fallbackLevel);
        map.set(label, label);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [rawGroups, t]);

  const filteredGroups = useMemo(() => {
    const query = groupQuery.trim().toLowerCase();
    const fallbackLevel = t("generalLevel");
    const fallbackTeacher = t("niroInstructor");
    return rawGroups.filter((grp) => {
      const levelKey = grp?.level?.id
        ? String(grp.level.id)
        : formatLevel(grp?.level, fallbackLevel);
      if (selectedGroupLevel !== "all" && levelKey !== selectedGroupLevel) {
        return false;
      }
      if (query) {
        const teacherName = getTeacherName(grp.teacher, fallbackTeacher).toLowerCase();
        const mod = String(grp.module || "").toLowerCase();
        const name = String(grp.name || "").toLowerCase();
        if (!teacherName.includes(query) && !mod.includes(query) && !name.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [rawGroups, selectedGroupLevel, groupQuery, t]);

  const handleAddToCart = useCallback(
    (product) => {
      setCartProducts((prev) => {
        const existing = prev.find((item) => item.id === product.id);
        if (existing) {
          return prev.map((item) =>
            item.id === product.id ? { ...item, qte: (item.qte || 1) + 1 } : item
          );
        }
        return [...prev, { ...product, qte: 1 }];
      });
      setCartCount((prev) => prev + 1);
      notifySuccess(t("addedToCartNotice", { name: product.name }));
    },
    [setCartCount, setCartProducts, t]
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
  const studentRegisterUrl = `/register?school=${encodeURIComponent(school.slug)}&role=student`;
  const parentRegisterUrl = `/register?school=${encodeURIComponent(school.slug)}&role=supervisor`;
  const hasCatalogItems =
    rawGroups.length > 0 || dawarats.length > 0 || products.length > 0 || elearnCourses.length > 0;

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

          {/* Desktop Department Nav (keep compact so bar never crowds 1024-1440px screens) */}
          <nav
            aria-label={t("campusDepartmentsNav")}
            className="hidden min-w-0 items-center gap-4 overflow-hidden xl:flex"
          >
            <Link
              to={`/s/${school.slug}`}
              data-label="tenant-nav-home"
              className={`rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                !department ? "bg-md-primary-container font-semibold text-md-on-primary-container" : "text-muted hover:text-foreground"
              }`}
              style={!department ? { color: brandColor } : undefined}
            >
              {t("tenantCampusHome")}
            </Link>
            {departments.slice(0, 3).map((dept) => {
              const active = department?.slug === dept.slug;
              return (
                <Link
                  key={dept.id || dept.slug}
                  to={`/s/${school.slug}/${dept.slug}`}
                  data-label={`tenant-nav-dept-${dept.slug}`}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? "bg-md-primary-container font-semibold text-md-on-primary-container" : "text-muted hover:text-foreground"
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

            {!isAuthenticated ? (
              <Link
                to={studentRegisterUrl}
                data-label="Header Register as Student"
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-medium leading-none whitespace-nowrap transition-[border-radius,opacity] hover:opacity-90 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                style={{
                  backgroundColor: brandColor,
                  borderColor: isLightBrand ? "rgba(15, 23, 42, 0.18)" : brandColor,
                  color: brandTextColor,
                }}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("registerAction")}</span>
              </Link>
            ) : null}

            <Link
              to={isAuthenticated ? "/dashboard" : `/login?school=${encodeURIComponent(school.slug)}`}
              data-label={isAuthenticated ? "Portal Dashboard" : "Portal Login"}
              className={
                isAuthenticated
                  ? "inline-flex h-8 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-medium leading-none whitespace-nowrap transition-[border-radius,opacity] hover:opacity-90 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  : "inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 text-xs font-medium leading-none whitespace-nowrap text-foreground transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              }
              style={
                isAuthenticated
                  ? {
                      backgroundColor: brandColor,
                      borderColor: isLightBrand ? "rgba(15, 23, 42, 0.18)" : brandColor,
                      color: brandTextColor,
                    }
                  : undefined
              }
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
              data-label="tenant-mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={t("toggleNavMenu")}
              aria-expanded={mobileMenuOpen}
              className="xl:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </IconButton>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-md-outline-variant bg-md-surface-lowest px-4 py-3 xl:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to={`/s/${school.slug}`}
                data-label="tenant-mobile-nav-home"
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
                    data-label={`tenant-mobile-nav-dept-${dept.slug}`}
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

      {/* Primary Public Portal Enrollment CTA Strip */}
      <section
        aria-label={t("portalEnrollmentAria", { defaultValue: "School enrollment" })}
        className="border-b border-md-outline-variant bg-md-surface-lowest"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="primary">
                <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {t("portalEnrollmentBadge", { defaultValue: "Admissions open" })}
                </span>
              </StatusBadge>
              {department ? (
                <StatusBadge tone="neutral">{department.name}</StatusBadge>
              ) : null}
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("portalWelcomeHeading", {
                defaultValue: "Join {{school}}",
                school: school.name,
              })}
            </h1>
            <p className="max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
              {department?.description ||
                school.tagline ||
                school.description ||
                t("portalWelcomeSub", {
                  defaultValue:
                    "Create your student or parent account under this school portal, compare monthly groups, reserve one-time Dawarat seats, and explore the library.",
                })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={studentRegisterUrl}
              data-label="Register as Student"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border px-5 text-sm font-medium leading-none whitespace-nowrap transition-[border-radius,opacity] hover:opacity-90 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              style={{
                backgroundColor: brandColor,
                borderColor: isLightBrand ? "rgba(15, 23, 42, 0.18)" : brandColor,
                color: brandTextColor,
              }}
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t("portalRegisterStudentCta", { defaultValue: "Register as Student" })}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
            </Link>

            <Link
              to={parentRegisterUrl}
              data-label="Register as Parent"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-md-outline-variant bg-md-secondary-container px-4 text-sm font-medium leading-none whitespace-nowrap text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span>
                {t("portalRegisterParentCta", { defaultValue: "Register as Parent" })}
              </span>
            </Link>
          </div>
        </div>

        {hasCatalogItems ? (
          <div className="border-t border-md-outline-variant bg-md-surface-low/60">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {rawGroups.length > 0 ? (
                  <a
                    href="#school-groups"
                    data-label="Jump to Recurring Groups"
                    className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <Users className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t("portalGroupsNav", { defaultValue: "Monthly Groups" })}</span>
                    <span className="font-mono-num text-muted">({rawGroups.length})</span>
                  </a>
                ) : null}
                {dawarats.length > 0 ? (
                  <a
                    href="#school-dawarats"
                    data-label="Jump to One-Time Dawarat"
                    className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <Ticket className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t("dawarat")}</span>
                    <span className="font-mono-num text-muted">({dawarats.length})</span>
                  </a>
                ) : null}
                {products.length > 0 ? (
                  <a
                    href="#school-library"
                    data-label="Jump to School Library"
                    className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t("library")}</span>
                    <span className="font-mono-num text-muted">({products.length})</span>
                  </a>
                ) : null}
                {elearnCourses.length > 0 ? (
                  <a
                    href="#school-elearn"
                    data-label="Jump to E-Learn Courses"
                    className="inline-flex items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                  >
                    <MonitorPlay className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>{t("elearn", { defaultValue: "E-Learn" })}</span>
                    <span className="font-mono-num text-muted">({elearnCourses.length})</span>
                  </a>
                ) : null}
              </div>

              {cartCount > 0 ? (
                <Link
                  to="/library/cart"
                  data-label="View Library Cart"
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-md-primary-container px-3 py-1 text-xs font-medium text-md-on-primary-container transition-colors hover:opacity-90"
                >
                  <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("goToCart")}</span>
                  <span className="font-mono-num font-semibold">({cartCount})</span>
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      {/* Main Builder Content + Live School Catalog */}
      <main className="flex-1">
        {sections.length > 0 ? (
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
        ) : null}

        {/* Public School Catalog: Recurring Groups, One-Time Dawarat, School Library */}
        <section
          id="school-catalog"
          aria-label={t("portalCatalogAria", { defaultValue: "School offerings catalog" })}
          className="border-t border-md-outline-variant bg-md-surface py-12"
        >
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:px-6">
            {/* a) Recurring Monthly Groups & Pricing */}
            <div id="school-groups" className="space-y-6 scroll-mt-24">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                      {t("portalGroupsTitle", { defaultValue: "Recurring Monthly Groups & Pricing" })}
                    </h2>
                  </div>
                  <p className="text-sm text-muted">
                    {t("portalGroupsSub", {
                      defaultValue:
                        "Transparent per-group monthly tuition with live seat availability and weekly schedules.",
                    })}
                  </p>
                </div>

                {rawGroups.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <SearchInput
                      value={groupQuery}
                      onChange={setGroupQuery}
                      placeholder={t("programSearchPlaceholder")}
                      ariaLabel={t("programSearchPlaceholder")}
                      data-label="Search portal groups"
                      className="w-full sm:w-64"
                    />
                  </div>
                ) : null}
              </div>

              {groupLevels.length > 1 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-label="Filter groups level all"
                    onClick={() => setSelectedGroupLevel("all")}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedGroupLevel === "all"
                        ? "border-primary bg-md-secondary-container text-md-on-secondary-container"
                        : "border-md-outline-variant bg-md-surface-lowest text-muted hover:bg-md-surface-high hover:text-foreground"
                    }`}
                  >
                    {t("commonAllLevels")}
                  </button>
                  {groupLevels.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      data-label={`Filter groups level ${lvl.label}`}
                      onClick={() => setSelectedGroupLevel(lvl.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        selectedGroupLevel === lvl.id
                          ? "border-primary bg-md-secondary-container text-md-on-secondary-container"
                          : "border-md-outline-variant bg-md-surface-lowest text-muted hover:bg-md-surface-high hover:text-foreground"
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {filteredGroups.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-8 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {t("portalGroupsEmptyTitle", {
                      defaultValue: "No monthly study groups published yet",
                    })}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {groupQuery || selectedGroupLevel !== "all"
                      ? t("programEmptySub")
                      : t("portalGroupsEmptySub", {
                          defaultValue:
                            "Register as a student or parent to get notified when new groups open.",
                        })}
                  </p>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {filteredGroups.map((group) => {
                    const teacherName = getTeacherName(group.teacher, t("niroInstructor"));
                    const sessions = Array.isArray(group.sessions) ? group.sessions : [];
                    const capacity = Number(group.capacity ?? 0);
                    const enrolledCount = Number(
                      group.enrolled_count ?? group.students_count ?? 0
                    );
                    const remainingSeats =
                      group.remaining_seats !== undefined && group.remaining_seats !== null
                        ? Number(group.remaining_seats)
                        : Math.max(0, capacity - enrolledCount);
                    const isFull = capacity > 0 && remainingSeats <= 0;
                    const price = Number(group.price_per_month ?? 0);
                    const sessionCount = Number(group.nb_session || sessions.length || 0);

                    return (
                      <article
                        key={group.id}
                        className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 transition-colors hover:border-primary/40"
                      >
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <h3 className="font-display text-lg font-bold text-foreground">
                                {group.module || group.name || t("studyGroupFallback")}
                              </h3>
                              <p className="text-xs text-muted">
                                {group.name && group.module && group.name !== group.module
                                  ? `${group.name} · ${teacherName}`
                                  : teacherName}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge tone="primary">
                                {t("monthlyRecurringBadge", { defaultValue: "Monthly" })}
                              </StatusBadge>
                              {group.type ? (
                                <StatusBadge tone="neutral" className="capitalize">
                                  {translateGroupType(group.type, t)}
                                </StatusBadge>
                              ) : null}
                              <StatusBadge tone="neutral">
                                {formatLevel(group.level, t("generalLevel"))}
                              </StatusBadge>
                            </div>
                          </div>

                          {/* Per-group monthly pricing + sessions + seats strip */}
                          <div className="grid grid-cols-3 gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
                            <div>
                              <span className="block text-xs text-muted">{t("tuitionLabel")}</span>
                              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                                {price > 0
                                  ? `${formatCurrency(price, "DZD")} / ${t("perMonthShort", { defaultValue: "mo" })}`
                                  : t("onInquiry")}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-muted">
                                {t("sessionsPerCycleLabel")}
                              </span>
                              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                                {t("widgetSessionsCount", { count: sessionCount })}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-muted">
                                {t("portalSeatsHeader", { defaultValue: "Seats" })}
                              </span>
                              <span
                                className={`font-mono-num mt-0.5 block text-sm font-semibold ${
                                  isFull ? "text-danger" : "text-foreground"
                                }`}
                              >
                                {capacity > 0
                                  ? isFull
                                    ? t("groupFullBadge", { defaultValue: "Full" })
                                    : t("seatsRemainingShort", {
                                        defaultValue: "{{remaining}} / {{capacity}} left",
                                        remaining: remainingSeats,
                                        capacity,
                                      })
                                  : t("openCapacity")}
                              </span>
                              {capacity > 0 ? (
                                <span className="font-mono-num block text-xs text-muted">
                                  {t("enrolledCountShort", {
                                    defaultValue: "{{count}} enrolled",
                                    count: enrolledCount,
                                  })}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {/* Weekly Schedule */}
                          <div className="space-y-2">
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                              <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                              <span>{t("sessionTimetable")}</span>
                            </p>
                            {sessions.length > 0 ? (
                              <ul className="space-y-1.5">
                                {sessions.slice(0, 4).map((session, idx) => {
                                  const row = formatCatalogSession(session, t);
                                  return (
                                    <li
                                      key={session.id ?? idx}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-md-outline-variant/70 bg-md-surface px-3 py-2 text-xs"
                                    >
                                      <span className="font-medium text-foreground">
                                        {row.dateLabel}
                                      </span>
                                      <span className="font-mono-num flex items-center gap-2 text-muted">
                                        <Clock className="h-3 w-3 text-primary" aria-hidden="true" />
                                        <span>{row.time}</span>
                                        {row.classroom && row.classroom !== "—" ? (
                                          <span className="rounded-full bg-md-surface-container px-2 py-0.5 text-foreground">
                                            {row.classroom}
                                          </span>
                                        ) : null}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-md-outline-variant bg-md-surface-low/50 px-3 py-2.5 text-xs text-muted">
                                {t("programSessionsSoon")}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-md-outline-variant pt-4">
                          <Link
                            to={`/group/${group.id}?school=${encodeURIComponent(school.slug)}`}
                            state={{ group, teacher: group.teacher, school }}
                            data-label={`View group ${group.module || group.name}`}
                            className="inline-flex h-9 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            {t("commonViewDetails")}
                          </Link>

                          <Link
                            to={studentRegisterUrl}
                            data-label={`Enroll in group ${group.module || group.name}`}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <span>{t("enrollNow")}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* b) One-Time Dawarat */}
            <div id="school-dawarats" className="space-y-6 scroll-mt-24">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                    {t("portalDawaratsTitle", { defaultValue: "One-Time Dawarat Workshops" })}
                  </h2>
                </div>
                <p className="text-sm text-muted">
                  {t("portalDawaratsSub", {
                    defaultValue:
                      "Focused intensive workshops with a one-time ticket pass, fixed sessions, and confirmed amphitheater seating.",
                  })}
                </p>
              </div>

              {dawarats.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-8 text-center">
                  <p className="text-sm font-medium text-foreground">{t("dawaratEmptyTitle")}</p>
                  <p className="mt-1 text-xs text-muted">{t("dawaratEmptySub")}</p>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {dawarats.map((dawarat) => {
                    const sessions = Array.isArray(dawarat.sessions) ? dawarat.sessions : [];
                    const capacity = Number(dawarat.capacity ?? dawarat.amphi?.capacity ?? 0);
                    const ticketsCount = Number(dawarat.tickets_count ?? 0);
                    const remainingSeats =
                      dawarat.remaining_seats !== undefined && dawarat.remaining_seats !== null
                        ? Number(dawarat.remaining_seats)
                        : Math.max(0, capacity - ticketsCount);
                    const ticketPrice = Number(dawarat.price_per_month ?? 0);
                    const fixedSessions = Number(dawarat.nb_session || sessions.length || 0);
                    const defaultTeacher = getTeacherName(dawarat.teacher, t("niroInstructor"));

                    return (
                      <article
                        key={dawarat.id}
                        className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 transition-colors hover:border-primary/40"
                      >
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <h3 className="font-display text-lg font-bold text-foreground">
                                {dawarat.module || dawarat.name || t("dawarat")}
                              </h3>
                              {dawarat.amphi?.name ? (
                                <p className="flex items-center gap-1.5 text-xs text-muted">
                                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                                  <span>
                                    {dawarat.amphi.name}
                                    {dawarat.amphi.location ? ` · ${dawarat.amphi.location}` : ""}
                                  </span>
                                </p>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge tone="primary">
                                {t("oneTimeWorkshopBadge", { defaultValue: "One-time" })}
                              </StatusBadge>
                              {dawarat.level ? (
                                <StatusBadge tone="neutral">
                                  {formatLevel(dawarat.level, t("generalLevel"))}
                                </StatusBadge>
                              ) : null}
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
                            <div>
                              <span className="block text-xs text-muted">{t("ticketFee")}</span>
                              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                                {ticketPrice > 0
                                  ? formatCurrency(ticketPrice, "DZD")
                                  : t("dawaratFreeInquiry")}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-muted">
                                {t("fixedSessionsLabel", { defaultValue: "Fixed sessions" })}
                              </span>
                              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                                {t("widgetSessionsCount", { count: fixedSessions })}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs text-muted">
                                {t("portalSeatsHeader", { defaultValue: "Seats" })}
                              </span>
                              <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                                {capacity > 0
                                  ? t("dawaratSeatsRemaining", { count: remainingSeats })
                                  : t("openCapacity")}
                              </span>
                            </div>
                          </div>

                          {/* Sessions & teachers per session */}
                          <div className="space-y-2">
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                              <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                              <span>{t("dawaratSessions")}</span>
                            </p>
                            {sessions.length > 0 ? (
                              <ul className="space-y-1.5">
                                {sessions.map((session, idx) => {
                                  const row = formatCatalogSession(session, t);
                                  const sessionTeachers = Array.isArray(session.session_teachers)
                                    ? session.session_teachers
                                        .map((st) => getTeacherName(st.teacher, ""))
                                        .filter(Boolean)
                                    : [];
                                  const teachersLabel =
                                    sessionTeachers.length > 0
                                      ? sessionTeachers.join(", ")
                                      : defaultTeacher;

                                  return (
                                    <li
                                      key={session.id ?? idx}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-md-outline-variant/70 bg-md-surface px-3 py-2 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-medium text-foreground">
                                          {row.dateLabel}
                                        </span>
                                        <span className="mx-1.5 text-muted">·</span>
                                        <span className="text-muted">{teachersLabel}</span>
                                      </div>
                                      <span className="font-mono-num text-muted">{row.time}</span>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <p className="rounded-xl border border-dashed border-md-outline-variant bg-md-surface-low/50 px-3 py-2.5 text-xs text-muted">
                                {t("dawaratWithTeacher", { teacher: defaultTeacher })}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-md-outline-variant pt-4">
                          <span className="font-mono-num text-xs text-muted">
                            {capacity > 0
                              ? t("ticketsReservedCount", {
                                  defaultValue: "{{count}} reserved",
                                  count: ticketsCount,
                                })
                              : ""}
                          </span>
                          <Link
                            to={`/dawarat/${dawarat.id}/register`}
                            data-label={`Reserve Dawarat ${dawarat.module || dawarat.name}`}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t("reserveSeat")}</span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* c) School Library */}
            <div id="school-library" className="space-y-6 scroll-mt-24">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                      {t("portalLibraryTitle", { defaultValue: "School Library" })}
                    </h2>
                  </div>
                  <p className="text-sm text-muted">
                    {t("portalLibrarySub", {
                      defaultValue:
                        "Textbooks, exam workbooks, and curated materials published for this school.",
                    })}
                  </p>
                </div>

                <Link
                  to="/library/cart"
                  data-label="Open Library Cart"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("goToCart")}</span>
                  {cartCount > 0 ? (
                    <span className="font-mono-num rounded-full bg-md-primary-container px-2 py-0.5 text-xs font-semibold text-md-on-primary-container">
                      {cartCount}
                    </span>
                  ) : null}
                </Link>
              </div>

              {products.length === 0 ? (
                <div className="rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-8 text-center">
                  <p className="text-sm font-medium text-foreground">{t("libraryEmptyTitle")}</p>
                  <p className="mt-1 text-xs text-muted">{t("libraryEmptySub")}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {products.map((product) => {
                    const authorDisplay =
                      product.ownership_type === "teacher" && product.author_teacher?.user
                        ? getTeacherName(product.author_teacher, t("author"))
                        : product.author_name || school.name;
                    const inStock = Number(product.qte ?? 0) > 0;

                    return (
                      <article
                        key={product.id}
                        className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest transition-colors hover:border-primary/40"
                      >
                        <div>
                          <div className="border-b border-md-outline-variant bg-md-surface-low/60 p-3">
                            <SafeBoundary variant="inline" fallback={null}>
                              <ProductPhotos product={product} />
                            </SafeBoundary>
                          </div>

                          <div className="space-y-2 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/products/${product.id}`}
                                data-label={`View product ${product.name}`}
                                className="line-clamp-2 text-sm font-semibold text-foreground transition-colors hover:text-primary"
                              >
                                {product.name}
                              </Link>
                              <span className="font-mono-num shrink-0 text-sm font-bold text-primary">
                                {formatCurrency(product.price ?? 0, "DZD")}
                              </span>
                            </div>

                            <p className="truncate text-xs text-muted">
                              {t("author")}: {authorDisplay}
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <StatusBadge tone={inStock ? "success" : "danger"}>
                                {inStock
                                  ? t("inStockCount", {
                                      defaultValue: "{{count}} in stock",
                                      count: Number(product.qte ?? 0),
                                    })
                                  : t("widgetOutOfStock")}
                              </StatusBadge>
                              {product.level ? (
                                <StatusBadge tone="neutral">{product.level}</StatusBadge>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 border-t border-md-outline-variant bg-md-surface-low/40 p-4 pt-3">
                          <ActionButton
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={!inStock}
                            data-label={`Add to cart ${product.name}`}
                            onClick={() => handleAddToCart(product)}
                            className="flex-1"
                          >
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{t("addToCart")}</span>
                          </ActionButton>
                          <Link
                            to={`/products/${product.id}`}
                            data-label={`View item ${product.name}`}
                            className="inline-flex h-8 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
                          >
                            {t("commonViewDetails")}
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* d) School E-Learn Courses */}
            {elearnCourses.length > 0 ? (
              <div id="school-elearn" className="space-y-6 scroll-mt-24">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
                        <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                        {t("elearnCourses", { defaultValue: "E-Learn Online Courses" })}
                      </h2>
                    </div>
                    <p className="text-sm text-muted">
                      {t("portalELearnSub", {
                        defaultValue: "Self-paced interactive courses, live whiteboards, and streaming video tracks.",
                      })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {elearnCourses.map((course) => (
                    <article
                      key={course.id}
                      className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest transition-colors hover:border-primary/40"
                    >
                      <div>
                        {course.cover_image ? (
                          <img
                            src={resolveELearnAssetUrl(course.cover_image)}
                            alt={course.title}
                            className="h-40 w-full border-b border-md-outline-variant object-cover"
                          />
                        ) : (
                          <div className="flex h-32 items-center justify-center border-b border-md-outline-variant bg-md-primary-container/30 text-primary">
                            <MonitorPlay className="h-9 w-9" aria-hidden="true" />
                          </div>
                        )}
                        <div className="space-y-2 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-foreground line-clamp-2">
                              {course.title}
                            </h3>
                            <span className="font-mono-num shrink-0 text-sm font-bold text-primary">
                              {Number(course.effective_price) === 0
                                ? t("free", { defaultValue: "Free" })
                                : formatCurrency(course.effective_price ?? course.price ?? 0, "DZD")}
                            </span>
                          </div>
                          {course.target_audience && (
                            <p className="line-clamp-2 text-xs text-muted">{course.target_audience}</p>
                          )}
                          <div className="text-xs text-muted">
                            {course.lessons_count ?? 0} {t("lessons", { defaultValue: "steps" })} ·{" "}
                            {course.delivery_mode}
                          </div>
                        </div>
                      </div>
                      <div className="border-t border-md-outline-variant bg-md-surface-low/40 p-4">
                        <Link
                          to={isAuthenticated ? `/elearn/learn/${course.id}` : `/register?school=${encodeURIComponent(school.slug)}&role=student`}
                          data-label={`elearn-course-cta-${course.id}`}
                          className="inline-flex h-9 w-full items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                        >
                          {isAuthenticated
                            ? t("elearnOpenCourse", { defaultValue: "Open Course" })
                            : t("enrollNow", { defaultValue: "Register & Enroll" })}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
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
      {canEditInBuilder && page?.id ? (
        <Link
          to={`/builder/${page.id}`}
          data-label="tenant-edit-builder"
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
          hasBottomStartFloatingAction={Boolean(canEditInBuilder && page?.id)}
        />
      </SafeBoundary>
    </div>
  );
}

export default TenantLandingPage;
