import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarCheck,
  CalendarDays,
  FilePen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Megaphone,
  Paintbrush,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Settings,
  ShieldCheck,
  Ticket,
  UserCircle,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { BrandKitModal } from "@/Components/Brand/NiroBrand";
import { TenantSwitcher } from "@/Components/Saas/TenantSwitcher";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { translateRole } from "@/utils/i18nDynamic.js";

const NAV_SECTIONS = [
  {
    id: "platform",
    titleKey: "secPlatform",
    items: [
      { to: "/dashboard", labelKey: "navExecutiveOverview", icon: LayoutDashboard },
      {
        to: "/saas/schools",
        labelKey: "navSchools",
        icon: Building2,
        roles: ["admin", "employee"],
      },
      {
        to: "/saas/departments",
        labelKey: "navDepartments",
        icon: Layers,
        roles: ["admin", "employee"],
      },
      {
        to: "/saas/pages",
        labelKey: "navBuilder",
        icon: Paintbrush,
        roles: ["admin", "employee"],
      },
      {
        to: "/saas/ai-agent",
        labelKey: "navAiStudio",
        icon: Bot,
        roles: ["admin", "employee"],
      },
    ],
  },
  {
    id: "operations",
    titleKey: "secOperations",
    items: [
      {
        to: "/students",
        labelKey: "navStudents",
        icon: GraduationCap,
        roles: ["admin", "employee"],
        sectionPermission: "user-management",
        permission: "students",
      },
      {
        to: "/teachers",
        labelKey: "navTeachers",
        icon: Users,
        roles: ["admin", "employee"],
        sectionPermission: "user-management",
        permission: "teachers",
      },
      {
        to: "/parents",
        labelKey: "navParents",
        icon: Users,
        roles: ["admin", "employee"],
        sectionPermission: "user-management",
        permission: "parents",
      },
      {
        to: "/groups",
        labelKey: "navGroups",
        icon: Layers,
        roles: ["admin", "employee"],
        sectionPermission: "department-management",
        permission: "groups",
      },
      {
        to: "/levels",
        labelKey: "navLevels",
        icon: Layers,
        roles: ["admin", "employee"],
        sectionPermission: "department-management",
        permission: "levels",
      },
      {
        to: "/sessions",
        labelKey: "navSessions",
        icon: CalendarDays,
        roles: ["admin", "employee"],
        sectionPermission: "department-management",
        permission: "sessions",
      },
      {
        to: "/attendance",
        labelKey: "navAttendance",
        icon: CalendarCheck,
        roles: ["admin", "employee"],
        sectionPermission: "department-management",
        permission: "attendance",
      },
      {
        to: "/exams",
        labelKey: "navExams",
        icon: FilePen,
        roles: ["admin", "employee"],
        sectionPermission: "department-management",
        permission: "exams",
      },
      {
        to: "/dawarat/dashboard",
        labelKey: "navDawaratSeating",
        icon: Ticket,
        roles: ["admin", "employee"],
        sectionPermission: "dawarat-management",
        permission: "dawarat",
        matchPrefixes: ["/dawarat"],
      },
      {
        to: "/library/dashboard",
        labelKey: "navLibraryStore",
        icon: BookOpen,
        roles: ["admin", "employee"],
        sectionPermission: "library-management",
        permission: "library",
        matchPrefixes: ["/library/dashboard", "/library/clients", "/library/orders", "/library/products"],
      },
    ],
  },
  {
    id: "governance",
    titleKey: "secGovernance",
    items: [
      {
        to: "/financials",
        labelKey: "navFinancials",
        icon: Wallet,
        roles: ["admin", "employee"],
        permission: "financials",
      },
      {
        to: "/stats",
        labelKey: "navFinancialStats",
        icon: PieChart,
        roles: ["admin", "employee"],
        permission: "statistics",
      },
      {
        to: "/users",
        labelKey: "navIdentity",
        icon: ShieldCheck,
        roles: ["admin", "employee"],
        sectionPermission: "user-management",
        permission: "users",
      },
      {
        to: "/news",
        labelKey: "navNews",
        icon: Megaphone,
        permission: "news",
        matchPrefixes: ["/news", "/posts"],
      },
      {
        to: "/inbox",
        labelKey: "navLiveAlerts",
        icon: Bell,
      },
      {
        to: "/profile",
        labelKey: "navProfile",
        icon: UserCircle,
      },
      {
        to: "/settings",
        labelKey: "navSettings",
        icon: Settings,
      },
    ],
  },
];

const KNOWN_ROLES = new Set(["admin", "owner", "employee", "teacher", "student", "parent", "supervisor"]);

export function Sidebar({
  sidebar,
  setSidebar,
  collapsed = false,
  onToggleCollapse,
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const user = useAtomValue(userAtom);
  const role = user?.role || window.localStorage.getItem("role") || "";
  const [brandKitOpen, setBrandKitOpen] = useState(false);

  const permissions = useMemo(
    () =>
      (user?.permissions ?? [])
        .map((item) => (typeof item === "string" ? item : item?.name))
        .filter(Boolean),
    [user]
  );

  const visibleSections = useMemo(() => {
    if (!KNOWN_ROLES.has(role)) return [];

    return NAV_SECTIONS.map((section) => {
      const items = section.items.filter((item) => {
        if (item.roles && !item.roles.includes(role)) return false;
        if (role === "employee") {
          if (item.sectionPermission && !permissions.includes(item.sectionPermission)) {
            return false;
          }
          if (item.permission && !permissions.includes(item.permission)) {
            return false;
          }
        }
        return true;
      });
      return { ...section, items };
    }).filter((section) => section.items.length > 0);
  }, [permissions, role]);

  useEffect(() => {
    if (sidebar === "flex" && typeof setSidebar === "function") {
      setSidebar("hidden");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  if (!KNOWN_ROLES.has(role)) {
    return null;
  }

  const isMobileOpen = sidebar === "flex" || sidebar === true;

  const closeMobile = () => {
    if (typeof setSidebar === "function") {
      setSidebar("hidden");
    }
  };

  const isItemActive = (item) => {
    if (pathname === item.to) return true;
    if (item.to !== "/dashboard" && pathname.startsWith(`${item.to}/`)) return true;
    if (Array.isArray(item.matchPrefixes)) {
      return item.matchPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
    }
    return false;
  };

  return (
    <>
      {isMobileOpen ? (
        <div
          onClick={closeMobile}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-slate-950/75 lg:hidden"
        />
      ) : null}

      <aside
        aria-label={t("sidebarNavAria", { defaultValue: "Sidebar navigation" })}
        className={`no-print fixed inset-y-0 start-0 z-50 flex h-screen shrink-0 flex-col border-e border-md-outline-variant bg-md-surface-low text-foreground transition-[width] duration-200 lg:sticky lg:top-0 lg:z-30 lg:h-dvh lg:self-start lg:flex ${
          isMobileOpen ? "flex" : "hidden lg:flex"
        } ${collapsed ? "lg:w-16" : "w-64"}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-md-outline-variant px-4 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link
            to="/"
            onClick={closeMobile}
            className="flex items-center"
            aria-label={t("niroHomeAria", { defaultValue: "Niro Home" })}
          >
            <NiroLogo size="sm" showText={!collapsed} showIcon={collapsed} />
          </Link>

          {!collapsed ? (
            <div className="flex items-center gap-1.5">
              <IconButton
                tone="neutral"
                size="md"
                onClick={closeMobile}
                aria-label={t("close")}
                className="lg:hidden"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
          ) : null}
        </div>

        {/* Multi-Tenant School Complex Switcher */}
        {!collapsed && (role === "admin" || role === "owner" || role === "employee") ? (
          <SafeBoundary variant="inline" fallback={null}>
            <TenantSwitcher variant="sidebar" />
          </SafeBoundary>
        ) : null}

        {/* Principal Daily Desk Launcher */}
        {role === "admin" || role === "owner" || role === "employee" ? (
          <div className="border-b border-md-outline-variant px-3 py-2.5">
            <Link
              to="/principal-desk"
              onClick={closeMobile}
              data-label="navPrincipalDesk"
              title={
                collapsed
                  ? t("principalDesk", { defaultValue: "Principal Desk" })
                  : undefined
              }
              className={`flex items-center rounded-full border border-primary/25 bg-md-primary-container text-xs font-semibold text-md-on-primary-container transition-[border-radius,background-color] hover:border-primary/45 hover:bg-md-primary-container/85 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                collapsed
                  ? "h-9 w-full justify-center px-0"
                  : "justify-between gap-2 px-3.5 py-2"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed ? (
                  <span className="truncate">
                    {t("principalDesk", { defaultValue: "Principal Desk" })}
                  </span>
                ) : null}
              </span>
            </Link>
          </div>
        ) : null}

        {/* Navigation Sections */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {visibleSections.map((section) => {
            const isStaffRole = role === "admin" || role === "employee";
            const sectionTitle = isStaffRole
              ? t(section.titleKey)
              : section.id === "platform"
                ? t("dashboard")
                : t("account");
            return (
            <div key={section.id} className="space-y-1">
              {!collapsed ? (
                <div className="mb-1.5 px-2.5 text-xs font-medium text-muted">
                  {sectionTitle}
                </div>
              ) : (
                <div className="mx-auto my-2 h-px w-6 bg-md-outline-variant" />
              )}

              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isItemActive(item);
                  const effectiveKey =
                    item.to === "/dashboard" && role !== "admin"
                      ? "dashboard"
                      : item.labelKey;
                  const itemLabel = t(effectiveKey);

                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={closeMobile}
                        data-label={item.labelKey}
                        title={collapsed ? itemLabel : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center rounded-full border px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-[border-radius,background-color,color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          collapsed ? "justify-center px-0" : "gap-2.5"
                        } ${
                          active
                            ? "border-md-outline-variant/50 bg-md-secondary-container font-semibold text-md-on-secondary-container"
                            : "border-transparent text-muted hover:bg-md-surface-high hover:text-foreground"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-md-on-secondary-container" : "text-muted"
                          }`}
                          aria-hidden="true"
                        />
                        {!collapsed ? (
                          <span className="truncate">{itemLabel}</span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
            );
          })}
        </nav>

        {/* Footer Brand Kit, Role & Collapse Control */}
        <div className="space-y-2 border-t border-md-outline-variant p-3">
          {!collapsed ? (
            <div className="flex items-center justify-between px-1 py-0.5 text-xs">
              <span className="text-muted">{t("roleLabel")}</span>
              <span className="font-semibold capitalize text-foreground">
                {translateRole(role)}
              </span>
            </div>
          ) : null}

          {collapsed ? (
            <IconButton
              tone="primary"
              size="md"
              onClick={() => setBrandKitOpen(true)}
              aria-label={t("brandKitShort")}
              title={t("brandKitShort")}
              className="w-full"
            >
              <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </IconButton>
          ) : (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setBrandKitOpen(true)}
              title={t("brandKitShort")}
              className="w-full"
            >
              <Palette className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{t("brandKitShort")}</span>
            </ActionButton>
          )}

          {typeof onToggleCollapse === "function" ? (
            collapsed ? (
              <IconButton
                tone="neutral"
                size="md"
                onClick={onToggleCollapse}
                aria-label={t("collapseSidebar")}
                title={t("collapseSidebar")}
                className="hidden w-full lg:inline-flex"
              >
                <PanelLeftOpen className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </IconButton>
            ) : (
              <ActionButton
                variant="outline"
                size="sm"
                onClick={onToggleCollapse}
                title={t("collapseSidebar")}
                className="hidden w-full text-muted hover:text-foreground lg:inline-flex"
              >
                <PanelLeftClose className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span>{t("collapseSidebar")}</span>
              </ActionButton>
            )
          ) : null}
        </div>
      </aside>
      <BrandKitModal open={brandKitOpen} onClose={() => setBrandKitOpen(false)} />
    </>
  );
}

export default Sidebar;
