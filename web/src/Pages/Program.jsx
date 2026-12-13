import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { Building2, Calendar as CalendarIcon, Search, Users, X } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroProgram } from "@/Components/Carousels/NiroProgram";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";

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
  const { t } = useTranslation();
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
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <SafeBoundary title="Schedule showcase unavailable">
        <NiroProgram />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {/* Filter bar */}
        <div className="mb-8 rounded-lg border border-border bg-canvas/60 p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder={t("programSearchPlaceholder")}
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                className="w-full rounded-md border border-border bg-surface py-2 pe-3 ps-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <select
                aria-label="Filter by academic level"
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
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
              <button
                type="button"
                onClick={() => setIsDatePickerVisible(true)}
                className="flex flex-1 items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs text-foreground transition-colors hover:bg-surface-elevated"
              >
                <span className="truncate">
                  {selectedDate ? moment(selectedDate).format("ddd, MMM D") : t("programFilterByDate")}
                </span>
                <CalendarIcon className="h-3.5 w-3.5 text-primary" />
              </button>
              {selectedDate ? (
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  aria-label={t("programClearDate")}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted hover:bg-surface-elevated hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <SafeBoundary title="Unable to render schedule" onReset={loadGroups}>
          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {t("programLoadError")}
                </h2>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadGroups} variant="secondary">
                {t("commonRetry")}
              </ActionButton>
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-canvas/40 p-12 text-center">
              <CalendarIcon className="h-7 w-7 text-muted" />
              <div className="space-y-1">
                <h2 className="font-display text-sm font-semibold text-foreground">
                  {t("programEmptyTitle")}
                </h2>
                <p className="text-xs text-muted">
                  {t("programEmptySub")}
                </p>
              </div>
              {teacherSearch || selectedLevel !== "all" || selectedDate ? (
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    setTeacherSearch("");
                    setSelectedLevel("all");
                    setSelectedDate(null);
                  }}
                >
                  {t("commonResetFilters")}
                </ActionButton>
              ) : null}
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
                    className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                        <div className="flex items-center gap-3">
                          {avatarUrl ? (
                            <img
                              src={avatarUrl}
                              alt={teacherName}
                              className="h-11 w-11 rounded-md border border-border object-cover"
                            />
                          ) : (
                            <span className="font-mono-num flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-xs font-bold text-primary">
                              {teacherName.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <h2 className="font-display text-base font-semibold text-foreground">
                              {group.module || group.name || "Study Group"}
                            </h2>
                            <p className="text-xs text-muted">{teacherName}</p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-sm border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-foreground">
                            {formatLevel(group.level)}
                          </span>
                          {group.type ? (
                            <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">
                              {group.type}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-4">
                        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {t("programSessionsCount", { count: sessions.length })}
                        </h3>
                        {sessions.length > 0 ? (
                          <div className="overflow-x-auto rounded-md border border-border">
                            <table className="w-full text-start text-xs">
                              <thead className="border-b border-border bg-canvas/60 text-muted">
                                <tr>
                                  <th className="px-3 py-2 text-start font-medium">{t("programDay")}</th>
                                  <th className="px-3 py-2 text-start font-medium">{t("programSchedule")}</th>
                                  <th className="px-3 py-2 text-start font-medium">{t("programStart")}</th>
                                  <th className="px-3 py-2 text-start font-medium">{t("programEnd")}</th>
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
                                      <td className="font-mono-num px-3 py-2 text-foreground">{row.startTime}</td>
                                      <td className="font-mono-num px-3 py-2 text-foreground">{row.endTime}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <p className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-muted">
                            {t("programSessionsSoon")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                        {group.annex ? (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-primary" />
                            <span>{group.annex}</span>
                          </span>
                        ) : null}
                        {group.capacity ? (
                          <span className="font-mono-num inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-primary" />
                            <span>{t("programSeatsCount", { count: group.capacity })}</span>
                          </span>
                        ) : null}
                      </div>
                      <Link
                        to={`/group/${group.id}`}
                        state={{ group, teacher: group.teacher }}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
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

      {isDatePickerVisible ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setIsDatePickerVisible(false)}
        >
          <div
            className="rounded-lg border border-border bg-surface p-4 shadow-xl"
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
      ) : null}

      <Footer />
    </div>
  );
}
