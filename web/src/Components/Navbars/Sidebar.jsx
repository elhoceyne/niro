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
  Megaphone,
  MonitorPlay,
  Paintbrush,
  Palette,
  PieChart,
  Receipt,
  Settings,
  ShieldCheck,
  Ticket,
  UserCircle,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { BrandKitModal } from "@/Components/Brand/NiroBrand";
import { TenantSwitcher } from "@/Components/Saas/TenantSwitcher";
import { SafeBoundary } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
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
        roles: ["admin"],
      },
      {
        to: "/saas/platform",
        labelKey: "navSaasPlatform",
        defaultLabel: "Niro Platform ERP",
        icon: ShieldCheck,
        roles: ["admin", "employee"],
        requiresPlatformPerm: true,
      },
      {
        to: "/saas/departments",
        labelKey: "navDepartments",
        icon: Layers,
        roles: ["admin", "owner", "employee"],
      },
      {
        to: "/saas/pages",
        labelKey: "navBuilder",
        icon: Paintbrush,
        roles: ["admin", "owner", "employee"],
      },
      {
        to: "/saas/ai-agent",
        labelKey: "navAiStudio",
        icon: Bot,
        roles: ["admin", "owner", "employee"],
        featureFlag: "ai_agent",
      },
    ],
  },
  {
    id: "operations",
    titleKey: "secOperations",
    items: [
      {
        to: "/parent-portal",
        labelKey: "navParentPortal",
        defaultLabel: "Parent Portal",
        icon: Users,
        roles: ["parent", "supervisor", "admin"],
      },
      {
        to: "/my-portal",
        labelKey: "navMyPortal",
        defaultLabel: "My Portal",
        icon: GraduationCap,
        roles: ["student", "client", "parent", "supervisor", "admin"],
      },
      // Non-staff self-service routes
      {
        to: "/students",
        labelKey: "navMyChildren",
        defaultLabel: "My Children",
        icon: GraduationCap,
        roles: ["parent", "supervisor"],
      },
      {
        to: "/students",
        labelKey: "navStudents",
        icon: GraduationCap,
        roles: ["admin", "owner", "employee", "teacher"],
        sectionPermission: "user-management",
        permission: "students",
      },
      {
        to: "/teachers",
        labelKey: "navTeachers",
        icon: Users,
        roles: ["admin", "owner", "employee"],
        sectionPermission: "user-management",
        permission: "teachers",
      },
      {
        to: "/parents",
        labelKey: "navParents",
        icon: Users,
        roles: ["admin", "owner", "employee"],
        sectionPermission: "user-management",
        permission: "parents",
      },
      {
        to: "/groups",
        labelKey: "navGroups",
        icon: Layers,
        roles: ["admin", "owner", "employee", "teacher", "student"],
        sectionPermission: "department-management",
        permission: "groups",
      },
      {
        to: "/levels",
        labelKey: "navLevels",
        icon: Layers,
        roles: ["admin", "owner", "employee"],
        sectionPermission: "department-management",
        permission: "levels",
      },
      {
        to: "/sessions",
        labelKey: "navSessions",
        icon: CalendarDays,
        roles: ["admin", "owner", "employee", "teacher", "student"],
        sectionPermission: "department-management",
        permission: "sessions",
      },
      {
        to: "/attendance",
        labelKey: "navAttendance",
        icon: CalendarCheck,
        roles: ["admin", "owner", "employee", "teacher"],
        sectionPermission: "department-management",
        permission: "attendance",
      },
      {
        to: "/exams",
        labelKey: "navExams",
        icon: FilePen,
        roles: ["admin", "owner", "employee", "teacher"],
        sectionPermission: "department-management",
        permission: "exams",
        featureFlag: "online_exams",
      },
      {
        to: "/my-checkouts",
        labelKey: "navFinCheckouts",
        defaultLabel: "Checkouts",
        icon: Wallet,
        roles: ["student", "parent", "supervisor"],
      },
      {
        to: "/my-exams",
        labelKey: "navExams",
        icon: FilePen,
        roles: ["student"],
        featureFlag: "online_exams",
      },
      {
        to: "/my-receipts",
        labelKey: "receipts",
        icon: Receipt,
        roles: ["student", "parent", "supervisor"],
      },
      {
        to: "/dawarat/dashboard",
        labelKey: "navDawaratSeating",
        icon: Ticket,
        roles: ["admin", "owner", "employee"],
        sectionPermission: "dawarat-management",
        permission: "dawarat",
        matchPrefixes: ["/dawarat"],
        children: [
          { to: "/dawarat/dashboard", labelKey: "dawarat", defaultLabel: "Dawarat" },
          { to: "/dawarat/amphitheaters", labelKey: "navDawAmphis", defaultLabel: "Amphitheaters" },
          { to: "/dawarat/groups", labelKey: "navDawGroups", defaultLabel: "Dawarat Groups" },
          { to: "/dawarat/sessions", labelKey: "navSessions" },
          { to: "/dawarat/tickets", labelKey: "navDawTickets", defaultLabel: "Tickets" },
          { to: "/dawarat/presences", labelKey: "navDawPresence", defaultLabel: "Presence" },
          { to: "/dawarat/waiting-list", labelKey: "waitingList", defaultLabel: "Waiting List" },
        ],
      },
      {
        to: "/library/dashboard",
        labelKey: "navLibraryStore",
        icon: BookOpen,
        roles: ["admin", "owner", "employee"],
        sectionPermission: "library-management",
        permission: "library",
        matchPrefixes: ["/library/dashboard", "/library/clients", "/library/orders", "/library/products"],
        children: [
          { to: "/library/dashboard", labelKey: "navLibDashboard", defaultLabel: "Library Dashboard" },
          { to: "/library/products", labelKey: "navLibProducts", defaultLabel: "Products" },
          { to: "/library/orders", labelKey: "navLibOrders", defaultLabel: "Orders" },
          { to: "/library/clients", labelKey: "navLibClients", defaultLabel: "Library Client" },
        ],
      },
      {
        to: "/elearn/dashboard",
        labelKey: "navELearnPortal",
        defaultLabel: "E-Learn",
        icon: MonitorPlay,
        roles: ["admin", "owner", "employee", "teacher", "student"],
        sectionPermission: "elearn-management",
        permission: "elearn",
        requiresElearn: true,
        matchPrefixes: ["/elearn"],
        children: [
          { to: "/elearn/dashboard", labelKey: "navELearnHub", defaultLabel: "E-Learn Hub" },
          { to: "/elearn/courses", labelKey: "navELearnCourses", defaultLabel: "Courses" },
          { to: "/elearn/whiteboards", labelKey: "navELearnWhiteboards", defaultLabel: "Whiteboards" },
          { to: "/elearn/meetings", labelKey: "navELearnMeetings", defaultLabel: "Meetings" },
        ],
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
        roles: ["admin", "owner", "employee"],
        permission: "financials",
        matchPrefixes: ["/financials"],
        children: [
          { to: "/financials", labelKey: "navFinOverview", defaultLabel: "Financials" },
          { to: "/financials/fees", labelKey: "navFinFees", defaultLabel: "Inscription Fees" },
          { to: "/financials/checkouts", labelKey: "navFinCheckouts", defaultLabel: "Checkouts" },
          { to: "/financials/transactions", labelKey: "navFinTransactions", defaultLabel: "Transactions" },
          { to: "/financials/expenses", labelKey: "navFinExpenses", defaultLabel: "Expenses" },
        ],
      },
      {
        to: "/stats",
        labelKey: "navFinancialStats",
        icon: PieChart,
        roles: ["admin", "owner", "employee"],
        permission: "statistics",
      },
      {
        to: "/users",
        labelKey: "navIdentity",
        icon: ShieldCheck,
        roles: ["admin", "owner", "employee"],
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

const KNOWN_ROLES = new Set(["admin", "owner", "employee", "teacher", "student", "parent", "supervisor", "client"]);

export function Sidebar({
  sidebar,
  setSidebar,
  collapsed = false,
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const user = useAtomValue(userAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchool = schools?.find((s) => String(s.id) === String(activeSchoolId)) || schools?.[0] || null;
  const elearnEnabled = activeSchool ? Boolean(activeSchool.elearn_enabled) : true;
  const featureFlags = useMemo(
    () => activeSchool?.feature_flags || {},
    [activeSchool?.feature_flags]
  );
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
        if (item.requiresElearn && role !== "admin" && !elearnEnabled) return false;
        if (
          item.featureFlag &&
          role !== "admin" &&
          featureFlags &&
          Object.prototype.hasOwnProperty.call(featureFlags, item.featureFlag) &&
          !featureFlags[item.featureFlag]
        ) {
          return false;
        }
        if (item.requiresPlatformPerm && role === "employee") {
          return permissions.some((p) => String(p).startsWith("saas_"));
        }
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
  }, [elearnEnabled, featureFlags, permissions, role]);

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

        {/* Navigation Sections */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {visibleSections.map((section) => {
            const isStaffRole = role === "admin" || role === "owner" || role === "employee";
            const sectionTitle = isStaffRole
              ? t(section.titleKey)
              : section.id === "platform"
                ? t("dashboard")
                : section.id === "operations"
                  ? t("secOperations")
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
                  const itemLabel = t(
                    effectiveKey,
                    item.defaultLabel ? { defaultValue: item.defaultLabel } : undefined
                  );

                  return (
                    <li key={`${item.to}:${item.labelKey}`}>
                      <ActionTooltip label={collapsed ? itemLabel : undefined}>
                        <Link
                          to={item.to}
                          onClick={closeMobile}
                          data-label={item.labelKey}
                          aria-label={collapsed ? itemLabel : undefined}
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
                      </ActionTooltip>
                      {!collapsed && active && Array.isArray(item.children) && item.children.length > 0 ? (
                        <ul className="mt-1 ms-4 space-y-0.5 border-s border-md-outline-variant ps-2.5">
                          {item.children.map((sub) => {
                            const subActive = pathname === sub.to;
                            const subLabel = t(
                              sub.labelKey,
                              sub.defaultLabel ? { defaultValue: sub.defaultLabel } : undefined
                            );
                            return (
                              <li key={sub.to}>
                                <Link
                                  to={sub.to}
                                  onClick={closeMobile}
                                  aria-current={subActive ? "page" : undefined}
                                  className={`block rounded-xl px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                                    subActive
                                      ? "bg-md-primary-container/70 font-semibold text-md-on-primary-container"
                                      : "text-muted hover:bg-md-surface-high hover:text-foreground"
                                  }`}
                                >
                                  {subLabel}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
            );
          })}
        </nav>

        {/* Footer Role Pill & Compact Brand Kit Icon */}
        <div className="flex items-center justify-between border-t border-md-outline-variant px-4 py-2.5">
          {!collapsed ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted">{t("roleLabel")}</span>
              <span className="font-semibold capitalize text-foreground">
                {translateRole(role)}
              </span>
            </div>
          ) : null}
          <IconButton
            tone="primary"
            size="sm"
            onClick={() => setBrandKitOpen(true)}
            aria-label={t("brandKitShort")}
            className={collapsed ? "mx-auto" : ""}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </IconButton>
        </div>
      </aside>
      <BrandKitModal open={brandKitOpen} onClose={() => setBrandKitOpen(false)} />
    </>
  );
}

export default Sidebar;
