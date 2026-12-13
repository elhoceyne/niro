import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Layers,
  Paintbrush,
} from "lucide-react";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
  setStoredDepartmentId,
  setStoredSchoolId,
} from "@/config/tenantAtoms.js";
import { useSchools, useSwitchSchool } from "@/hooks/useSchools.js";
import { InlineSpinner } from "@/Components/Resilience";

export function TenantSwitcher({ variant = "dropdown" }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [expandedSchoolId, setExpandedSchoolId] = useState(null);
  const [switchingKey, setSwitchingKey] = useState(null);
  const containerRef = useRef(null);

  const [schools] = useAtom(schoolsAtom);
  const [activeSchoolId, setActiveSchoolId] = useAtom(activeSchoolIdAtom);
  const [activeDepartmentId, setActiveDepartmentId] = useAtom(activeDepartmentIdAtom);

  const {
    schools: fetchedSchools,
    isLoading: isLoadingSchools,
    error: schoolsError,
    reload: reloadSchools,
  } = useSchools({
    perPage: "all",
  });
  const switchHook = useSwitchSchool();
  const isSwitching = Boolean(switchHook?.isPending);

  const schoolList = useMemo(() => {
    if (Array.isArray(schools) && schools.length > 0) return schools;
    if (Array.isArray(fetchedSchools)) return fetchedSchools;
    return [];
  }, [schools, fetchedSchools]);

  const activeSchool = useMemo(() => {
    if (schoolList.length === 0) return null;
    return (
      schoolList.find((s) => String(s.id) === String(activeSchoolId)) ||
      schoolList[0] ||
      null
    );
  }, [schoolList, activeSchoolId]);

  const activeDepartments = useMemo(
    () => (Array.isArray(activeSchool?.departments) ? activeSchool.departments : []),
    [activeSchool]
  );

  const activeDepartment = useMemo(() => {
    if (!activeDepartmentId) return null;
    return (
      activeDepartments.find((d) => String(d.id) === String(activeDepartmentId)) ||
      null
    );
  }, [activeDepartments, activeDepartmentId]);

  useEffect(() => {
    if (open && activeSchool?.id) {
      setExpandedSchoolId(activeSchool.id);
    }
  }, [open, activeSchool?.id]);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSwitch = async (schoolId, departmentId = null, closeOnComplete = false) => {
    if (isSwitching || !schoolId) return;
    const key = `${schoolId}:${departmentId ?? "all"}`;
    setSwitchingKey(key);
    try {
      if (typeof switchHook?.switchSchool === "function") {
        const res = await switchHook.switchSchool(schoolId, departmentId);
        if (res?.success === false) return;
      } else {
        setActiveSchoolId(schoolId);
        setStoredSchoolId(schoolId);
        setActiveDepartmentId(departmentId);
        setStoredDepartmentId(departmentId);
      }
      setExpandedSchoolId(schoolId);
      if (closeOnComplete) {
        setOpen(false);
      }
    } finally {
      setSwitchingKey(null);
    }
  };

  const toggleExpand = (event, schoolId) => {
    event.stopPropagation();
    setExpandedSchoolId((prev) => (String(prev) === String(schoolId) ? null : schoolId));
  };

  const schoolColor = activeSchool?.primary_color || "var(--primary)";

  if (variant === "sidebar") {
    return (
      <div className="space-y-2 border-b border-border p-4">
        <label className="block space-y-1 text-[11px] text-muted">
          <span className="flex items-center justify-between">
            <span>{t("activeSchoolComplex")}</span>
            {isSwitching ? <InlineSpinner className="h-3 w-3 text-primary" /> : null}
          </span>
          <select
            value={activeSchool?.id ?? ""}
            disabled={isSwitching || isLoadingSchools || schoolList.length === 0}
            onChange={(e) => handleSwitch(Number(e.target.value) || e.target.value, null, false)}
            className="w-full rounded-md border border-border bg-canvas px-2.5 py-2 text-xs font-semibold text-foreground focus:border-primary focus:outline-none disabled:opacity-60"
          >
            {schoolList.length === 0 ? (
              <option value="">
                {isLoadingSchools ? t("loadingSchools") : "Niro"}
              </option>
            ) : (
              schoolList.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))
            )}
          </select>
        </label>

        {activeDepartments.length > 0 ? (
          <select
            value={activeDepartmentId ?? ""}
            disabled={isSwitching || !activeSchool}
            onChange={(e) => {
              const val = e.target.value;
              handleSwitch(activeSchool.id, val ? Number(val) || val : null, false);
            }}
            aria-label={t("allDepartments")}
            className="w-full rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1.5 text-[11px] font-medium text-foreground focus:border-primary focus:outline-none disabled:opacity-60"
          >
            <option value="">{t("allDepartments")} ({activeDepartments.length})</option>
            {activeDepartments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        ) : null}

        <div className="font-mono-num flex min-w-0 items-center justify-between gap-2 text-[11px] text-muted">
          <span className="min-w-0 truncate" title={activeSchool?.id ?? ""}>
            ID: {activeSchool?.id ? `${String(activeSchool.id).slice(0, 8)}…` : "—"}
          </span>
          {activeSchool?.slug ? (
            <Link
              to={`/s/${activeSchool.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-sans font-medium text-primary hover:underline"
            >
              <span dir="ltr">/s/{activeSchool.slug}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Switch school or department"
        className="inline-flex h-8 max-w-[240px] items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:max-w-[300px]"
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: schoolColor }}
          aria-hidden="true"
        />
        <span className="truncate font-semibold">
          {activeSchool?.name || (isLoadingSchools ? "Loading..." : "Select School")}
        </span>
        {activeDepartment ? (
          <span className="hidden max-w-[110px] truncate rounded-sm bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary sm:inline-block">
            {activeDepartment.name}
          </span>
        ) : null}
        {isSwitching ? (
          <InlineSpinner className="h-3.5 w-3.5 shrink-0 text-primary" />
        ) : (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Workspace switcher"
          className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border bg-canvas/70 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {t("schoolComplexes")}
              </p>
              <p className="font-mono-num text-[11px] text-muted">
                {schoolList.length} {schoolList.length === 1 ? t("workspace") : t("workspaces")}
              </p>
            </div>
            {isSwitching ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <InlineSpinner className="h-3 w-3" />
              </span>
            ) : null}
          </div>

          <div className="max-h-80 divide-y divide-border overflow-y-auto">
            {isLoadingSchools && schoolList.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
                <InlineSpinner className="h-4 w-4 text-primary" />
                <span>{t("loadingSchools")}</span>
              </div>
            ) : schoolsError && schoolList.length === 0 ? (
              <div className="space-y-2 px-4 py-6 text-center">
                <p className="text-xs font-medium text-danger">{schoolsError}</p>
                <button
                  type="button"
                  onClick={reloadSchools}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-elevated"
                >
                  {t("retry")}
                </button>
              </div>
            ) : schoolList.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">{t("noSchoolsYet")}</p>
                <p className="mt-1 text-xs text-muted">
                  {t("noSchoolsDesc")}
                </p>
              </div>
            ) : (
              schoolList.map((school) => {
                const isSelectedSchool = String(school.id) === String(activeSchool?.id);
                const isExpanded = String(expandedSchoolId) === String(school.id);
                const departments = Array.isArray(school.departments)
                  ? school.departments
                  : [];
                const isSwitchingThisSchool = switchingKey === `${school.id}:all`;

                return (
                  <div key={school.id} className="bg-surface">
                    <div
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                        isSelectedSchool ? "bg-primary/5" : "hover:bg-surface-elevated"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isSwitching}
                        onClick={() => {
                          if (isSelectedSchool) {
                            setExpandedSchoolId((prev) =>
                              String(prev) === String(school.id) ? null : school.id
                            );
                          } else {
                            handleSwitch(school.id, null, false);
                          }
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-start disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: school.primary_color || "#1d4ed8" }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-foreground">
                              {school.name}
                            </span>
                            {isSelectedSchool ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                            ) : null}
                          </div>
                          <p className="font-mono-num truncate text-[11px] text-muted">
                            /{school.slug} · {departments.length}{" "}
                            {departments.length === 1 ? "dept" : "depts"}
                          </p>
                        </div>
                        {isSwitchingThisSchool ? (
                          <InlineSpinner className="h-3.5 w-3.5 shrink-0 text-primary" />
                        ) : null}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => toggleExpand(e, school.id)}
                        aria-expanded={isExpanded}
                        aria-label={`Toggle departments for ${school.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                      >
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            isExpanded ? "rotate-90" : "rtl:rotate-180"
                          }`}
                        />
                      </button>
                    </div>

                    {isExpanded ? (
                      <div className="space-y-0.5 border-t border-border/60 bg-canvas/50 px-3 py-2 ps-8">
                        <button
                          type="button"
                          disabled={isSwitching}
                          onClick={() => handleSwitch(school.id, null, true)}
                          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-start text-xs font-medium transition-colors disabled:opacity-60 ${
                            isSelectedSchool && !activeDepartmentId
                              ? "bg-primary text-on-primary"
                              : "text-foreground hover:bg-surface"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <Layers className="h-3 w-3" />
                            <span>{t("allDepartments")}</span>
                          </span>
                          {isSelectedSchool && !activeDepartmentId ? (
                            <Check className="h-3 w-3" />
                          ) : null}
                        </button>

                        {departments.map((dept) => {
                          const isSelectedDept =
                            isSelectedSchool &&
                            String(dept.id) === String(activeDepartmentId);
                          const isSwitchingThisDept =
                            switchingKey === `${school.id}:${dept.id}`;

                          return (
                            <button
                              key={dept.id}
                              type="button"
                              disabled={isSwitching}
                              onClick={() => handleSwitch(school.id, dept.id, true)}
                              className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-start text-xs font-medium transition-colors disabled:opacity-60 ${
                                isSelectedDept
                                  ? "bg-primary text-on-primary"
                                  : "text-foreground hover:bg-surface"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      dept.accent_color ||
                                      school.primary_color ||
                                      "#1d4ed8",
                                  }}
                                />
                                <span className="truncate">{dept.name}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5">
                                {dept.type ? (
                                  <span
                                    className={`rounded-sm px-1.5 py-0.5 text-[10px] capitalize ${
                                      isSelectedDept
                                        ? "bg-white/20 text-on-primary"
                                        : "bg-surface text-muted"
                                    }`}
                                  >
                                    {dept.type}
                                  </span>
                                ) : null}
                                {isSwitchingThisDept ? (
                                  <InlineSpinner className="h-3 w-3" />
                                ) : isSelectedDept ? (
                                  <Check className="h-3 w-3" />
                                ) : null}
                              </span>
                            </button>
                          );
                        })}

                        {departments.length === 0 ? (
                          <p className="px-2.5 py-1 text-[11px] text-muted">
                            {t("noDeptsConfigured")}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <div className="grid grid-cols-1 gap-1 border-t border-border bg-canvas/60 p-2 sm:grid-cols-3">
            <Link
              to="/saas/schools"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
            >
              <Building2 className="h-3.5 w-3.5 text-primary" />
              <span>{t("schoolsShort")}</span>
            </Link>
            <Link
              to="/saas/pages"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
            >
              <Paintbrush className="h-3.5 w-3.5 text-primary" />
              <span>{t("pagesShort")}</span>
            </Link>
            {activeSchool?.slug ? (
              <Link
                to={`/s/${activeSchool.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
              >
                <span>{t("portalShort")}</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            ) : (
              <span className="flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-muted">
                —
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default TenantSwitcher;
