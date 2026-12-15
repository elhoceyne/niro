import React, { lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useLocation, useMatches } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAtomValue, useSetAtom } from "jotai";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { Sidebar } from "@/Components/Navbars/Sidebar";
import { Navbar } from "@/Components/Navbars/Navbar";
import { NavLinks } from "@/Components/Navbars/NavLinks";
import { FooterSmall } from "@/Components/Footers/FooterSmall";
import {
  CardGridSkeleton,
  PageLoader,
  SafeBoundary,
} from "@/Components/Resilience";
import { useBootstrap } from "@/hooks/useAuth.js";
import { notificationsAtom } from "@/hooks/useNotifications.js";

const Cards = lazy(() =>
  import("@/Components/Cards/Cards").then((m) => ({
    default: m.Cards ?? m.default,
  }))
);
const FinancialCards = lazy(() =>
  import("@/Components/Cards/FinancialCards").then((m) => ({
    default: m.FinancialCards ?? m.default,
  }))
);

const NAV_SECTIONS = {
  department: [
    { icon: "fa-tachometer-alt", link: "/dashboard", titleKey: "dashboard" },
    { icon: "fa-user-graduate", link: "/students", titleKey: "navStudents" },
    { icon: "fa-calendar-check", link: "/attendance", titleKey: "navAttendance" },
    { icon: "fa-users", link: "/groups", titleKey: "groupsLabel" },
    { icon: "fa-chalkboard-teacher", link: "/sessions", titleKey: "navSessions" },
    { icon: "fa-user-tie", link: "/teachers", titleKey: "teachers" },
  ],
  financials: [
    { icon: "fa-file-invoice-dollar", link: "/financials", titleKey: "navFinOverview", defaultTitle: "Financials" },
    { icon: "fa-money-check-dollar", link: "/financials/fees", titleKey: "navFinFees", defaultTitle: "Inscription Fees" },
    { icon: "fa-shopping-cart", link: "/financials/checkouts", titleKey: "navFinCheckouts", defaultTitle: "Checkouts" },
    { icon: "fa-money-bill-transfer", link: "/financials/transactions", titleKey: "navFinTransactions", defaultTitle: "Transactions" },
    { icon: "fa-wallet", link: "/financials/expenses", titleKey: "navFinExpenses", defaultTitle: "Expenses" },
  ],
  library: [
    { icon: "fa-book", link: "/library/dashboard", titleKey: "navLibDashboard", defaultTitle: "Library Dashboard" },
    { icon: "fa-box-open", link: "/library/products", titleKey: "navLibProducts", defaultTitle: "Products" },
    { icon: "fa-shopping-cart", link: "/library/orders", titleKey: "navLibOrders", defaultTitle: "Orders" },
    { icon: "fa-user", link: "/library/clients", titleKey: "navLibClients", defaultTitle: "Library Client" },
  ],
  dawarat: [
    { icon: "fa-chalkboard", link: "/dawarat/dashboard", titleKey: "dawarat" },
    { icon: "fa-building", link: "/dawarat/amphitheaters", titleKey: "navDawAmphis", defaultTitle: "Amphitheaters" },
    { icon: "fa-users", link: "/dawarat/groups", titleKey: "navDawGroups", defaultTitle: "Dawarat Groups" },
    { icon: "fa-chalkboard-teacher", link: "/dawarat/sessions", titleKey: "navSessions" },
    { icon: "fa-ticket-alt", link: "/dawarat/tickets", titleKey: "navDawTickets", defaultTitle: "Tickets" },
    { icon: "fa-clipboard-check", link: "/dawarat/presences", titleKey: "navDawPresence", defaultTitle: "Presence" },
  ],
  saas: [
    { icon: "fa-school", link: "/saas/schools", titleKey: "schoolsShort" },
    { icon: "fa-diagram-project", link: "/saas/departments", titleKey: "navDepartments" },
    { icon: "fa-layer-group", link: "/saas/pages", titleKey: "navSaasPageBuilder", defaultTitle: "Page Builder" },
    { icon: "fa-robot", link: "/saas/ai-agent", titleKey: "navSaasAiAgent", defaultTitle: "AI Support Agent" },
  ],
};

function inferSectionFromPath(pathname) {
  if (pathname.startsWith("/saas/")) return "saas";
  if (pathname.startsWith("/financials")) return "financials";
  if (pathname.startsWith("/library/")) return "library";
  if (pathname.startsWith("/dawarat/")) return "dawarat";
  if (/^\/exams\/[^/]+\/take\/?$/.test(pathname)) return null;
  if (
    /^\/(teachers|students|my-checkouts|my-exams|my-receipts|parents|users|levels|groups|sessions|attendance|exams)(\/|$)/.test(
      pathname
    )
  ) {
    return "department";
  }
  return null;
}

export const DashboardLayout = ({ children, header, links }) => {
  const token = window.localStorage.getItem("token");
  if (!token || token === "null" || token === "undefined") {
    return <Navigate to="/login" replace />;
  }
  return (
    <DashboardLayoutInner header={header} links={links}>
      {children}
    </DashboardLayoutInner>
  );
};

function DashboardLayoutInner({ children, header, links }) {
  const { t } = useTranslation();
  const [sidebar, setSidebar] = useState("hidden");
  const [collapsed, setCollapsed] = useState(false);
  const { pathname } = useLocation();
  const matches = useMatches();

  const { user: bootstrapUser, unreadNotifications } = useBootstrap();
  const storedUser = useAtomValue(userAtom);
  const setNotifications = useSetAtom(notificationsAtom);

  useEffect(() => {
    if (Array.isArray(unreadNotifications)) {
      setNotifications(unreadNotifications);
    }
  }, [setNotifications, unreadNotifications]);

  const role =
    bootstrapUser?.role ||
    storedUser?.role ||
    window.localStorage.getItem("role") ||
    "";

  const activeHandle = useMemo(() => {
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      if (matches[i]?.handle) return matches[i].handle;
    }
    return {};
  }, [matches]);

  const resolvedLinks = useMemo(() => {
    if (Array.isArray(links)) return links;
    const sectionKey = activeHandle?.navSection
      ? activeHandle.navSection
      : role === "admin" || role === "employee"
        ? inferSectionFromPath(pathname)
        : null;
    const rawItems = sectionKey ? NAV_SECTIONS[sectionKey] ?? [] : [];
    return rawItems.map((item) => ({
      ...item,
      title: item.titleKey
        ? t(
            item.titleKey,
            item.defaultTitle ? { defaultValue: item.defaultTitle } : undefined
          )
        : item.title,
    }));
  }, [activeHandle?.navSection, links, pathname, role, t]);

  const headerType =
    activeHandle?.header ??
    (pathname === "/dashboard"
      ? "dashboard"
      : pathname === "/stats"
        ? "financials"
        : null);

  const headerNode = useMemo(() => {
    if (header !== undefined) return header;
    if (headerType === "dashboard") return <Cards />;
    if (headerType === "financials") return <FinancialCards />;
    return null;
  }, [header, headerType]);

  const toggleCollapse = () => setCollapsed((prev) => !prev);

  return (
    <div className="relative flex min-h-screen w-full overflow-x-hidden bg-md-surface text-foreground">
      <SafeBoundary
        variant="inline"
        title={t("sidebarLoadError", { defaultValue: "Sidebar failed to load" })}
        fallback={<div className="hidden w-64 shrink-0 border-e border-md-outline-variant bg-md-surface-low lg:block" />}
      >
        <Sidebar
          sidebar={sidebar}
          setSidebar={setSidebar}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </SafeBoundary>

      <div className="flex min-w-0 flex-1 flex-col">
        <SafeBoundary
          variant="inline"
          title={t("navbarLoadError", { defaultValue: "Navigation bar failed to load" })}
          fallback={<div className="h-14 border-b border-md-outline-variant bg-md-surface-low" />}
        >
          <Navbar
            sidebar={sidebar}
            setSidebar={setSidebar}
            collapsed={collapsed}
            onToggleCollapse={toggleCollapse}
          />
        </SafeBoundary>

        <main className="mx-auto flex w-full min-w-0 max-w-[1440px] flex-1 flex-col p-4 sm:p-6 lg:p-8">
          {role === "admin" && headerNode ? (
            <div className="mb-6">
              <SafeBoundary
                variant="section"
                title={t("overviewCardsUnavailable", { defaultValue: "Overview cards unavailable" })}
                fallback={<CardGridSkeleton count={4} columns={4} />}
                resetKeys={[pathname]}
              >
                {headerNode}
              </SafeBoundary>
            </div>
          ) : null}

          {resolvedLinks.length > 0 ? <NavLinks items={resolvedLinks} /> : null}

          <div className="min-w-0 flex-1">
            <SafeBoundary
              variant="section"
              title={t("pageRenderError", { defaultValue: "Unable to render this page" })}
              fallback={<PageLoader />}
              resetKeys={[pathname]}
            >
              {children ?? <Outlet />}
            </SafeBoundary>
          </div>

          <FooterSmall />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
