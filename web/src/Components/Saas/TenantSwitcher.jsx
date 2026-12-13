import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
  setStoredDepartmentId,
  setStoredSchoolId,
} from "@/config/tenantAtoms.js";
import { useSchools, useSwitchSchool } from "@/hooks/useSchools.js";
import { InlineSpinner } from "@/Components/Resilience";

export function TenantSwitcher() {
  const [open, setOpen] = useState(false);
  const [expandedSchoolId, setExpandedSchoolId] = useState(null);
  const [switchingKey, setSwitchingKey] = useState(null);
  const containerRef = useRef(null);

  const [schools] = useAtom(schoolsAtom);
  const [activeSchoolId, setActiveSchoolId] = useAtom(activeSchoolIdAtom);
  const [activeDepartmentId, setActiveDepartmentId] = useAtom(activeDepartmentIdAtom);

  const { schools: fetchedSchools, isLoading: isLoadingSchools } = useSchools({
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

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Switch school or department"
        className="inline-flex h-9 max-w-[240px] items-center gap-2 rounded-lg border border-border bg-surface-elevated px-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:max-w-[300px]"
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-surface"
          style={{ backgroundColor: schoolColor }}
          aria-hidden="true"
        />
        <span className="truncate font-semibold">
          {activeSchool?.name || (isLoadingSchools ? "Loading..." : "Select School")}
        </span>
        {activeDepartment ? (
          <span className="hidden max-w-[110px] truncate rounded-md bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary sm:inline-block">
            {activeDepartment.name}
          </span>
        ) : null}
        {isSwitching ? (
          <InlineSpinner className="h-3.5 w-3.5 shrink-0 text-primary" />
        ) : (
          <i
            className={`fa-solid fa-chevron-down shrink-0 text-[10px] text-muted transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Workspace switcher"
          className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-border bg-surface-elevated/60 px-4 py-2.5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                School Complexes
              </p>
              <p className="text-[11px] text-muted">
                {schoolList.length} {schoolList.length === 1 ? "workspace" : "workspaces"}
              </p>
            </div>
            {isSwitching && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <InlineSpinner className="h-3 w-3" />
                Switching...
              </span>
            )}
          </div>

          <div className="max-h-80 divide-y divide-border overflow-y-auto">
            {isLoadingSchools && schoolList.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
                <InlineSpinner className="h-4 w-4 text-primary" />
                <span>Loading school complexes...</span>
              </div>
            ) : schoolList.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-medium text-foreground">No schools yet</p>
                <p className="mt-1 text-xs text-muted">
                  Create your first school complex to manage departments and pages.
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
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: school.primary_color || "#1d4ed8" }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {school.name}
                            </span>
                            {isSelectedSchool && (
                              <i className="fa-solid fa-check shrink-0 text-[11px] text-primary" />
                            )}
                          </div>
                          <p className="truncate text-[11px] text-muted">
                            /{school.slug} · {departments.length}{" "}
                            {departments.length === 1 ? "department" : "departments"}
                          </p>
                        </div>
                        {isSwitchingThisSchool && (
                          <InlineSpinner className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => toggleExpand(e, school.id)}
                        aria-expanded={isExpanded}
                        aria-label={`Toggle departments for ${school.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                      >
                        <i
                          className={`fa-solid fa-chevron-right text-[11px] transition-transform duration-150 ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="space-y-0.5 border-t border-border/60 bg-surface-elevated/50 px-3 py-2 ps-8">
                        <button
                          type="button"
                          disabled={isSwitching}
                          onClick={() => handleSwitch(school.id, null, true)}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-start text-xs font-medium transition-colors disabled:opacity-60 ${
                            isSelectedSchool && !activeDepartmentId
                              ? "bg-primary text-on-primary"
                              : "text-foreground hover:bg-surface"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <i className="fa-solid fa-layer-group text-[11px]" />
                            <span>All Departments</span>
                          </span>
                          {isSelectedSchool && !activeDepartmentId && (
                            <i className="fa-solid fa-check text-[10px]" />
                          )}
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
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-start text-xs font-medium transition-colors disabled:opacity-60 ${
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
                                    className={`rounded px-1.5 py-0.5 text-[10px] capitalize ${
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
                                  <i className="fa-solid fa-check text-[10px]" />
                                ) : null}
                              </span>
                            </button>
                          );
                        })}

                        {departments.length === 0 && (
                          <p className="px-2.5 py-1 text-[11px] text-muted">
                            No departments configured
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="grid grid-cols-1 gap-1 border-t border-border bg-surface-elevated/40 p-2 sm:grid-cols-3">
            <Link
              to="/saas/schools"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
            >
              <i className="fa-solid fa-building-columns text-[11px] text-primary" />
              <span>Schools</span>
            </Link>
            <Link
              to="/saas/pages"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
            >
              <i className="fa-solid fa-wand-magic-sparkles text-[11px] text-primary" />
              <span>Pages</span>
            </Link>
            {activeSchool?.slug ? (
              <Link
                to={`/s/${activeSchool.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/20"
              >
                <span>View Live Site</span>
                <i className="fa-solid fa-arrow-up-right-from-square text-[10px]" />
              </Link>
            ) : (
              <span className="flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-muted">
                No Live Site
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default TenantSwitcher;
