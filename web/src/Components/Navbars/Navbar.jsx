import React, { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { ExternalLink, LayoutGrid, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { Translate } from "@/Components/Translate";
import { ThemeSwitcher } from "@/Components/Dropdowns/ThemeSwitcher";
import { NotificationDropdown } from "@/Components/Dropdowns/NotificationDropdown";
import { UserDropdown } from "@/Components/Dropdowns/UserDropdown";
import { IconButton } from "@/Components/UI/Primitives";

const ROUTE_TITLES = [
  ["/dashboard", "navExecutiveOverview"],
  ["/principal-desk", "principalDesk"],
  ["/saas/schools", "navSchools"],
  ["/saas/departments", "navDepartments"],
  ["/saas/pages", "navBuilder"],
  ["/saas/ai-agent", "navAiStudio"],
  ["/students", "navStudents"],
  ["/teachers", "navTeachers"],
  ["/parents", "navParents"],
  ["/users", "navIdentity"],
  ["/levels", "navLevels"],
  ["/groups", "navGroups"],
  ["/sessions", "navSessions"],
  ["/attendance", "navAttendance"],
  ["/exams", "navExams"],
  ["/financials/fees", "navFinancials"],
  ["/financials/checkouts", "navFinancials"],
  ["/financials/transactions", "navFinancials"],
  ["/financials/expenses", "navFinancials"],
  ["/financials", "navFinancials"],
  ["/stats", "navFinancialStats"],
  ["/dawarat", "navDawaratSeating"],
  ["/library", "navLibraryStore"],
  ["/news", "navNews"],
  ["/inbox", "navLiveAlerts"],
  ["/profile", "navProfile"],
  ["/settings", "navSettings"],
];

function resolvePageTitleKey(pathname) {
  const match = ROUTE_TITLES.find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return match ? match[1] : "dashboard";
}

export function Navbar({
  sidebar,
  setSidebar,
  collapsed = false,
  onToggleCollapse,
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const schools = useAtomValue(schoolsAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const user = useAtomValue(userAtom);
  const role = user?.role || window.localStorage.getItem("role") || "";

  const activeSchool = useMemo(() => {
    if (!Array.isArray(schools) || schools.length === 0) return null;
    return (
      schools.find((s) => String(s.id) === String(activeSchoolId)) ||
      schools[0] ||
      null
    );
  }, [schools, activeSchoolId]);

  const isMobileOpen = sidebar === "flex" || sidebar === true;

  const handleMobileToggle = () => {
    if (typeof setSidebar === "function") {
      setSidebar((prev) =>
        prev === "hidden" || prev === false ? "flex" : "hidden"
      );
    }
  };

  const resolvedTitleKey = resolvePageTitleKey(pathname);
  const pageTitle = t(
    resolvedTitleKey === "navExecutiveOverview" && role !== "admin"
      ? "dashboard"
      : resolvedTitleKey
  );
  const portalUrl = activeSchool?.slug ? `/s/${activeSchool.slug}` : "/";
  const isDeskStaff = role === "admin" || role === "owner" || role === "employee";

  return (
    <header className="no-print sticky top-0 z-30 h-14 w-full border-b border-md-outline-variant bg-md-surface/95 text-foreground backdrop-blur-md">
      <nav className="flex h-full w-full items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {/* Mobile drawer toggle */}
          <IconButton
            tone="neutral"
            size="md"
            onClick={handleMobileToggle}
            aria-label={
              isMobileOpen
                ? t("navCloseSidebar", { defaultValue: "Close sidebar" })
                : t("navOpenSidebar", { defaultValue: "Open sidebar" })
            }
            aria-expanded={isMobileOpen}
            className="lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </IconButton>

          {/* Desktop sidebar collapse toggle */}
          {typeof onToggleCollapse === "function" ? (
            <IconButton
              tone="neutral"
              size="md"
              onClick={onToggleCollapse}
              aria-label={t("collapseSidebar")}
              title={t("collapseSidebar")}
              className="hidden lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              )}
            </IconButton>
          ) : null}

          {/* Contextual Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted">
            <span className="truncate font-semibold text-foreground">
              {activeSchool?.name || "Niro"}
            </span>
            <span className="text-border-strong" aria-hidden="true">/</span>
            <span className="truncate">{pageTitle}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Translate />
          <ThemeSwitcher showLabel />
          <NotificationDropdown />
          {isDeskStaff ? (
            <Link
              to="/principal-desk"
              data-label="navbar-principal-desk"
              className="hidden h-9 items-center justify-center gap-1.5 rounded-full border border-primary/25 bg-md-primary-container px-3.5 text-xs font-semibold leading-none text-md-on-primary-container whitespace-nowrap transition-[border-radius,background-color] hover:border-primary/45 hover:bg-md-primary-container/85 active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:inline-flex"
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("principalDesk", { defaultValue: "Principal Desk" })}</span>
            </Link>
          ) : null}
          <Link
            to={portalUrl}
            target={activeSchool?.slug ? "_blank" : undefined}
            rel={activeSchool?.slug ? "noopener noreferrer" : undefined}
            className="hidden h-9 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:inline-flex"
          >
            <span>{t("viewPublicPortal")}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
          <UserDropdown />
        </div>
      </nav>
    </header>
  );
}

export default Navbar;
