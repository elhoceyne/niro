import React, { lazy, useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useLocation, useMatches } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAtomValue, useSetAtom } from "jotai";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { Sidebar } from "@/Components/Navbars/Sidebar";
import { Navbar } from "@/Components/Navbars/Navbar";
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

export const DashboardLayout = ({ children, header }) => {
  const token = window.localStorage.getItem("token");
  if (!token || token === "null" || token === "undefined") {
    return <Navigate to="/login" replace />;
  }
  return (
    <DashboardLayoutInner header={header}>
      {children}
    </DashboardLayoutInner>
  );
};

function DashboardLayoutInner({ children, header }) {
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

  const headerType =
    activeHandle?.header ??
    (pathname === "/stats" ? "financials" : null);

  const headerNode = useMemo(() => {
    if (header !== undefined) return header;
    if (headerType === "dashboard") return <Cards />;
    if (headerType === "financials") return <FinancialCards />;
    return null;
  }, [header, headerType]);

  const toggleCollapse = () => setCollapsed((prev) => !prev);

  return (
    <div className="relative flex min-h-screen w-full overflow-x-clip bg-md-surface text-foreground">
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
