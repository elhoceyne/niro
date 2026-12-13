import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { GraduationCap, Mail, Search } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroTeachers } from "@/Components/Carousels/NiroTeachers";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";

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
        date: session.repeating === "weekly" ? `Weekly (${start.format("ddd")})` : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
      };
    }
  }
  return {
    day: session?.day || "-",
    date: session?.date || "-",
    startTime: session?.startTime || "-",
    endTime: session?.endTime || "-",
  };
}

export function OurTeachers() {
  const { t } = useTranslation();
  const [teachers, setTeachers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [selectedGroupMap, setSelectedGroupMap] = useState({});

  const loadTeachers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/teachers/all-details", {
        params: { perPage: 50 },
        silentAuth: true,
        silent: true,
      });
      const list = Array.isArray(data) ? data : (data?.data ?? []);
      setTeachers(list);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load Niro educators right now.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const filteredTeachers = useMemo(() => {
    const term = searchInput.trim().toLowerCase();
    if (!term) return teachers;
    return teachers.filter((user) => {
      const fullName = [user.firstname, user.lastname].filter(Boolean).join(" ").toLowerCase();
      const modules = String(user.teacher?.modules || "").toLowerCase();
      const groupModules = (user.teacher?.groups ?? [])
        .map((g) => `${g.module || ""} ${g.name || ""}`)
        .join(" ")
        .toLowerCase();
      return fullName.includes(term) || modules.includes(term) || groupModules.includes(term);
    });
  }, [teachers, searchInput]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <SafeBoundary title="Educators showcase unavailable">
        <NiroTeachers />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-lg border border-border bg-canvas/60 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">
              Niro Faculty Directory
            </h2>
            <p className="text-xs text-muted">{t("teachersSubtitle")}</p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder="Search educator or subject..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-md border border-border bg-surface py-2 pe-3 ps-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <SafeBoundary title="Unable to render educators list" onReset={loadTeachers}>
          {isLoading ? (
            <CardGridSkeleton count={4} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-foreground">
                  Could not load Niro Teachers
                </h3>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadTeachers} variant="secondary">
                Retry
              </ActionButton>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-canvas/40 p-12 text-center">
              <GraduationCap className="h-7 w-7 text-muted" />
              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  No educators found
                </h3>
                <p className="text-xs text-muted">
                  {searchInput
                    ? "No instructors match your search query."
                    : "Faculty profiles will appear here once published."}
                </p>
              </div>
              {searchInput ? (
                <ActionButton variant="secondary" onClick={() => setSearchInput("")}>
                  Clear search
                </ActionButton>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              {filteredTeachers.map((user) => {
                const fullName =
                  [user.firstname, user.lastname].filter(Boolean).join(" ").trim() ||
                  "Niro Educator";
                const avatarUrl = user.profile_picture?.url
                  ? getFileUrl(user.profile_picture.url)
                  : "";
                const groups = user.teacher?.groups ?? [];
                const activeGroup = selectedGroupMap[user.id] ?? null;

                return (
                  <article
                    key={user.id}
                    className="grid gap-6 rounded-lg border border-border bg-surface p-6 lg:grid-cols-12"
                  >
                    <div className="flex flex-col items-start gap-4 border-b border-border pb-5 lg:col-span-4 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-6">
                      <div className="flex items-center gap-3.5">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={fullName}
                            className="h-14 w-14 rounded-lg border border-border object-cover"
                          />
                        ) : (
                          <span className="font-mono-num flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-sm font-bold text-primary">
                            {fullName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <h3 className="font-display text-base font-semibold text-foreground">
                            {fullName}
                          </h3>
                          <p className="font-mono-num text-xs font-medium text-primary">
                            {groups.length} active {groups.length === 1 ? "group" : "groups"}
                          </p>
                        </div>
                      </div>

                      {user.teacher?.modules ? (
                        <p className="text-xs leading-relaxed text-muted">
                          <span className="font-semibold text-foreground">Subjects: </span>
                          {Array.isArray(user.teacher.modules)
                            ? user.teacher.modules.join(", ")
                            : String(user.teacher.modules)
                                .split("|")
                                .map((item) => item.trim())
                                .filter(Boolean)
                                .join(", ")}
                        </p>
                      ) : null}

                      {user.email ? (
                        <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                          <Mail className="h-3.5 w-3.5 text-primary" />
                          <span>{user.email}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="lg:col-span-8">
                      {activeGroup ? (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h4 className="font-display text-sm font-semibold text-foreground">
                                {activeGroup.module || activeGroup.name} — {formatLevel(activeGroup.level)}
                              </h4>
                              <p className="text-xs capitalize text-muted">
                                {activeGroup.type || "Standard"} format
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <ActionButton
                                variant="secondary"
                                onClick={() =>
                                  setSelectedGroupMap((prev) => ({
                                    ...prev,
                                    [user.id]: null,
                                  }))
                                }
                              >
                                Back to groups
                              </ActionButton>
                              <Link
                                to={`/group/${activeGroup.id}`}
                                state={{
                                  group: activeGroup,
                                  teacher: { ...user.teacher, user },
                                }}
                                className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                              >
                                Open full page
                              </Link>
                            </div>
                          </div>

                          {Array.isArray(activeGroup.sessions) && activeGroup.sessions.length > 0 ? (
                            <div className="overflow-x-auto rounded-md border border-border">
                              <table className="w-full text-start text-xs">
                                <thead className="border-b border-border bg-canvas/60 text-muted">
                                  <tr>
                                    <th className="px-3 py-2 text-start font-medium">Day</th>
                                    <th className="px-3 py-2 text-start font-medium">Schedule</th>
                                    <th className="px-3 py-2 text-start font-medium">Start</th>
                                    <th className="px-3 py-2 text-start font-medium">End</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                  {activeGroup.sessions.map((session, idx) => {
                                    const row = formatSessionRow(session);
                                    return (
                                      <tr key={session.id ?? idx}>
                                        <td className="px-3 py-2 font-medium text-foreground">{row.day}</td>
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
                            <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted">
                              No sessions scheduled yet for this group.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                            Assigned groups
                          </h4>
                          {groups.length > 0 ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              {groups.map((group) => (
                                <div
                                  key={group.id}
                                  className="flex flex-col justify-between gap-3 rounded-md border border-border bg-canvas/60 p-4"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-display text-sm font-semibold text-foreground">
                                        {group.module || group.name}
                                      </span>
                                      {group.type ? (
                                        <span className="rounded-sm bg-primary/10 px-2 py-0.5 text-[10px] font-semibold capitalize text-primary">
                                          {group.type}
                                        </span>
                                      ) : null}
                                    </div>
                                    <p className="mt-1 text-xs text-muted">
                                      {formatLevel(group.level)}
                                    </p>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedGroupMap((prev) => ({
                                          ...prev,
                                          [user.id]: group,
                                        }))
                                      }
                                      className="font-medium text-primary hover:underline"
                                    >
                                      Preview schedule
                                    </button>
                                    <Link
                                      to={`/group/${group.id}`}
                                      state={{
                                        group,
                                        teacher: { ...user.teacher, user },
                                      }}
                                      className="font-medium text-muted hover:text-foreground"
                                    >
                                      Details
                                    </Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-muted">
                              No public study groups assigned yet.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
