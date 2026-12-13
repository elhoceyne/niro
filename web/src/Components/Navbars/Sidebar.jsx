import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAtomValue } from "jotai";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

const NAV_GROUPS = [
  {
    id: "main",
    title: "Main Pages",
    icon: "fa-solid fa-house",
    links: [
      { to: "/dashboard", label: "Dashboard", icon: "fa-solid fa-gauge-high" },
      {
        to: "/financials",
        label: "Financials",
        icon: "fa-solid fa-hand-holding-dollar",
        roles: ["admin", "employee"],
        permission: "financials",
      },
      {
        to: "/stats",
        label: "Statistics",
        icon: "fa-solid fa-chart-pie",
        roles: ["admin", "employee"],
        permission: "statistics",
      },
      { to: "/inbox", label: "Notifications", icon: "fa-solid fa-bell" },
      { to: "/profile", label: "Profile", icon: "fa-solid fa-circle-user" },
      { to: "/settings", label: "Settings", icon: "fa-solid fa-gear" },
      {
        to: "/news",
        label: "News",
        icon: "fa-solid fa-newspaper",
        permission: "news",
      },
    ],
  },
  {
    id: "users",
    title: "User Management",
    icon: "fa-solid fa-user-gear",
    roles: ["admin", "employee"],
    sectionPermission: "user-management",
    links: [
      {
        to: "/users",
        label: "Users",
        icon: "fa-solid fa-users-gear",
        permission: "users",
      },
      {
        to: "/teachers",
        label: "Teachers",
        icon: "fa-solid fa-chalkboard-user",
        permission: "teachers",
      },
      {
        to: "/students",
        label: "Students",
        icon: "fa-solid fa-users",
        permission: "students",
      },
      {
        to: "/parents",
        label: "Parents",
        icon: "fa-solid fa-person",
        permission: "parents",
      },
    ],
  },
  {
    id: "department",
    title: "Department Management",
    icon: "fa-solid fa-folder-tree",
    roles: ["admin", "employee"],
    sectionPermission: "department-management",
    links: [
      {
        to: "/groups",
        label: "Groups",
        icon: "fa-solid fa-users-rectangle",
        permission: "groups",
      },
      {
        to: "/levels",
        label: "Levels",
        icon: "fa-solid fa-layer-group",
        permission: "levels",
      },
      {
        to: "/sessions",
        label: "Sessions",
        icon: "fa-solid fa-calendar-days",
        permission: "sessions",
      },
      {
        to: "/attendance",
        label: "Attendance",
        icon: "fa-solid fa-calendar",
        permission: "attendance",
      },
      {
        to: "/exams",
        label: "Exams",
        icon: "fa-solid fa-file-pen",
        permission: "exams",
      },
    ],
  },
  {
    id: "library",
    title: "Library Management",
    icon: "fa-solid fa-book",
    roles: ["admin", "employee"],
    sectionPermission: "library-management",
    links: [
      {
        to: "/library/dashboard",
        label: "Library",
        icon: "fa-solid fa-book-open",
        permission: "library",
      },
      {
        to: "/library/clients",
        label: "Clients",
        icon: "fa-solid fa-users",
        permission: "clients",
      },
      {
        to: "/library/orders",
        label: "Orders",
        icon: "fa-solid fa-file-lines",
        permission: "orders",
      },
      {
        to: "/library/products",
        label: "Products",
        icon: "fa-solid fa-book",
        permission: "products",
      },
    ],
  },
  {
    id: "dawarat",
    title: "Dawarat Management",
    icon: "fa-solid fa-building-columns",
    roles: ["admin", "employee"],
    sectionPermission: "dawarat-management",
    links: [
      {
        to: "/dawarat/dashboard",
        label: "Dawarat",
        icon: "fa-solid fa-building-columns",
        permission: "dawarat",
      },
      {
        to: "/dawarat/amphitheaters",
        label: "Amphitheatre",
        icon: "fa-solid fa-people-roof",
        permission: "amphis",
      },
      {
        to: "/dawarat/students",
        label: "Students",
        icon: "fa-solid fa-users",
        roles: ["employee"],
        permission: "students",
      },
      {
        to: "/dawarat/teachers",
        label: "Teachers",
        icon: "fa-solid fa-chalkboard-user",
        permission: "teachers",
      },
      {
        to: "/dawarat/groups",
        label: "Dawarat Groups",
        icon: "fa-solid fa-users-rectangle",
        permission: "groups",
      },
      {
        to: "/dawarat/sessions",
        label: "Sessions",
        icon: "fa-solid fa-calendar",
        permission: "dawarat-sessions",
      },
      {
        to: "/dawarat/tickets",
        label: "Tickets",
        icon: "fa-solid fa-ticket",
        permission: "tickets",
      },
      {
        to: "/dawarat/presences",
        label: "Presence",
        icon: "fa-solid fa-calendar-check",
        permission: "dawarat-attendance",
      },
      {
        to: "/dawarat/waiting-list",
        label: "Waiting List",
        icon: "fa-solid fa-clipboard-list",
        permission: "waiting-list",
      },
    ],
  },
  {
    id: "saas",
    title: "SaaS & Page Builder",
    icon: "fa-solid fa-wand-magic-sparkles",
    roles: ["admin", "employee"],
    links: [
      {
        to: "/saas/schools",
        label: "Schools & Complexes",
        icon: "fa-solid fa-school",
      },
      {
        to: "/saas/departments",
        label: "Departments",
        icon: "fa-solid fa-diagram-project",
      },
      {
        to: "/saas/pages",
        label: "Page Builder",
        icon: "fa-solid fa-layer-group",
      },
      {
        to: "/saas/ai-agent",
        label: "AI Support Agent",
        icon: "fa-solid fa-robot",
      },
    ],
  },
];

const KNOWN_ROLES = new Set(["admin", "employee", "teacher", "student", "parent"]);

export function Sidebar({
  sidebar,
  setSidebar,
  collapsed = false,
  onToggleCollapse,
}) {
  const { pathname } = useLocation();
  const user = useAtomValue(userAtom);
  const role = user?.role || window.localStorage.getItem("role") || "";

  const permissions = useMemo(
    () =>
      (user?.permissions ?? [])
        .map((item) => (typeof item === "string" ? item : item?.name))
        .filter(Boolean),
    [user]
  );

  const visibleGroups = useMemo(() => {
    if (!KNOWN_ROLES.has(role)) return [];

    return NAV_GROUPS.filter((group) => {
      if (group.roles && !group.roles.includes(role)) return false;
      if (
        role === "employee" &&
        group.sectionPermission &&
        !permissions.includes(group.sectionPermission)
      ) {
        return false;
      }
      return true;
    })
      .map((group) => {
        const links = group.links.filter((item) => {
          if (item.roles && !item.roles.includes(role)) return false;
          if (
            role === "employee" &&
            item.permission &&
            !permissions.includes(item.permission)
          ) {
            return false;
          }
          return true;
        });
        return { ...group, links };
      })
      .filter((group) => group.links.length > 0);
  }, [permissions, role]);

  const [expandedMap, setExpandedMap] = useState({ main: true });

  // Automatically expand the group matching the active pathname
  useEffect(() => {
    const activeGroup = visibleGroups.find((group) =>
      group.links.some(
        (item) =>
          pathname === item.to ||
          (item.to !== "/dashboard" && pathname.startsWith(`${item.to}/`))
      )
    );
    if (activeGroup) {
      setExpandedMap((prev) =>
        prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }
      );
    }
  }, [pathname, visibleGroups]);

  // Close mobile drawer on route navigation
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

  const toggleGroup = (id) => {
    setExpandedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={closeMobile}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 start-0 z-40 flex h-screen flex-col border-e border-border bg-surface text-foreground transition-all duration-200 lg:sticky lg:top-0 lg:flex ${
          isMobileOpen ? "flex" : "hidden lg:flex"
        } ${collapsed ? "lg:w-20" : "w-72"}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-border px-4 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <Link to="/" onClick={closeMobile} className="inline-flex items-center">
            <NiroLogo size="md" showText={!collapsed} />
          </Link>

          <button
            type="button"
            onClick={closeMobile}
            aria-label="Close sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted hover:text-foreground lg:hidden"
          >
            <i className="fa-solid fa-xmark text-sm" />
          </button>
        </div>

        {/* Navigation Groups */}
        <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {visibleGroups.map((group) => {
            const isOpen = collapsed || Boolean(expandedMap[group.id]);

            return (
              <div key={group.id} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-start text-xs font-bold tracking-wider text-muted uppercase transition-colors hover:bg-surface-elevated hover:text-foreground"
                  >
                    <span className="flex items-center gap-2">
                      <i className={`${group.icon} text-[11px] text-primary`} />
                      <span>{group.title}</span>
                    </span>
                    <i
                      className={`fa-solid fa-chevron-down text-[10px] transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                ) : (
                  <div className="mx-auto my-2 h-px w-8 bg-border" />
                )}

                {isOpen && (
                  <ul className="space-y-1">
                    {group.links.map((item) => {
                      const active =
                        pathname === item.to ||
                        (item.to !== "/dashboard" &&
                          pathname.startsWith(`${item.to}/`));

                      return (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            onClick={closeMobile}
                            title={collapsed ? item.label : undefined}
                            className={`flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                              collapsed ? "justify-center" : "gap-3"
                            } ${
                              active
                                ? "bg-primary text-on-primary shadow-sm"
                                : "text-foreground hover:bg-surface-elevated"
                            }`}
                          >
                            <i
                              className={`${item.icon} w-4 shrink-0 text-center text-sm ${
                                active ? "text-on-primary" : "text-primary"
                              }`}
                            />
                            {!collapsed && (
                              <span className="truncate capitalize">
                                {item.label}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer Collapse Control (Desktop) */}
        {typeof onToggleCollapse === "function" && (
          <div className="hidden border-t border-border p-3 lg:block">
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`flex w-full items-center rounded-lg px-3 py-2 text-xs font-semibold text-muted transition-colors hover:bg-surface-elevated hover:text-foreground ${
                collapsed ? "justify-center" : "gap-2.5"
              }`}
            >
              <i
                className={`fa-solid ${
                  collapsed ? "fa-angles-right" : "fa-angles-left"
                } rtl:rotate-180`}
              />
              {!collapsed && <span>Collapse sidebar</span>}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

export default Sidebar;
