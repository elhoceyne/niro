import React, { lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useLocation, useMatches } from "react-router-dom";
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
    { icon: "fa-tachometer-alt", link: "/dashboard", title: "Dashboard" },
    { icon: "fa-user-graduate", link: "/students", title: "Students" },
    { icon: "fa-calendar-check", link: "/attendance", title: "Attendance" },
    { icon: "fa-users", link: "/groups", title: "Groups" },
    { icon: "fa-chalkboard-teacher", link: "/sessions", title: "Sessions" },
    { icon: "fa-user-tie", link: "/teachers", title: "Teachers" },
  ],
  financials: [
    { icon: "fa-file-invoice-dollar", link: "/financials", title: "Financials" },
    { icon: "fa-money-check-dollar", link: "/financials/fees", title: "Inscription Fees" },
    { icon: "fa-shopping-cart", link: "/financials/checkouts", title: "Checkouts" },
    { icon: "fa-money-bill-transfer", link: "/financials/transactions", title: "Transactions" },
    { icon: "fa-wallet", link: "/financials/expenses", title: "Expenses" },
  ],
  library: [
    { icon: "fa-book", link: "/library/dashboard", title: "Library Dashboard" },
    { icon: "fa-box-open", link: "/library/products", title: "Products" },
    { icon: "fa-shopping-cart", link: "/library/orders", title: "Orders" },
    { icon: "fa-user", link: "/library/clients", title: "Library Client" },
  ],
  dawarat: [
    { icon: "fa-chalkboard", link: "/dawarat/dashboard", title: "Dawarat" },
    { icon: "fa-building", link: "/dawarat/amphitheaters", title: "Amphitheaters" },
    { icon: "fa-users", link: "/dawarat/groups", title: "Dawarat Groups" },
    { icon: "fa-chalkboard-teacher", link: "/dawarat/sessions", title: "Sessions" },
    { icon: "fa-ticket-alt", link: "/dawarat/tickets", title: "Tickets" },
    { icon: "fa-clipboard-check", link: "/dawarat/presences", title: "Presence" },
  ],
  saas: [
    { icon: "fa-school", link: "/saas/schools", title: "Schools" },
    { icon: "fa-diagram-project", link: "/saas/departments", title: "Departments" },
    { icon: "fa-layer-group", link: "/saas/pages", title: "Page Builder" },
    { icon: "fa-robot", link: "/saas/ai-agent", title: "AI Support Agent" },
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
    if (activeHandle?.navSection) return NAV_SECTIONS[activeHandle.navSection] ?? [];
    if (role !== "admin" && role !== "employee") return [];
    const sectionKey = inferSectionFromPath(pathname);
    return sectionKey ? NAV_SECTIONS[sectionKey] ?? [] : [];
  }, [activeHandle?.navSection, links, pathname, role]);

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
        title="Sidebar failed to load"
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
          title="Navigation bar failed to load"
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
                title="Overview cards unavailable"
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
              title="Unable to render this page"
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
