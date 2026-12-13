import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import { ArrowLeft } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, DetailSkeleton, SafeBoundary } from "@/Components/Resilience";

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
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load this group's details.");
    } finally {
      setIsLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    if (!stateGroup && groupId) {
      fetchDetails();
    }
  }, [stateGroup, groupId, fetchDetails]);

  const teacherUser = teacher?.user ?? teacher;
  const teacherName =
    [teacherUser?.firstname, teacherUser?.lastname].filter(Boolean).join(" ").trim() ||
    teacher?.name ||
    "Niro Instructor";
  const avatarUrl = teacherUser?.profile_picture?.url
    ? getFileUrl(teacherUser.profile_picture.url)
    : "";
  const sessions = Array.isArray(group?.sessions) ? group.sessions : [];

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>Back</span>
          </button>

          <Link
            to="/program"
            className="text-xs font-medium text-primary hover:underline"
          >
            Browse all schedules
          </Link>
        </div>

        <SafeBoundary title="Unable to display group details" onReset={fetchDetails}>
          {isLoading ? (
            <DetailSkeleton />
          ) : error || !group ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  Group not available
                </h1>
                <p className="text-xs text-muted">
                  {error || "We could not find the requested study group."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ActionButton variant="secondary" onClick={fetchDetails}>
                  Retry
                </ActionButton>
                <Link
                  to="/program"
                  className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover"
                >
                  Return to program
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <section className="rounded-lg border border-border bg-surface p-6">
                <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-4">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={teacherName}
                        className="h-14 w-14 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <span className="font-mono-num flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-sm font-bold text-primary">
                        {teacherName.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="font-display text-2xl font-bold text-foreground">
                          {group.module || group.name}
                        </h1>
                        {group.type ? (
                          <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">
                            {group.type}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        Led by <strong className="text-foreground">{teacherName}</strong> · {formatLevel(group.level)}
                      </p>
                    </div>
                  </div>

                  {group.type === "dawarat" ? (
                    <Link
                      to={`/dawarat/${group.id}/register`}
                      className="inline-flex shrink-0 items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                    >
                      Reserve Seat
                    </Link>
                  ) : (
                    <Link
                      to="/register"
                      className="inline-flex shrink-0 items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                    >
                      Enroll now
                    </Link>
                  )}
                </div>

                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 sm:grid-cols-4">
                  <div className="rounded-md border border-border bg-canvas/60 p-3.5">
                    <p className="text-[11px] text-muted">Branch / Annex</p>
                    <p className="mt-1 text-xs font-semibold capitalize text-foreground">
                      {group.annex || "Niro Campus"}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-canvas/60 p-3.5">
                    <p className="text-[11px] text-muted">Capacity</p>
                    <p className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                      {group.capacity ? `${group.capacity} seats` : "Open"}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-canvas/60 p-3.5">
                    <p className="text-[11px] text-muted">Sessions / Cycle</p>
                    <p className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                      {group.nb_session || sessions.length || "-"}
                    </p>
                  </div>
                  <div className="rounded-md border border-border bg-canvas/60 p-3.5">
                    <p className="text-[11px] text-muted">Tuition</p>
                    <p className="font-mono-num mt-1 text-xs font-semibold text-foreground">
                      {group.price_per_month ? `${group.price_per_month} DZD` : "On inquiry"}
                    </p>
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-border bg-surface p-6">
                <h2 className="mb-4 font-display text-base font-semibold text-foreground">
                  Session timetable
                </h2>
                {sessions.length > 0 ? (
                  <div className="overflow-x-auto rounded-md border border-border">
                    <table className="w-full text-start text-xs">
                      <thead className="border-b border-border bg-canvas/60 text-muted">
                        <tr>
                          <th className="px-4 py-2.5 text-start font-medium">Day</th>
                          <th className="px-4 py-2.5 text-start font-medium">Schedule</th>
                          <th className="px-4 py-2.5 text-start font-medium">Start</th>
                          <th className="px-4 py-2.5 text-start font-medium">End</th>
                          <th className="px-4 py-2.5 text-start font-medium">Room</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sessions.map((session, idx) => {
                          const row = formatSessionRow(session);
                          return (
                            <tr key={session.id ?? idx} className="hover:bg-surface-elevated/40">
                              <td className="px-4 py-2.5 font-medium text-foreground">{row.day}</td>
                              <td className="px-4 py-2.5 text-muted">{row.date}</td>
                              <td className="font-mono-num px-4 py-2.5 text-foreground">{row.startTime}</td>
                              <td className="font-mono-num px-4 py-2.5 text-foreground">{row.endTime}</td>
                              <td className="px-4 py-2.5 text-muted">{row.classroom}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-md border border-dashed border-border p-6 text-center text-xs text-muted">
                    No sessions have been scheduled for this group yet.
                  </p>
                )}
              </section>
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
