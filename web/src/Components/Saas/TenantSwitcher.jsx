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
import { ActionButton, InlineSpinner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";

function translateDeptType(type, t) {
  switch (String(type || "").toLowerCase()) {
    case "school":
      return t("deptTypeSchool");
    case "academy":
      return t("deptTypeAcademy");
    case "profession":
      return t("deptTypeProfession");
    case "dawarat":
      return t("dawarat");
    case "library":
      return t("library");
    case "custom":
      return t("customPriceLabel");
    default:
      return type;
  }
}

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
      <div className="space-y-2.5 border-b border-md-outline-variant p-4">
        <label className="block space-y-1.5 text-xs font-medium text-muted">
          <span className="flex items-center justify-between gap-2">
            <span>{t("activeSchoolComplex")}</span>
            {isSwitching ? <InlineSpinner className="h-3 w-3 text-primary" /> : null}
          </span>
          <select
            value={activeSchool?.id ?? ""}
            disabled={isSwitching || isLoadingSchools || schoolList.length === 0}
            onChange={(e) => handleSwitch(Number(e.target.value) || e.target.value, null, false)}
            className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-2 text-xs font-semibold text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:opacity-60"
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
            className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:opacity-60"
          >
            <option value="">{t("allDepartments")} ({activeDepartments.length})</option>
            {activeDepartments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>
        ) : null}

        <div className="font-mono-num flex min-w-0 items-center justify-between gap-2 text-xs text-muted">
          <span className="min-w-0 truncate" title={activeSchool?.id ?? ""}>
            {t("idLabel")}: {activeSchool?.id ? `${String(activeSchool.id).slice(0, 8)}…` : "—"}
          </span>
          {activeSchool?.slug ? (
            <Link
              to={`/s/${activeSchool.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-sans font-medium leading-none text-primary hover:underline"
            >
              <span dir="ltr">/s/{activeSchool.slug}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("switchSchoolOrDept")}
        className="max-w-[240px] min-w-0 sm:max-w-[300px]"
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: schoolColor }}
          aria-hidden="true"
        />
        <span className="min-w-0 truncate font-semibold">
          {activeSchool?.name || (isLoadingSchools ? t("loadingShort") : t("selectSchool"))}
        </span>
        {activeDepartment ? (
          <span className="hidden max-w-[110px] truncate rounded-full border border-primary/20 bg-md-primary-container px-2 py-0.5 text-xs font-semibold text-md-on-primary-container sm:inline-block">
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
            aria-hidden="true"
          />
        )}
      </ActionButton>

      {open ? (
        <div
          role="dialog"
          aria-label={t("workspaceSwitcher")}
          className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest text-foreground shadow-sm sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-md-outline-variant bg-md-surface-low px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {t("schoolComplexes")}
              </p>
              <p className="font-mono-num text-xs text-muted">
                {schoolList.length} {schoolList.length === 1 ? t("workspace") : t("workspaces")}
              </p>
            </div>
            {isSwitching ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <InlineSpinner className="h-3 w-3" />
              </span>
            ) : null}
          </div>

          <div className="max-h-80 divide-y divide-md-outline-variant overflow-y-auto">
            {isLoadingSchools && schoolList.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
                <InlineSpinner className="h-4 w-4 text-primary" />
                <span>{t("loadingSchools")}</span>
              </div>
            ) : schoolsError && schoolList.length === 0 ? (
              <div className="space-y-2 px-4 py-6 text-center">
                <p className="text-xs font-medium text-danger">{schoolsError}</p>
                <ActionButton
                  variant="secondary"
                  size="xs"
                  onClick={reloadSchools}
                >
                  {t("retry")}
                </ActionButton>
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
                  <div key={school.id} className="bg-md-surface-lowest">
                    <div
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                        isSelectedSchool ? "bg-md-primary-container/35" : "hover:bg-md-surface-low"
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
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full px-1.5 py-0.5 text-start transition-[border-radius,colors] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: school.primary_color || "#1d4ed8" }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-foreground">
                              {school.name}
                            </span>
                            {isSelectedSchool ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            ) : null}
                          </div>
                          <p className="font-mono-num truncate text-xs text-muted">
                            <span dir="ltr">/{school.slug}</span> — {departments.length}{" "}
                            {departments.length === 1 ? t("deptSingular") : t("deptPlural")}
                          </p>
                        </div>
                        {isSwitchingThisSchool ? (
                          <InlineSpinner className="h-3.5 w-3.5 shrink-0 text-primary" />
                        ) : null}
                      </button>

                      <IconButton
                        tone="neutral"
                        size="sm"
                        onClick={(e) => toggleExpand(e, school.id)}
                        aria-expanded={isExpanded}
                        aria-label={t("toggleDeptsFor", { name: school.name })}
                      >
                        <ChevronRight
                          className={`h-3.5 w-3.5 transition-transform duration-150 ${
                            isExpanded ? "rotate-90" : "rtl:rotate-180"
                          }`}
                          aria-hidden="true"
                        />
                      </IconButton>
                    </div>

                    {isExpanded ? (
                      <div className="space-y-1 border-t border-md-outline-variant/60 bg-md-surface-low/60 px-3 py-2 ps-8">
                        <button
                          type="button"
                          disabled={isSwitching}
                          onClick={() => handleSwitch(school.id, null, true)}
                          className={`flex w-full items-center justify-between rounded-full border px-3 py-1.5 text-start text-xs font-medium transition-[border-radius,background-color,color] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
                            isSelectedSchool && !activeDepartmentId
                              ? "border-primary bg-primary text-on-primary"
                              : "border-transparent text-foreground hover:border-md-outline-variant hover:bg-md-surface-lowest"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2 leading-none">
                            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{t("allDepartments")}</span>
                          </span>
                          {isSelectedSchool && !activeDepartmentId ? (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
                              className={`flex w-full items-center justify-between gap-2 rounded-full border px-3 py-1.5 text-start text-xs font-medium transition-[border-radius,background-color,color] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
                                isSelectedDept
                                  ? "border-primary bg-primary text-on-primary"
                                  : "border-transparent text-foreground hover:border-md-outline-variant hover:bg-md-surface-lowest"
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
                                  aria-hidden="true"
                                />
                                <span className="truncate">{dept.name}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5 leading-none">
                                {dept.type ? (
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-xs capitalize ${
                                      isSelectedDept
                                        ? "border-white/25 bg-white/20 text-on-primary"
                                        : "border-md-outline-variant bg-md-surface-container text-muted"
                                    }`}
                                  >
                                    {translateDeptType(dept.type, t)}
                                  </span>
                                ) : null}
                                {isSwitchingThisDept ? (
                                  <InlineSpinner className="h-3 w-3" />
                                ) : isSelectedDept ? (
                                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                ) : null}
                              </span>
                            </button>
                          );
                        })}

                        {departments.length === 0 ? (
                          <p className="px-2.5 py-1 text-xs text-muted">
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

          <div className="grid grid-cols-1 gap-1.5 border-t border-md-outline-variant bg-md-surface-low/80 p-2.5 sm:grid-cols-3">
            <Link
              to="/saas/schools"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
            >
              <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{t("schoolsShort")}</span>
            </Link>
            <Link
              to="/saas/pages"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
            >
              <Paintbrush className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{t("pagesShort")}</span>
            </Link>
            {activeSchool?.slug ? (
              <Link
                to={`/s/${activeSchool.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-primary/30 bg-md-primary-container px-2.5 py-1.5 text-xs font-semibold leading-none text-md-on-primary-container transition-[border-radius,background-color] hover:border-primary/50 hover:bg-md-primary-container/80 active:rounded-xl"
              >
                <span>{t("portalShort")}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex items-center justify-center gap-1.5 rounded-full border border-md-outline-variant/50 bg-md-surface-container/60 px-2.5 py-1.5 text-xs leading-none text-muted">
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
