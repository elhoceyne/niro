import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroTeachers } from "@/Components/Carousels/NiroTeachers";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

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
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <SafeBoundary title="Educators showcase unavailable">
        <NiroTeachers />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-8 lg:px-12">
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Niro Teachers
            </h2>
            <p className="text-sm text-muted">
              {t("teachersSubtitle")}
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-xs text-muted" />
            <input
              type="text"
              placeholder="Search educator or subject..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl border border-border bg-canvas py-2.5 pe-3.5 ps-9 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <SafeBoundary title="Unable to render educators list" onReset={loadTeachers}>
          {isLoading ? (
            <CardGridSkeleton count={4} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-danger/30 bg-danger/5 p-10 text-center">
              <i className="fa-solid fa-triangle-exclamation text-2xl text-danger" />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-foreground">
                  Could not load Niro Teachers
                </h3>
                <p className="text-sm text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadTeachers} variant="secondary">
                Retry
              </ActionButton>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface p-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <i className="fa-solid fa-chalkboard-user text-xl" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-foreground">
                  No educators found
                </h3>
                <p className="text-sm text-muted">
                  {searchInput
                    ? "No instructors match your search query."
                    : "Faculty profiles will appear here once published."}
                </p>
              </div>
              {searchInput && (
                <ActionButton variant="secondary" onClick={() => setSearchInput("")}>
                  Clear search
                </ActionButton>
              )}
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
                    className="grid gap-6 rounded-2xl border border-border bg-surface p-6 shadow-xs lg:grid-cols-12"
                  >
                    <div className="flex flex-col items-start gap-4 border-b border-border pb-5 lg:col-span-4 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-6">
                      <div className="flex items-center gap-4">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={fullName}
                            className="h-16 w-16 rounded-2xl border border-border object-cover"
                          />
                        ) : (
                          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 font-display text-lg font-bold text-primary">
                            {fullName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div>
                          <h3 className="font-display text-xl font-bold text-foreground">
                            {fullName}
                          </h3>
                          <p className="text-xs font-medium text-primary">
                            {groups.length} active {groups.length === 1 ? "group" : "groups"}
                          </p>
                        </div>
                      </div>

                      {user.teacher?.modules ? (
                        <p className="text-sm leading-relaxed text-muted">
                          <span className="font-semibold text-foreground">Subjects: </span>
                          {Array.isArray(user.teacher.modules)
                            ? user.teacher.modules.join(", ")
                            : String(user.teacher.modules)}
                        </p>
                      ) : null}

                      {user.email ? (
                        <p className="text-xs text-muted">
                          <i className="fa-regular fa-envelope me-1.5 text-primary" />
                          {user.email}
                        </p>
                      ) : null}
                    </div>

                    <div className="lg:col-span-8">
                      {activeGroup ? (
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h4 className="font-display text-lg font-bold text-foreground">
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
                                className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                              >
                                Open full page
                              </Link>
                            </div>
                          </div>

                          {Array.isArray(activeGroup.sessions) && activeGroup.sessions.length > 0 ? (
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
                                  {activeGroup.sessions.map((session, idx) => {
                                    const row = formatSessionRow(session);
                                    return (
                                      <tr key={session.id ?? idx}>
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
                            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                              No sessions scheduled yet for this group.
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                            Assigned groups
                          </h4>
                          {groups.length > 0 ? (
                            <div className="grid gap-3 sm:grid-cols-2">
                              {groups.map((group) => (
                                <div
                                  key={group.id}
                                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-canvas p-4"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-display text-sm font-bold text-foreground">
                                        {group.module || group.name}
                                      </span>
                                      {group.type && (
                                        <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">
                                          {group.type}
                                        </span>
                                      )}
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
                                      className="font-semibold text-primary hover:underline"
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
                            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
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
