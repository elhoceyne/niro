import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ArrowLeft, ArrowRight, Calendar, GraduationCap, Mail } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroTeachers } from "@/Components/Carousels/NiroTeachers";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SearchInput, StatusBadge } from "@/Components/UI/Primitives";

function formatLevel(level) {
  if (!level) return "General";
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || "General";
}

function formatGroupType(type) {
  if (!type) return "Standard";
  const text = String(type).trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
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

const SESSION_COLUMNS = [
  {
    key: "day",
    header: "Day",
    cellClassName: "font-medium",
    render: (session) => formatSessionRow(session).day,
  },
  {
    key: "date",
    header: "Schedule",
    cellClassName: "text-muted",
    render: (session) => formatSessionRow(session).date,
  },
  {
    key: "startTime",
    header: "Start",
    mono: true,
    render: (session) => formatSessionRow(session).startTime,
  },
  {
    key: "endTime",
    header: "End",
    mono: true,
    render: (session) => formatSessionRow(session).endTime,
  },
];

function TeacherDirectorySkeleton({ count = 3 }) {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading faculty directory"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="grid animate-pulse gap-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:grid-cols-12"
        >
          <div className="flex flex-col items-start gap-4 border-b border-md-outline-variant pb-5 lg:col-span-4 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-6">
            <div className="flex items-center gap-3.5">
              <div className="h-14 w-14 shrink-0 rounded-2xl bg-skeleton" />
              <div className="space-y-2">
                <div className="h-4 w-36 rounded bg-skeleton" />
                <div className="h-3 w-24 rounded bg-skeleton" />
              </div>
            </div>
            <div className="w-full space-y-1.5">
              <div className="h-3 w-4/5 rounded bg-skeleton" />
              <div className="h-3 w-3/5 rounded bg-skeleton" />
            </div>
            <div className="h-3 w-44 rounded bg-skeleton" />
          </div>

          <div className="space-y-3 lg:col-span-8">
            <div className="h-3.5 w-28 rounded bg-skeleton" />
            <div className="divide-y divide-md-outline-variant border-t border-md-outline-variant">
              {Array.from({ length: 2 }).map((__, cardIdx) => (
                <div
                  key={cardIdx}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-28 rounded bg-skeleton" />
                      <div className="h-5 w-14 rounded-full bg-skeleton" />
                    </div>
                    <div className="h-3 w-24 rounded bg-skeleton" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-28 rounded-full bg-skeleton" />
                    <div className="h-4 w-12 rounded bg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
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
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <SafeBoundary title="Educators showcase unavailable">
        <NiroTeachers />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-foreground">
              Niro faculty directory
            </h2>
            <p className="text-xs text-muted">{t("teachersSubtitle")}</p>
          </div>
          <SearchInput
            id="our-teachers-search"
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search educator or subject..."
            className="sm:max-w-xs"
          />
        </div>

        <SafeBoundary title="Unable to render educators list" onReset={loadTeachers}>
          {isLoading ? (
            <TeacherDirectorySkeleton count={3} />
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/10 p-10 text-center"
            >
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-foreground">
                  Could not load Niro teachers
                </h3>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadTeachers} variant="secondary" size="sm">
                Retry
              </ActionButton>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-12 text-center">
              <GraduationCap className="h-7 w-7 text-muted" aria-hidden="true" />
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
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setSearchInput("")}
                >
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
                    className="grid gap-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:grid-cols-12"
                  >
                    <div className="flex flex-col items-start gap-4 border-b border-md-outline-variant pb-5 lg:col-span-4 lg:border-b-0 lg:border-e lg:pb-0 lg:pe-6">
                      <div className="flex items-center gap-3.5">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={fullName}
                            className="h-14 w-14 shrink-0 rounded-2xl border border-md-outline-variant object-cover"
                          />
                        ) : (
                          <span className="font-mono-num flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-sm font-bold text-md-on-primary-container">
                            {fullName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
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
                        <p className="inline-flex max-w-full items-center gap-1.5 text-xs text-muted">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="break-all">{user.email}</span>
                        </p>
                      ) : null}
                    </div>

                    <div className="lg:col-span-8">
                      {activeGroup ? (
                        <DataTable
                          bare
                          title={`${activeGroup.module || activeGroup.name} — ${formatLevel(activeGroup.level)}`}
                          subtitle={`${formatGroupType(activeGroup.type)} format`}
                          headerActions={
                            <>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setSelectedGroupMap((prev) => ({
                                    ...prev,
                                    [user.id]: null,
                                  }))
                                }
                              >
                                <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                                <span>Back to groups</span>
                              </ActionButton>
                              <Link
                                to={`/group/${activeGroup.id}`}
                                state={{
                                  group: activeGroup,
                                  teacher: { ...user.teacher, user },
                                }}
                                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              >
                                <span>Open full page</span>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                              </Link>
                            </>
                          }
                          compact
                          columns={SESSION_COLUMNS}
                          data={Array.isArray(activeGroup.sessions) ? activeGroup.sessions : []}
                          rowKey={(session, idx) => session.id ?? idx}
                          emptyMessage="No sessions scheduled yet for this group."
                        />
                      ) : (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold text-muted">
                            Assigned groups
                          </h4>
                          {groups.length > 0 ? (
                            <ul className="divide-y divide-md-outline-variant border-t border-md-outline-variant">
                              {groups.map((group) => (
                                <li
                                  key={group.id}
                                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-display text-sm font-semibold text-foreground">
                                        {group.module || group.name}
                                      </span>
                                      {group.type ? (
                                        <StatusBadge tone="primary" className="capitalize">
                                          {group.type}
                                        </StatusBadge>
                                      ) : null}
                                    </div>
                                    <p className="mt-1 text-xs text-muted">
                                      {formatLevel(group.level)}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2 text-xs">
                                    <ActionButton
                                      type="button"
                                      variant="secondary"
                                      size="xs"
                                      onClick={() =>
                                        setSelectedGroupMap((prev) => ({
                                          ...prev,
                                          [user.id]: group,
                                        }))
                                      }
                                    >
                                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      <span>Preview schedule</span>
                                    </ActionButton>
                                    <Link
                                      to={`/group/${group.id}`}
                                      state={{
                                        group,
                                        teacher: { ...user.teacher, user },
                                      }}
                                      className="inline-flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium leading-none text-primary transition-[border-radius,background-color,color] hover:bg-md-primary-container/60 hover:text-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                    >
                                      <span>Details</span>
                                      <ArrowRight className="h-3 w-3 shrink-0 rtl:rotate-180" aria-hidden="true" />
                                    </Link>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="rounded-[20px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-4 text-center text-xs text-muted">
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
