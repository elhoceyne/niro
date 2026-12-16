import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  ArrowRight,
  Building2,
  Calendar as CalendarIcon,
  GraduationCap,
  Users,
  X,
} from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getStoredSchoolId } from "@/config/tenantAtoms.js";
import { getFileUrl } from "@/services/files.js";
import { fetchPublicSchoolCatalog, fetchPublicSchools } from "@/services/schools.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroProgram } from "@/Components/Carousels/NiroProgram";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  IconButton,
  SearchInput,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { formatCurrency, translateDay } from "@/utils/i18nDynamic.js";

function formatLevel(level, generalLabel) {
  if (!level) return generalLabel;
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || generalLabel;
}

function getTeacherName(teacher, fallbackName) {
  const user = teacher?.user ?? teacher;
  const full = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
  return full || user?.name || teacher?.name || fallbackName;
}

function translateGroupType(type, t) {
  switch (String(type || "").toLowerCase()) {
    case "normal":
      return t("groupTypeNormal");
    case "special":
      return t("groupTypeSpecial");
    case "individual":
      return t("groupTypeIndividual");
    case "dawarat":
      return t("dawarat");
    default:
      return type || t("groupTypeStandard");
  }
}

function formatSessionRow(session, t) {
  if (!session) return { day: "-", date: "-", startTime: "-", endTime: "-", isoDate: "" };
  if (session.starts_at) {
    const start = moment(session.starts_at);
    const end = session.ends_at ? moment(session.ends_at) : null;
    if (start.isValid()) {
      const dayLabel = translateDay(start.format("dddd"));
      return {
        day: dayLabel,
        date: session.repeating === "weekly" ? t("everyDay", { day: dayLabel }) : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
        isoDate: start.format("YYYY-MM-DD"),
        weekday: start.day(),
      };
    }
  }
  return {
    day: session.day ? translateDay(session.day) : "-",
    date: session.date || "-",
    startTime: session.startTime || "-",
    endTime: session.endTime || "-",
    isoDate: session.date || "",
    weekday: null,
  };
}

export function Program() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const schoolSlug = (searchParams.get("school") || "").trim();
  const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const [groups, setGroups] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(null);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);

  const loadGroups = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      if (schoolSlug) {
        const catalogData = await fetchPublicSchoolCatalog(schoolSlug, {
          silentAuth: true,
          silent: true,
        });
        setSchoolInfo(catalogData?.school ?? null);
        setGroups(Array.isArray(catalogData?.groups) ? catalogData.groups : []);
      } else {
        setSchoolInfo(null);
        const { data } = await api.get("/groups/all-details", {
          params: { perPage: 50 },
          silentAuth: true,
          silent: true,
        });
        const list = Array.isArray(data) ? data : (data?.data ?? []);
        const token = typeof window !== "undefined" ? window.localStorage.getItem("token") : null;
        const hasToken = Boolean(token && token !== "null" && token !== "undefined");
        if (list.length === 0 && !hasToken && !getStoredSchoolId()) {
          const schoolsRes = await fetchPublicSchools({ perPage: "all" });
          const schools = Array.isArray(schoolsRes) ? schoolsRes : (schoolsRes?.data ?? []);
          if (schools.length > 0) {
            const catalogResults = await Promise.allSettled(
              schools.map((school) =>
                fetchPublicSchoolCatalog(school.slug, { silentAuth: true, silent: true })
              )
            );
            const publicGroups = catalogResults.flatMap((res, idx) => {
              if (res.status !== "fulfilled") return [];
              const school = res.value?.school || schools[idx];
              const items = Array.isArray(res.value?.groups) ? res.value.groups : [];
              return items.map((item) => ({
                ...item,
                school: item.school || (school ? { id: school.id, name: school.name, slug: school.slug } : undefined),
              }));
            });
            setGroups(publicGroups);
            return;
          }
        }
        setGroups(list);
      }
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || t("programLoadErrorDesc"));
    } finally {
      setIsLoading(false);
    }
  }, [schoolSlug, t]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const uniqueLevels = useMemo(() => {
    const map = new Map();
    const fallbackLevel = t("generalLevel");
    for (const group of groups) {
      if (group?.level?.id) {
        map.set(String(group.level.id), formatLevel(group.level, fallbackLevel));
      } else if (group?.level) {
        const label = formatLevel(group.level, fallbackLevel);
        map.set(label, label);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [groups, t]);

  const sessionColumns = useMemo(
    () => [
      {
        key: "day",
        header: t("programDay"),
        accessor: (row) => row.day,
        skeletonWidth: "w-20",
      },
      {
        key: "date",
        header: t("programSchedule"),
        accessor: (row) => row.date,
        cellClassName: "text-muted",
        skeletonWidth: "w-24",
      },
      {
        key: "startTime",
        header: t("programStart"),
        accessor: (row) => row.startTime,
        mono: true,
        skeletonWidth: "w-14",
      },
      {
        key: "endTime",
        header: t("programEnd"),
        accessor: (row) => row.endTime,
        mono: true,
        skeletonWidth: "w-14",
      },
    ],
    [t]
  );

  const selectedIso = selectedDate ? moment(selectedDate).format("YYYY-MM-DD") : "";
  const selectedWeekday = selectedDate ? moment(selectedDate).day() : null;

  const filteredGroups = useMemo(() => {
    const query = teacherSearch.trim().toLowerCase();
    const fallbackLevel = t("generalLevel");
    const fallbackTeacher = t("niroInstructor");
    return groups.filter((group) => {
      const levelKey = group?.level?.id ? String(group.level.id) : formatLevel(group?.level, fallbackLevel);
      if (selectedLevel !== "all" && levelKey !== selectedLevel) {
        return false;
      }

      if (query) {
        const teacherName = getTeacherName(group.teacher, fallbackTeacher).toLowerCase();
        const moduleName = String(group.module || "").toLowerCase();
        const groupName = String(group.name || "").toLowerCase();
        if (!teacherName.includes(query) && !moduleName.includes(query) && !groupName.includes(query)) {
          return false;
        }
      }

      if (selectedDate) {
        const sessions = Array.isArray(group.sessions) ? group.sessions : [];
        const matchesDate = sessions.some((session) => {
          const row = formatSessionRow(session, t);
          if (session.repeating === "weekly" && row.weekday !== null) {
            return row.weekday === selectedWeekday;
          }
          return row.isoDate === selectedIso;
        });
        if (!matchesDate) return false;
      }

      return true;
    });
  }, [groups, selectedLevel, teacherSearch, selectedDate, selectedIso, selectedWeekday, t]);

  const hasActiveFilters = Boolean(teacherSearch || selectedLevel !== "all" || selectedDate);
  const registerStudentHref = schoolSlug
    ? `/register?school=${encodeURIComponent(schoolSlug)}&role=student`
    : "/register?role=student";
  const registerParentHref = schoolSlug
    ? `/register?school=${encodeURIComponent(schoolSlug)}&role=supervisor`
    : "/register?role=supervisor";

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <SafeBoundary title={t("scheduleShowcaseUnavailable")}>
        <NiroProgram />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {schoolInfo ? (
          <div className="mb-6 flex flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-foreground">
                  {schoolInfo.name}
                </p>
                <p className="text-xs text-muted">
                  {t("portalProgramSchoolHint", {
                    defaultValue: "Per-group monthly tuition and live seat counts for this school.",
                  })}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={registerStudentHref}
                data-label="Program Register as Student"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl"
              >
                <span>{t("portalRegisterStudentCta", { defaultValue: "Register as Student" })}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </Link>
              <Link
                to={registerParentHref}
                data-label="Program Register as Parent"
                className="inline-flex h-9 items-center justify-center rounded-full border border-md-outline-variant bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl"
              >
                {t("portalRegisterParentCta", { defaultValue: "Register as Parent" })}
              </Link>
            </div>
          </div>
        ) : null}

        {/* Filter bar */}
        <div className="mb-8 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5">
              <SearchInput
                value={teacherSearch}
                onChange={setTeacherSearch}
                placeholder={t("programSearchPlaceholder")}
                data-label="Program search input"
              />
            </div>

            <div className="md:col-span-4">
              <select
                aria-label={t("filterByAcademicLevel")}
                data-label="Filter by academic level"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">{t("commonAllLevels")}</option>
                {uniqueLevels.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 md:col-span-3">
              <ActionButton
                variant="outline"
                size="md"
                data-label="Program filter by date"
                onClick={() => setIsDatePickerVisible(true)}
                className="min-w-0 flex-1 justify-between font-normal"
              >
                <span className="truncate">
                  {selectedDate
                    ? selectedDate.toLocaleDateString(dateLocale, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })
                    : t("programFilterByDate")}
                </span>
                <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              </ActionButton>
              {selectedDate ? (
                <IconButton
                  tone="neutral"
                  size="lg"
                  onClick={() => setSelectedDate(null)}
                  aria-label={t("programClearDate")}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </IconButton>
              ) : null}
            </div>
          </div>
        </div>

        <SafeBoundary title={t("scheduleRenderError")} onReset={loadGroups}>
          {isLoading ? (
            <div className="grid gap-6 lg:grid-cols-2" aria-busy="true" aria-label={t("loadingWeeklySchedules")}>
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
                >
                  <div>
                    <div className="flex animate-pulse items-start justify-between gap-4 border-b border-md-outline-variant pb-4">
                      <div className="flex items-center gap-3">
                        <div className="h-11 w-11 shrink-0 rounded-2xl bg-skeleton" />
                        <div className="space-y-2">
                          <div className="h-4 w-36 rounded bg-skeleton" />
                          <div className="h-3 w-24 rounded bg-skeleton" />
                        </div>
                      </div>
                      <div className="h-5 w-20 rounded-full bg-skeleton" />
                    </div>
                    <div className="mt-4 space-y-2">
                      <div className="h-3.5 w-24 animate-pulse rounded bg-skeleton" />
                      <DataTable bare columns={sessionColumns} loading skeletonRows={3} compact />
                    </div>
                  </div>
                  <div className="mt-4 flex animate-pulse items-center justify-between gap-3 border-t border-md-outline-variant pt-4">
                    <div className="h-3.5 w-28 rounded bg-skeleton" />
                    <div className="h-8 w-24 rounded-full bg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {t("programLoadError")}
                </h2>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadGroups} variant="secondary" size="sm">
                {t("commonRetry")}
              </ActionButton>
            </div>
          ) : filteredGroups.length === 0 ? (
            <EmptyState
              title={t("programEmptyTitle")}
              description={t("programEmptySub")}
              actionLabel={hasActiveFilters ? t("commonResetFilters") : undefined}
              onAction={
                hasActiveFilters
                  ? () => {
                      setTeacherSearch("");
                      setSelectedLevel("all");
                      setSelectedDate(null);
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {filteredGroups.map((group) => {
                const teacherName = getTeacherName(group.teacher, t("niroInstructor"));
                const avatarUrl = group?.teacher?.user?.profile_picture?.url
                  ? getFileUrl(group.teacher.user.profile_picture.url)
                  : "";
                const sessions = Array.isArray(group.sessions) ? group.sessions : [];
                const formattedSessions = sessions.slice(0, 5).map((session, idx) => {
                  const row = formatSessionRow(session, t);
                  const highlighted = Boolean(
                    selectedDate &&
                      ((session.repeating === "weekly" && row.weekday === selectedWeekday) ||
                        row.isoDate === selectedIso)
                  );
                  return {
                    ...row,
                    id: session.id ?? idx,
                    highlighted,
                  };
                });

                const price = Number(group.price_per_month ?? 0);
                const sessionCount = Number(group.nb_session || sessions.length || 0);
                const capacity = Number(group.capacity ?? 0);
                const enrolledCount =
                  group.enrolled_count ??
                  group.students_count ??
                  (Array.isArray(group.students) ? group.students.length : null);
                const remainingSeats =
                  group.remaining_seats !== undefined && group.remaining_seats !== null
                    ? Number(group.remaining_seats)
                    : enrolledCount !== null && capacity > 0
                      ? Math.max(0, capacity - Number(enrolledCount))
                      : null;
                const isFull = capacity > 0 && remainingSeats !== null && remainingSeats <= 0;

                const groupSchoolSlug = schoolSlug || group?.school?.slug || "";
                const detailHref = groupSchoolSlug
                  ? `/group/${group.id}?school=${encodeURIComponent(groupSchoolSlug)}`
                  : `/group/${group.id}`;

                return (
                  <article
                    key={group.id}
                    className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-md-outline-variant pb-4">
                        <div className="flex items-center gap-3">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={teacherName}
                              className="h-11 w-11 shrink-0 rounded-2xl border border-md-outline-variant object-cover"
                            />
                          ) : (
                            <span className="font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-xs font-bold text-md-on-primary-container">
                              {teacherName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <h2 className="font-display text-base font-semibold text-foreground">
                              {group.module || group.name || t("studyGroupFallback")}
                            </h2>
                            <p className="text-xs text-muted">{teacherName}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge tone="primary">
                            {t("monthlyRecurringBadge", { defaultValue: "Monthly" })}
                          </StatusBadge>
                          <StatusBadge tone="neutral">
                            {formatLevel(group.level, t("generalLevel"))}
                          </StatusBadge>
                          {group.type ? (
                            <StatusBadge tone="neutral" className="capitalize">
                              {translateGroupType(group.type, t)}
                            </StatusBadge>
                          ) : null}
                        </div>
                      </div>

                      {/* Per-group monthly pricing, sessions count & live seat availability */}
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
                        <div>
                          <span className="block text-xs text-muted">{t("tuitionLabel")}</span>
                          <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                            {price > 0
                              ? `${formatCurrency(price, "DZD")} / ${t("perMonthShort", { defaultValue: "mo" })}`
                              : t("onInquiry")}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-muted">
                            {t("sessionsPerCycleLabel")}
                          </span>
                          <span className="font-mono-num mt-0.5 block text-sm font-semibold text-foreground">
                            {t("widgetSessionsCount", { count: sessionCount })}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-muted">
                            {t("portalSeatsHeader", { defaultValue: "Seats" })}
                          </span>
                          <span
                            className={`font-mono-num mt-0.5 block text-sm font-semibold ${
                              isFull ? "text-danger" : "text-foreground"
                            }`}
                          >
                            {capacity > 0 && remainingSeats !== null
                              ? isFull
                                ? t("groupFullBadge", { defaultValue: "Full" })
                                : t("seatsRemainingShort", {
                                    defaultValue: "{{remaining}} / {{capacity}} left",
                                    remaining: remainingSeats,
                                    capacity,
                                  })
                              : capacity > 0
                                ? t("programSeatsCount", { count: capacity })
                                : t("openCapacity")}
                          </span>
                          {enrolledCount !== null && capacity > 0 ? (
                            <span className="font-mono-num block text-xs text-muted">
                              {t("enrolledCountShort", {
                                defaultValue: "{{count}} enrolled",
                                count: Number(enrolledCount),
                              })}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-4">
                        <h3 className="mb-2 text-xs font-medium text-muted">
                          {t("programSessionsCount", { count: sessions.length })}
                        </h3>
                        {formattedSessions.length > 0 ? (
                          <DataTable
                            bare
                            columns={sessionColumns}
                            data={formattedSessions}
                            rowKey={(row, idx) => row.id ?? idx}
                            getRowTone={(row) => (row.highlighted ? "selected" : "default")}
                            getRowClassName={(row) => (row.highlighted ? "font-medium" : "")}
                            compact
                            className="border-t border-md-outline-variant"
                          />
                        ) : (
                          <p className="rounded-[20px] border border-dashed border-md-outline-variant bg-md-surface-low/60 px-3 py-4 text-center text-xs text-muted">
                            {t("programSessionsSoon")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-md-outline-variant pt-4">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        {group.annex ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{group.annex}</span>
                          </span>
                        ) : null}
                        {group.capacity ? (
                          <span className="font-mono-num inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>
                              {enrolledCount !== null
                                ? t("enrolledOfCapacity", {
                                    defaultValue: "{{enrolled}}/{{capacity}} members",
                                    enrolled: Number(enrolledCount),
                                    capacity,
                                  })
                                : t("programSeatsCount", { count: group.capacity })}
                            </span>
                          </span>
                        ) : null}
                      </div>
                      <Link
                        to={detailHref}
                        state={{ group, teacher: group.teacher, school: schoolInfo }}
                        data-label={`View group details ${group.module || group.name}`}
                        className="inline-flex h-8 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none whitespace-nowrap text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {t("commonViewDetails")}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SafeBoundary>
      </main>

      <Dialog
        open={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        title={t("programFilterByDate")}
        size="sm"
        closeLabel={t("close")}
        footer={
          selectedDate ? (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setSelectedDate(null);
                setIsDatePickerVisible(false);
              }}
            >
              {t("programClearDate")}
            </ActionButton>
          ) : null
        }
      >
        <div className="flex w-full justify-center">
          <DatePicker
            selected={selectedDate}
            onChange={(date) => {
              setSelectedDate(date);
              setIsDatePickerVisible(false);
            }}
            inline
          />
        </div>
      </Dialog>

      <Footer />
    </div>
  );
}
