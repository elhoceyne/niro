import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom, useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  Building2,
  CalendarCheck,
  LayoutGrid,
  MonitorPlay,
  School,
  Ticket,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
  setStoredDepartmentId,
} from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { Translate } from "@/Components/Translate";
import { NotificationDropdown } from "@/Components/Dropdowns/NotificationDropdown";
import { IconButton } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function isModuleEnabled(moduleScopes, key) {
  if (!moduleScopes) return true;
  if (Array.isArray(moduleScopes)) {
    return moduleScopes.includes(key);
  }
  if (typeof moduleScopes === "object") {
    const val = moduleScopes[key];
    if (val === false || val === "disabled" || val === "none" || val === "off") {
      return false;
    }
    return true;
  }
  return true;
}

export function DeskTopBar({
  school,
  portal = "school",
  onPortalChange,
  dailyKpis,
  permissions = [],
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const schools = useAtomValue(schoolsAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const [activeDepartmentId, setActiveDepartmentId] = useAtom(activeDepartmentIdAtom);
  const user = useAtomValue(userAtom);

  const role = user?.role || window.localStorage.getItem("role") || "";

  const activeSchool = useMemo(() => {
    if (school?.id) return school;
    if (!Array.isArray(schools) || schools.length === 0) return null;
    return (
      schools.find((s) => String(s.id) === String(activeSchoolId)) ||
      schools[0] ||
      null
    );
  }, [school, schools, activeSchoolId]);

  const departments = useMemo(() => {
    if (Array.isArray(school?.departments) && school.departments.length > 0) {
      return school.departments;
    }
    return Array.isArray(activeSchool?.departments) ? activeSchool.departments : [];
  }, [school, activeSchool]);

  const portalTabs = useMemo(() => {
    const isPrivileged =
      role === "admin" ||
      role === "owner" ||
      permissions.includes("*");
    const moduleScopes = school?.module_scopes ?? activeSchool?.module_scopes;

    const canDawarat =
      isModuleEnabled(moduleScopes, "dawarat") &&
      (isPrivileged ||
        permissions.includes("dawarat") ||
        permissions.includes("dawarat-management"));

    const canLibrary =
      isModuleEnabled(moduleScopes, "library") &&
      (isPrivileged ||
        permissions.includes("library") ||
        permissions.includes("library-management"));

    const elearnFlag = school?.elearn_enabled ?? activeSchool?.elearn_enabled;
    const canELearn =
      (elearnFlag === undefined ? true : Boolean(elearnFlag)) &&
      isModuleEnabled(moduleScopes, "elearn") &&
      (isPrivileged ||
        permissions.includes("elearn") ||
        permissions.includes("elearn-management"));

    const tabs = [
      {
        id: "school",
        label: t("deskPortalSchool", { defaultValue: "School" }),
        icon: School,
      },
    ];

    if (canDawarat) {
      tabs.push({
        id: "dawarat",
        label: t("dawarat", { defaultValue: "Dawarat" }),
        icon: Ticket,
      });
    }

    if (canLibrary) {
      tabs.push({
        id: "library",
        label: t("library", { defaultValue: "Library" }),
        icon: BookOpen,
      });
    }

    if (canELearn) {
      tabs.push({
        id: "elearn",
        label: t("elearn", { defaultValue: "E-Learn" }),
        icon: MonitorPlay,
      });
    }

    return tabs;
  }, [role, permissions, school?.module_scopes, activeSchool?.module_scopes, school?.elearn_enabled, activeSchool?.elearn_enabled, t]);

  const handleDepartmentChange = (event) => {
    const raw = event.target.value;
    const nextId = raw ? raw : null;
    setStoredDepartmentId(nextId);
    setActiveDepartmentId(nextId);
  };

  const kpis = dailyKpis || {};
  const schoolColor = activeSchool?.primary_color || "var(--primary)";

  return (
    <header
      data-label="desk-top-bar"
      className="no-print sticky top-0 z-30 flex min-h-12 w-full shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-lowest/95 px-2.5 py-1.5 text-foreground backdrop-blur-md md:h-12 md:flex-nowrap md:px-3 md:py-0"
    >
      {/* Left Cluster: Desk Badge + School Badge + Department Switcher */}
      <div className="order-1 flex min-w-0 flex-1 items-center gap-1.5 md:flex-initial md:gap-2">
        <div className="hidden items-center gap-1.5 rounded-full bg-md-primary-container px-2.5 py-1 text-xs font-semibold text-md-on-primary-container sm:inline-flex">
          <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">
            {t("principalDesk", { defaultValue: "Principal Desk" })}
          </span>
        </div>

        <div
          data-label="desk-school-badge"
          className="inline-flex min-w-0 max-w-[115px] sm:max-w-[138px] 2xl:max-w-[180px] items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-2 sm:px-2.5 py-1 text-xs font-medium text-foreground"
          title={activeSchool?.name || t("school", { defaultValue: "School" })}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: schoolColor }}
            aria-hidden="true"
          />
          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted max-sm:hidden" aria-hidden="true" />
          <span className="truncate font-semibold">
            {activeSchool?.name || t("school", { defaultValue: "School" })}
          </span>
        </div>

        <select
          value={activeDepartmentId ?? ""}
          onChange={handleDepartmentChange}
          aria-label={t("allDepartments", { defaultValue: "All Departments" })}
          data-label="desk-department-switcher"
          className="h-8 min-w-0 max-w-[120px] sm:max-w-[136px] 2xl:max-w-[165px] rounded-full border border-md-outline-variant bg-md-surface-low px-2 text-xs font-medium text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
        >
          <option value="">
            {t("allDepartments", { defaultValue: "All Departments" })}
          </option>
          {departments.map((dept) => (
            <option key={dept.id} value={dept.id}>
              {dept.name}
            </option>
          ))}
        </select>
      </div>

      {/* Center Cluster: Portal Switcher + Compact Daily KPI Chips */}
      <div className="order-3 flex w-full min-w-0 items-center gap-2 md:order-2 md:w-auto">
        <div
          role="tablist"
          aria-label={t("deskPortalSwitcherAria", { defaultValue: "Portal switcher" })}
          className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-md-outline-variant bg-md-surface-container p-0.5 md:shrink-0"
        >
          {portalTabs.map((tab) => {
            const Icon = tab.icon;
            const active = portal === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-label={`desk-portal-${tab.id}`}
                onClick={() => onPortalChange?.(tab.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-[border-radius,background-color,color] active:rounded-xl ${
                  active
                    ? "bg-primary text-on-primary shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Live Daily KPI Chips on wide screens */}
        <div
          data-label="desk-daily-kpis"
          className="hidden items-center gap-1 2xl:gap-1.5 xl:flex"
        >
          <span
            data-label="desk-kpi-sessions"
            className="font-mono-num inline-flex shrink-0 items-center gap-1 2xl:gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-2 2xl:px-2.5 py-0.5 text-[11px] font-medium text-foreground whitespace-nowrap"
          >
            <CalendarCheck className="h-3 w-3 text-primary" aria-hidden="true" />
            <span className="text-muted">
              {t("deskSessionsToday", { defaultValue: "Sessions" })}:
            </span>
            <span className="font-semibold">{Number(kpis.sessions_today ?? 0)}</span>
          </span>

          <span
            data-label="desk-kpi-present"
            className="font-mono-num inline-flex shrink-0 items-center gap-1 2xl:gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 2xl:px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 whitespace-nowrap dark:text-emerald-400"
          >
            <span>{t("deskPresentToday", { defaultValue: "Present" })}:</span>
            <span className="font-semibold">{Number(kpis.present_today ?? 0)}</span>
          </span>

          <span
            data-label="desk-kpi-cash-in"
            className="font-mono-num inline-flex shrink-0 items-center gap-1 2xl:gap-1.5 rounded-full border border-sky-500/25 bg-sky-500/10 px-2 2xl:px-2.5 py-0.5 text-[11px] font-medium text-sky-700 whitespace-nowrap dark:text-sky-400"
          >
            <TrendingUp className="h-3 w-3" aria-hidden="true" />
            <span>{t("deskCashIn", { defaultValue: "Cash In" })}:</span>
            <span className="font-semibold">{formatCurrency(kpis.cash_in_today ?? 0)}</span>
          </span>

          <span
            data-label="desk-kpi-expenses"
            className="font-mono-num inline-flex shrink-0 items-center gap-1 2xl:gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 2xl:px-2.5 py-0.5 text-[11px] font-medium text-amber-700 whitespace-nowrap dark:text-amber-400"
          >
            <TrendingDown className="h-3 w-3" aria-hidden="true" />
            <span>{t("deskExpensesToday", { defaultValue: "Expenses" })}:</span>
            <span className="font-semibold">{formatCurrency(kpis.expenses_today ?? 0)}</span>
          </span>
        </div>
      </div>

      {/* Right Cluster: Translate + Notifications + Close (x) */}
      <div className="order-2 flex shrink-0 items-center gap-1 sm:gap-1.5 md:order-3">
        <Translate />
        <NotificationDropdown />
        <IconButton
          tone="neutral"
          size="md"
          onClick={() => navigate("/dashboard")}
          data-label="close-principal-desk"
          aria-label={t("closePrincipalDesk", { defaultValue: "Close Principal Desk" })}
          className="border-md-outline-variant bg-md-surface-container text-foreground hover:border-danger/40 hover:bg-danger/10 hover:text-danger"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
    </header>
  );
}

export default DeskTopBar;
