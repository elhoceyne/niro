import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroProgram } from "@/Components/Carousels/NiroProgram";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

function formatLevel(level) {
  if (!level) return "General";
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || "General";
}

function getTeacherName(teacher) {
  const user = teacher?.user ?? teacher;
  const full = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
  return full || teacher?.name || "Niro Instructor";
}

function formatSessionRow(session) {
  if (!session) return { day: "-", date: "-", startTime: "-", endTime: "-", isoDate: "" };
  if (session.starts_at) {
    const start = moment(session.starts_at);
    const end = session.ends_at ? moment(session.ends_at) : null;
    if (start.isValid()) {
      return {
        day: start.format("dddd"),
        date: session.repeating === "weekly" ? `Every ${start.format("dddd")}` : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
        isoDate: start.format("YYYY-MM-DD"),
        weekday: start.day(),
      };
    }
  }
  return {
    day: session.day || "-",
    date: session.date || "-",
    startTime: session.startTime || "-",
    endTime: session.endTime || "-",
    isoDate: session.date || "",
    weekday: null,
  };
}

export function Program() {
  const [groups, setGroups] = useState([]);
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
      const { data } = await api.get("/groups/all-details", {
        params: { perPage: 50 },
        silentAuth: true,
        silent: true,
      });
      const list = Array.isArray(data) ? data : (data?.data ?? []);
      setGroups(list);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load weekly schedules right now.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const uniqueLevels = useMemo(() => {
    const map = new Map();
    for (const group of groups) {
      if (group?.level?.id) {
        map.set(String(group.level.id), formatLevel(group.level));
      } else if (group?.level) {
        const label = formatLevel(group.level);
        map.set(label, label);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [groups]);

  const selectedIso = selectedDate ? moment(selectedDate).format("YYYY-MM-DD") : "";
  const selectedWeekday = selectedDate ? moment(selectedDate).day() : null;

  const filteredGroups = useMemo(() => {
    const query = teacherSearch.trim().toLowerCase();
    return groups.filter((group) => {
      const levelKey = group?.level?.id ? String(group.level.id) : formatLevel(group?.level);
      if (selectedLevel !== "all" && levelKey !== selectedLevel) {
        return false;
      }

      if (query) {
        const teacherName = getTeacherName(group.teacher).toLowerCase();
        const moduleName = String(group.module || "").toLowerCase();
        const groupName = String(group.name || "").toLowerCase();
        if (!teacherName.includes(query) && !moduleName.includes(query) && !groupName.includes(query)) {
          return false;
        }
      }

      if (selectedDate) {
        const sessions = Array.isArray(group.sessions) ? group.sessions : [];
        const matchesDate = sessions.some((session) => {
          const row = formatSessionRow(session);
          if (session.repeating === "weekly" && row.weekday !== null) {
            return row.weekday === selectedWeekday;
          }
          return row.isoDate === selectedIso;
        });
        if (!matchesDate) return false;
      }

      return true;
    });
  }, [groups, selectedLevel, teacherSearch, selectedDate, selectedIso, selectedWeekday]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <SafeBoundary title="Schedule showcase unavailable">
        <NiroProgram />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-8 lg:px-12">
        {/* Filter bar */}
        <div className="mb-8 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-5">
              <i className="fa-solid fa-magnifying-glass pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-xs text-muted" />
              <input
                type="text"
                placeholder="Search by teacher, subject, or group..."
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                className="w-full rounded-xl border border-border bg-canvas py-2.5 pe-3.5 ps-9 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="md:col-span-4">
              <select
                aria-label="Filter by academic level"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">All academic levels</option>
                {uniqueLevels.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 md:col-span-3">
              <button
                type="button"
                onClick={() => setIsDatePickerVisible(true)}
                className="flex flex-1 items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-foreground transition-colors hover:bg-surface-elevated"
              >
                <span className="truncate">
                  {selectedDate ? moment(selectedDate).format("ddd, MMM D") : "Filter by date"}
                </span>
                <i className="fa-regular fa-calendar text-xs text-primary" />
              </button>
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label="Clear date filter"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-canvas text-muted hover:bg-surface-elevated hover:text-foreground"
                >
                  <i className="fa-solid fa-xmark text-xs" />
                </button>
              )}
            </div>
          </div>
        </div>

        <SafeBoundary title="Unable to render schedule" onReset={loadGroups}>
          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-danger/30 bg-danger/5 p-10 text-center">
              <i className="fa-solid fa-triangle-exclamation text-2xl text-danger" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Could not load schedules
                </h2>
                <p className="text-sm text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadGroups} variant="secondary">
                Retry
              </ActionButton>
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface p-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <i className="fa-regular fa-calendar-xmark text-xl" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-foreground">
                  No matching study groups found
                </h2>
                <p className="text-sm text-muted">
                  Try clearing your search or level filter to view all open groups.
                </p>
              </div>
              {(teacherSearch || selectedLevel !== "all" || selectedDate) && (
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    setTeacherSearch("");
                    setSelectedLevel("all");
                    setSelectedDate(null);
                  }}
                >
                  Reset filters
                </ActionButton>
              )}
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {filteredGroups.map((group) => {
                const teacherName = getTeacherName(group.teacher);
                const avatarUrl = group?.teacher?.user?.profile_picture?.url
                  ? getFileUrl(group.teacher.user.profile_picture.url)
                  : "";
                const sessions = Array.isArray(group.sessions) ? group.sessions : [];

                return (
                  <article
                    key={group.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                        <div className="flex items-center gap-3.5">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={teacherName}
                              className="h-12 w-12 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-sm font-bold text-primary">
                              {teacherName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <h2 className="font-display text-lg font-bold text-foreground">
                              {group.module || group.name || "Study Group"}
                            </h2>
                            <p className="text-sm text-muted">{teacherName}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground">
                            {formatLevel(group.level)}
                          </span>
                          {group.type && (
                            <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-semibold capitalize text-primary">
                              {group.type}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                          Sessions ({sessions.length})
                        </h3>
                        {sessions.length > 0 ? (
                          <div className="overflow-x-auto rounded-xl border border-border">
                            <table className="w-full text-start text-xs">
                              <thead className="bg-surface-elevated text-muted">
                                <tr>
                                  <th className="px-3 py-2 text-start font-semibold">Day</th>
                                  <th className="px-3 py-2 text-start font-semibold">Schedule</th>
                                  <th className="px-3 py-2 text-start font-semibold">Start</th>
                                  <th className="px-3 py-2 text-start font-semibold">End</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {sessions.slice(0, 5).map((session, idx) => {
                                  const row = formatSessionRow(session);
                                  const highlighted =
                                    selectedDate &&
                                    ((session.repeating === "weekly" && row.weekday === selectedWeekday) ||
                                      row.isoDate === selectedIso);
                                  return (
                                    <tr
                                      key={session.id ?? idx}
                                      className={highlighted ? "bg-primary/10 font-medium" : ""}
                                    >
                                      <td className="px-3 py-2 text-foreground">{row.day}</td>
                                      <td className="px-3 py-2 text-muted">{row.date}</td>
                                      <td className="px-3 py-2 text-foreground">{row.startTime}</td>
                                      <td className="px-3 py-2 text-foreground">{row.endTime}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted">
                            Session times will be published soon.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        {group.annex && (
                          <span>
                            <i className="fa-solid fa-building me-1 text-primary" />
                            {group.annex}
                          </span>
                        )}
                        {group.capacity ? (
                          <span>
                            <i className="fa-solid fa-users me-1 text-primary" />
                            Capacity {group.capacity}
                          </span>
                        ) : null}
                      </div>
                      <Link
                        to={`/group/${group.id}`}
                        state={{ group, teacher: group.teacher }}
                        className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        View group details
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SafeBoundary>
      </main>

      {isDatePickerVisible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setIsDatePickerVisible(false)}
        >
          <div
            className="rounded-2xl border border-border bg-surface p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <DatePicker
              selected={selectedDate}
              onChange={(date) => {
                setSelectedDate(date);
                setIsDatePickerVisible(false);
              }}
              inline
            />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
