import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import { ArrowLeft, Banknote, Building2, CalendarDays, Users } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { StatusBadge } from "@/Components/UI/Primitives";

function formatLevel(level) {
  if (!level) return "General";
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || "General";
}

function formatSessionRow(session) {
  if (session?.starts_at) {
    const start = moment(session.starts_at);
    const end = session.ends_at ? moment(session.ends_at) : null;
    if (start.isValid()) {
      return {
        day: start.format("dddd"),
        date: session.repeating === "weekly" ? `Every ${start.format("dddd")}` : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
        classroom: session.classroom || "-",
      };
    }
  }
  return {
    day: session?.day || "-",
    date: session?.date || "-",
    startTime: session?.startTime || "-",
    endTime: session?.endTime || "-",
    classroom: session?.classroom || "-",
  };
}

export function GroupDetail() {
  const { groupId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const stateGroup = location.state?.group ?? null;
  const stateTeacher = location.state?.teacher ?? null;

  const [group, setGroup] = useState(stateGroup);
  const [teacher, setTeacher] = useState(stateTeacher ?? stateGroup?.teacher ?? null);
  const [isLoading, setIsLoading] = useState(!stateGroup && Boolean(groupId));
  const [error, setError] = useState("");
  const [avatarFailed, setAvatarFailed] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!groupId) {
      setError("No group identifier was provided.");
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
      });
      setGroup(data);
      setTeacher(data?.teacher ?? null);
      setAvatarFailed(false);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load this group's details.");
    } finally {
      setIsLoading(false);
    }
  }, [groupId]);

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
    teacher?.name ||
    "Niro Instructor";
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
        ...formatSessionRow(session),
      })),
    [sessions]
  );

  const sessionColumns = useMemo(
    () => [
      {
        key: "day",
        header: "Day",
        render: (row) => <span className="font-medium text-foreground">{row.day}</span>,
        skeletonWidth: "w-24",
      },
      {
        key: "date",
        header: "Schedule",
        render: (row) => <span className="text-muted">{row.date}</span>,
        skeletonWidth: "w-32",
      },
      {
        key: "startTime",
        header: "Start",
        accessor: "startTime",
        mono: true,
        skeletonWidth: "w-16",
      },
      {
        key: "endTime",
        header: "End",
        accessor: "endTime",
        mono: true,
        skeletonWidth: "w-16",
      },
      {
        key: "classroom",
        header: "Room",
        render: (row) => <span className="text-muted">{row.classroom}</span>,
        skeletonWidth: "w-20",
      },
    ],
    []
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>Back</span>
          </ActionButton>

          <Link
            to="/program"
            className="inline-flex items-center text-xs font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Browse all schedules
          </Link>
        </div>

        <SafeBoundary title="Unable to display group details" onReset={fetchDetails}>
          {!isLoading && (error || !group) ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-xl border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  Group not available
                </h1>
                <p className="text-xs text-muted">
                  {error || "We could not find the requested study group."}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <ActionButton variant="secondary" size="md" onClick={fetchDetails}>
                  Retry
                </ActionButton>
                <Link
                  to="/program"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Return to program
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {isLoading ? (
                <section
                  aria-busy="true"
                  aria-label="Loading group summary"
                  className="animate-pulse rounded-xl border border-border bg-surface p-6 shadow-2xs"
                >
                  <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      <div className="h-14 w-14 shrink-0 rounded-lg bg-skeleton" />
                      <div className="space-y-2">
                        <div className="h-6 w-48 rounded bg-skeleton" />
                        <div className="h-3.5 w-36 rounded bg-skeleton" />
                      </div>
                    </div>
                    <div className="h-9 w-28 shrink-0 rounded-lg bg-skeleton" />
                  </div>
                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-border bg-surface-elevated/60 p-3.5"
                      >
                        <div className="h-3 w-20 rounded bg-skeleton" />
                        <div className="mt-2 h-4 w-24 rounded bg-skeleton" />
                      </div>
                    ))}
                  </div>
                </section>
              ) : (
                <section className="rounded-xl border border-border bg-surface p-6 shadow-2xs">
                  <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-4">
                      {avatarUrl && !avatarFailed ? (
                        <img
                          src={avatarUrl}
                          alt={teacherName}
                          onError={() => setAvatarFailed(true)}
                          className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover"
                        />
                      ) : (
                        <span className="font-mono-num flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-sm font-bold text-primary">
                          {teacherName.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h1 className="font-display text-2xl font-bold text-foreground">
                            {group.module || group.name}
                          </h1>
                          {group.type ? (
                            <StatusBadge tone="primary" className="capitalize">
                              {group.type}
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          Led by <strong className="font-semibold text-foreground">{teacherName}</strong> ·{" "}
                          {formatLevel(group.level)}
                        </p>
                      </div>
                    </div>

                    {group.type === "dawarat" ? (
                      <Link
                        to={`/dawarat/${group.id}/register`}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        Reserve Seat
                      </Link>
                    ) : (
                      <Link
                        to="/register"
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary shadow-2xs transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        Enroll now
                      </Link>
                    )}
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-surface-elevated/60 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-muted">
                        <span className="text-xs font-medium">Branch / Annex</span>
                        <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="mt-1.5 text-sm font-semibold capitalize text-foreground">
                        {group.annex || "Niro Campus"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-elevated/60 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-muted">
                        <span className="text-xs font-medium">Capacity</span>
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {group.capacity ? `${group.capacity} seats` : "Open"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-elevated/60 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-muted">
                        <span className="text-xs font-medium">Sessions / Cycle</span>
                        <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {group.nb_session || sessions.length || "-"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface-elevated/60 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-muted">
                        <span className="text-xs font-medium">Tuition</span>
                        <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="font-mono-num mt-1.5 text-sm font-semibold text-foreground">
                        {group.price_per_month ? `${group.price_per_month} DZD` : "On inquiry"}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              <DataTable
                title={<h2 className="font-display text-base font-semibold text-foreground">Session timetable</h2>}
                subtitle={
                  !isLoading && sessions.length > 0
                    ? `${sessions.length} scheduled ${sessions.length === 1 ? "session" : "sessions"}`
                    : undefined
                }
                columns={sessionColumns}
                data={sessionRows}
                rowKey={(row) => row.id}
                loading={isLoading}
                skeletonRows={4}
                emptyTitle="No sessions scheduled"
                emptyDescription="No sessions have been scheduled for this group yet."
              />
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
