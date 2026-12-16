import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ArrowLeft, ArrowRight, Banknote, Building2, CalendarDays, Users } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { fetchPublicSchools } from "@/services/schools.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { StatusBadge } from "@/Components/UI/Primitives";
import { formatCurrency, translateDay } from "@/utils/i18nDynamic.js";

function formatLevel(level, generalLabel) {
  if (!level) return generalLabel;
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || generalLabel;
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
  if (session?.starts_at) {
    const start = moment(session.starts_at);
    const end = session.ends_at ? moment(session.ends_at) : null;
    if (start.isValid()) {
      const dayLabel = translateDay(start.format("dddd"));
      return {
        day: dayLabel,
        date: session.repeating === "weekly" ? t("everyDay", { day: dayLabel }) : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
        classroom: session.classroom || "-",
      };
    }
  }
  return {
    day: session?.day ? translateDay(session.day) : "-",
    date: session?.date || "-",
    startTime: session?.startTime || "-",
    endTime: session?.endTime || "-",
    classroom: session?.classroom || "-",
  };
}

export function GroupDetail() {
  const { t } = useTranslation();
  const { groupId } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const stateGroup = location.state?.group ?? null;
  const stateTeacher = location.state?.teacher ?? null;
  const stateSchool = location.state?.school ?? null;

  const schoolSlug =
    (searchParams.get("school") || "").trim() ||
    stateSchool?.slug ||
    stateGroup?.school?.slug ||
    "";

  const [group, setGroup] = useState(stateGroup);
  const [teacher, setTeacher] = useState(stateTeacher ?? stateGroup?.teacher ?? null);
  const [resolvedSchool, setResolvedSchool] = useState(stateSchool ?? stateGroup?.school ?? null);
  const [isLoading, setIsLoading] = useState(!stateGroup && Boolean(groupId));
  const [error, setError] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!groupId) {
      setError(t("groupIdMissing"));
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/groups/${groupId}/all-details`, {
        silentAuth: true,
        silent404: true,
        silent: true,
        ...(schoolSlug ? { headers: { "X-School-Slug": schoolSlug } } : {}),
      });
      setGroup(data);
      setTeacher(data?.teacher ?? null);
      if (data?.school) {
        setResolvedSchool(data.school);
      } else if (!schoolSlug && data?.school_id) {
        try {
          const schoolsRes = await fetchPublicSchools({ perPage: "all" });
          const schools = Array.isArray(schoolsRes) ? schoolsRes : (schoolsRes?.data ?? []);
          const matched = schools.find((s) => String(s.id) === String(data.school_id)) || null;
          if (matched) setResolvedSchool(matched);
        } catch {
          // Non-fatal fallback
        }
      }
      setAvatarFailed(false);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || t("groupLoadError"));
    } finally {
      setIsLoading(false);
    }
  }, [groupId, schoolSlug, t]);

  useEffect(() => {
    if (stateGroup) {
      setGroup(stateGroup);
      setTeacher(stateTeacher ?? stateGroup?.teacher ?? null);
      setIsLoading(false);
      setError("");
      setAvatarFailed(false);
    } else if (groupId) {
      fetchDetails();
    }
  }, [stateGroup, stateTeacher, groupId, fetchDetails]);

  const teacherUser = teacher?.user ?? teacher;
  const teacherName =
    [teacherUser?.firstname, teacherUser?.lastname].filter(Boolean).join(" ").trim() ||
    teacherUser?.name ||
    teacher?.name ||
    t("niroInstructor");
  const avatarUrl = teacherUser?.profile_picture?.url
    ? getFileUrl(teacherUser.profile_picture.url)
    : "";
  const sessions = useMemo(
    () => (Array.isArray(group?.sessions) ? group.sessions : []),
    [group?.sessions]
  );

  const sessionRows = useMemo(
    () =>
      sessions.map((session, idx) => ({
        id: session?.id ?? idx,
        ...formatSessionRow(session, t),
      })),
    [sessions, t]
  );

  const sessionColumns = useMemo(
    () => [
      {
        key: "day",
        header: t("programDay"),
        render: (row) => <span className="font-medium text-foreground">{row.day}</span>,
        skeletonWidth: "w-24",
      },
      {
        key: "date",
        header: t("programSchedule"),
        render: (row) => <span className="text-muted">{row.date}</span>,
        skeletonWidth: "w-32",
      },
      {
        key: "startTime",
        header: t("programStart"),
        accessor: "startTime",
        mono: true,
        skeletonWidth: "w-16",
      },
      {
        key: "endTime",
        header: t("programEnd"),
        accessor: "endTime",
        mono: true,
        skeletonWidth: "w-16",
      },
      {
        key: "classroom",
        header: t("roomCol"),
        render: (row) => <span className="text-muted">{row.classroom}</span>,
        skeletonWidth: "w-20",
      },
    ],
    [t]
  );

  const resolvedSchoolSlug = schoolSlug || group?.school?.slug || resolvedSchool?.slug || "";
  const studentRegisterUrl = resolvedSchoolSlug
    ? `/register?school=${encodeURIComponent(resolvedSchoolSlug)}&role=student`
    : "/register?role=student";
  const parentRegisterUrl = resolvedSchoolSlug
    ? `/register?school=${encodeURIComponent(resolvedSchoolSlug)}&role=supervisor`
    : "/register?role=supervisor";
  const programHref = resolvedSchoolSlug
    ? `/program?school=${encodeURIComponent(resolvedSchoolSlug)}`
    : "/program";

  const capacity = Number(group?.capacity ?? 0);
  const enrolledCount =
    group?.enrolled_count ??
    group?.students_count ??
    (Array.isArray(group?.students) ? group.students.length : null);
  const remainingSeats =
    group?.remaining_seats !== undefined && group?.remaining_seats !== null
      ? Number(group.remaining_seats)
      : enrolledCount !== null && capacity > 0
        ? Math.max(0, capacity - Number(enrolledCount))
        : null;
  const price = Number(group?.price_per_month ?? 0);
  const isDawarat = group?.type === "dawarat";

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            data-label="Back from group detail"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("back")}</span>
          </ActionButton>

          <div className="flex flex-wrap items-center gap-4">
            {resolvedSchoolSlug ? (
              <Link
                to={`/s/${encodeURIComponent(resolvedSchoolSlug)}`}
                className="inline-flex items-center text-xs font-medium text-muted hover:text-foreground hover:underline"
              >
                {group?.school?.name || resolvedSchool?.name || stateSchool?.name || t("tenantCampusHome")}
              </Link>
            ) : null}
            <Link
              to={programHref}
              className="inline-flex items-center text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("browseAllSchedules")}
            </Link>
          </div>
        </div>

        <SafeBoundary title={t("groupDisplayError")} onReset={fetchDetails}>
          {!isLoading && (error || !group) ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  {t("groupNotAvailable")}
                </h1>
                <p className="text-xs text-muted">
                  {error || t("groupNotFoundDesc")}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <ActionButton variant="secondary" size="md" onClick={fetchDetails}>
                  {t("retry")}
                </ActionButton>
                <Link
                  to={programHref}
                  className="inline-flex h-9 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("returnToProgram")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {isLoading ? (
                <section
                  aria-busy="true"
                  aria-label={t("loadingGroupSummary")}
                  className="animate-pulse rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6"
                >
                  <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div className="h-14 w-14 shrink-0 rounded-2xl bg-skeleton" />
                      <div className="space-y-2">
                        <div className="h-6 w-48 rounded bg-skeleton" />
                        <div className="h-3.5 w-36 rounded bg-skeleton" />
                      </div>
                    </div>
                    <div className="h-9 w-28 shrink-0 rounded-full bg-skeleton" />
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-md-outline-variant pt-6 sm:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div key={idx} className="space-y-2">
                        <div className="h-3 w-20 rounded bg-skeleton" />
                        <div className="h-4 w-24 rounded bg-skeleton" />
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <section className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6">
                  <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="flex items-center gap-4">
                      {avatarUrl && !avatarFailed ? (
                        <img
                          src={avatarUrl}
                          alt={teacherName}
                          onError={() => setAvatarFailed(true)}
                          className="h-14 w-14 shrink-0 rounded-2xl border border-md-outline-variant object-cover"
                        />
                      ) : (
                        <span className="font-mono-num flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-sm font-bold text-md-on-primary-container">
                          {teacherName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="font-display text-2xl font-bold text-foreground">
                            {group.module || group.name}
                          </h1>
                          <StatusBadge tone="primary">
                            {isDawarat
                              ? t("oneTimeWorkshopBadge", { defaultValue: "One-time" })
                              : t("monthlyRecurringBadge", { defaultValue: "Monthly" })}
                          </StatusBadge>
                          {group.type ? (
                            <StatusBadge tone="neutral" className="capitalize">
                              {translateGroupType(group.type, t)}
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {t("ledByTeacherPrefix")}{" "}
                          <strong className="font-semibold text-foreground">{teacherName}</strong> —{" "}
                          {formatLevel(group.level, t("generalLevel"))}
                        </p>
                      </div>
                    </div>

                    {isDawarat ? (
                      <Link
                        to={`/dawarat/${group.id}/register`}
                        data-label="Group Reserve Seat"
                        className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-primary bg-primary px-5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {t("reserveSeat")}
                      </Link>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link
                          to={studentRegisterUrl}
                          data-label="Group Register as Student"
                          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <span>
                            {t("portalRegisterStudentCta", { defaultValue: "Register as Student" })}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                        </Link>
                        <Link
                          to={parentRegisterUrl}
                          data-label="Group Register as Parent"
                          className="inline-flex h-10 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-secondary-container px-4 text-xs font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          {t("portalRegisterParentCta", { defaultValue: "Register as Parent" })}
                        </Link>
                      </div>
                    )}
                  </div>

                  <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-md-outline-variant pt-6 sm:grid-cols-4">
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t("branchAnnexLabel")}</span>
                      </dt>
                      <dd className="mt-1.5 text-sm font-semibold capitalize text-foreground">
                        {group.annex || t("niroCampus")}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t("capacityLabel")}</span>
                      </dt>
                      <dd className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {capacity > 0 && remainingSeats !== null
                          ? t("seatsRemainingShort", {
                              defaultValue: "{{remaining}} / {{capacity}} left",
                              remaining: remainingSeats,
                              capacity,
                            })
                          : capacity > 0
                            ? t("programSeatsCount", { count: capacity })
                            : t("openCapacity")}
                      </dd>
                      {enrolledCount !== null && capacity > 0 ? (
                        <dd className="font-mono-num mt-0.5 text-xs text-muted">
                          {t("enrolledCountShort", {
                            defaultValue: "{{count}} enrolled",
                            count: Number(enrolledCount),
                          })}
                        </dd>
                      ) : null}
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t("sessionsPerCycleLabel")}</span>
                      </dt>
                      <dd className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {group.nb_session || sessions.length || "-"}
                      </dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {isDawarat
                            ? t("ticketFee")
                            : t("monthlyGroupFeeLabel", { defaultValue: "Monthly group fee" })}
                        </span>
                      </dt>
                      <dd className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {price > 0
                          ? isDawarat
                            ? formatCurrency(price, "DZD")
                            : `${formatCurrency(price, "DZD")} / ${t("perMonthShort", { defaultValue: "mo" })}`
                          : t("onInquiry")}
                      </dd>
                    </div>
                  </dl>
                </section>
              )}

              <DataTable
                title={<h2 className="font-display text-base font-semibold text-foreground">{t("sessionTimetable")}</h2>}
                subtitle={
                  !isLoading && sessions.length > 0
                    ? t("scheduledSessionsCount", { count: sessions.length })
                    : undefined
                }
                columns={sessionColumns}
                data={sessionRows}
                rowKey={(row) => row.id}
                loading={isLoading}
                skeletonRows={4}
                emptyTitle={t("noSessionsScheduled")}
                emptyDescription={t("noSessionsScheduledDesc")}
              />
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
