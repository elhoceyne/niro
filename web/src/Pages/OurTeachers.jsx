import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
import { translateDay } from "@/utils/i18nDynamic.js";

function formatLevel(level, generalLabel) {
  if (!level) return generalLabel;
  if (typeof level === "string") return level;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || generalLabel;
}

function formatGroupType(type, t) {
  if (!type) return t("groupTypeStandard");
  switch (String(type).trim().toLowerCase()) {
    case "normal":
      return t("groupTypeNormal");
    case "special":
      return t("groupTypeSpecial");
    case "individual":
      return t("groupTypeIndividual");
    case "dawarat":
      return t("dawarat");
    default: {
      const text = String(type).trim();
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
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
        date: session.repeating === "weekly" ? t("weeklyDay", { day: dayLabel }) : start.format("YYYY-MM-DD"),
        startTime: start.format("HH:mm"),
        endTime: end && end.isValid() ? end.format("HH:mm") : "-",
      };
    }
  }
  return {
    day: session?.day ? translateDay(session.day) : "-",
    date: session?.date || "-",
    startTime: session?.startTime || "-",
    endTime: session?.endTime || "-",
  };
}

function TeacherDirectorySkeleton({ count = 3, ariaLabel }) {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label={ariaLabel}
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
  const [searchParams] = useSearchParams();
  const schoolSlug = (searchParams.get("school") || "").trim();
  const [teachers, setTeachers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [selectedGroupMap, setSelectedGroupMap] = useState({});
  const [brokenAvatars, setBrokenAvatars] = useState({});

  const sessionColumns = useMemo(
    () => [
      {
        key: "day",
        header: t("programDay"),
        cellClassName: "font-medium",
        render: (session) => formatSessionRow(session, t).day,
      },
      {
        key: "date",
        header: t("programSchedule"),
        cellClassName: "text-muted",
        render: (session) => formatSessionRow(session, t).date,
      },
      {
        key: "startTime",
        header: t("programStart"),
        mono: true,
        render: (session) => formatSessionRow(session, t).startTime,
      },
      {
        key: "endTime",
        header: t("programEnd"),
        mono: true,
        render: (session) => formatSessionRow(session, t).endTime,
      },
    ],
    [t]
  );

  const loadTeachers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/teachers/all-details", {
        params: { perPage: 50 },
        ...(schoolSlug ? { headers: { "X-School-Slug": schoolSlug } } : {}),
        silentAuth: true,
        silent: true,
      });
      const list = Array.isArray(data) ? data : (data?.data ?? []);
      setTeachers(list);
      setBrokenAvatars({});
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || t("teachersLoadErrorDesc"));
    } finally {
      setIsLoading(false);
    }
  }, [schoolSlug, t]);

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

      <SafeBoundary title={t("educatorsShowcaseUnavailable")}>
        <NiroTeachers />
      </SafeBoundary>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-foreground">
              {t("facultyDirectoryTitle")}
            </h2>
            <p className="text-xs text-muted">{t("teachersSubtitle")}</p>
          </div>
          <SearchInput
            id="our-teachers-search"
            value={searchInput}
            onChange={setSearchInput}
            placeholder={t("searchEducatorPlaceholder")}
            className="sm:max-w-xs"
          />
        </div>

        <SafeBoundary title={t("educatorsListError")} onReset={loadTeachers}>
          {isLoading ? (
            <TeacherDirectorySkeleton count={3} ariaLabel={t("loadingFacultyDirectory")} />
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/10 p-10 text-center"
            >
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-foreground">
                  {t("couldNotLoadTeachers")}
                </h3>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadTeachers} variant="secondary" size="sm">
                {t("retry")}
              </ActionButton>
            </div>
          ) : filteredTeachers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-12 text-center">
              <GraduationCap className="h-7 w-7 text-muted" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  {t("noEducatorsFound")}
                </h3>
                <p className="text-xs text-muted">
                  {searchInput
                    ? t("noEducatorsMatch")
                    : t("noEducatorsPublished")}
                </p>
              </div>
              {searchInput ? (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setSearchInput("")}
                >
                  {t("clearSearch")}
                </ActionButton>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              {filteredTeachers.map((user) => {
                const fullName =
                  [user.firstname, user.lastname].filter(Boolean).join(" ").trim() ||
                  t("niroInstructor");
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
                        {avatarUrl && !brokenAvatars[user.id] ? (
                          <img
                            src={avatarUrl}
                            alt={fullName}
                            onError={() =>
                              setBrokenAvatars((prev) => ({ ...prev, [user.id]: true }))
                            }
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
                            {t("activeGroupsCount", { count: groups.length })}
                          </p>
                        </div>
                      </div>

                      {user.teacher?.modules ? (
                        <p className="text-xs leading-relaxed text-muted">
                          <span className="font-semibold text-foreground">{t("subjectsLabel")} </span>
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
                          title={`${activeGroup.module || activeGroup.name} — ${formatLevel(activeGroup.level, t("generalLevel"))}`}
                          subtitle={t("groupFormatLabel", {
                            type: formatGroupType(activeGroup.type, t),
                          })}
                          headerActions={
                            <>
                              <ActionButton
                                variant="secondary"
                                size="sm"
                                dataLabel="our-teachers-back-to-groups"
                                onClick={() =>
                                  setSelectedGroupMap((prev) => ({
                                    ...prev,
                                    [user.id]: null,
                                  }))
                                }
                              >
                                <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                                <span>{t("backToGroups")}</span>
                              </ActionButton>
                              <Link
                                to={
                                  schoolSlug
                                    ? `/group/${activeGroup.id}?school=${encodeURIComponent(schoolSlug)}`
                                    : `/group/${activeGroup.id}`
                                }
                                data-label="our-teachers-open-full-page"
                                state={{
                                  group: activeGroup,
                                  teacher: { ...user.teacher, user },
                                }}
                                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                              >
                                <span>{t("openFullPage")}</span>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                              </Link>
                            </>
                          }
                          compact
                          columns={sessionColumns}
                          data={Array.isArray(activeGroup.sessions) ? activeGroup.sessions : []}
                          rowKey={(session, idx) => session.id ?? idx}
                          emptyMessage={t("noSessionsScheduledYet")}
                        />
                      ) : (
                        <div className="space-y-3">
                          <h4 className="text-xs font-semibold text-muted">
                            {t("assignedGroups")}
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
                                          {formatGroupType(group.type, t)}
                                        </StatusBadge>
                                      ) : null}
                                    </div>
                                    <p className="mt-1 text-xs text-muted">
                                      {formatLevel(group.level, t("generalLevel"))}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-2 text-xs">
                                    <ActionButton
                                      type="button"
                                      variant="secondary"
                                      size="xs"
                                      dataLabel="our-teachers-preview-schedule"
                                      onClick={() =>
                                        setSelectedGroupMap((prev) => ({
                                          ...prev,
                                          [user.id]: group,
                                        }))
                                      }
                                    >
                                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      <span>{t("previewSchedule")}</span>
                                    </ActionButton>
                                    <Link
                                      to={
                                        schoolSlug
                                          ? `/group/${group.id}?school=${encodeURIComponent(schoolSlug)}`
                                          : `/group/${group.id}`
                                      }
                                      data-label="our-teachers-group-details"
                                      state={{
                                        group,
                                        teacher: { ...user.teacher, user },
                                      }}
                                      className="inline-flex items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium leading-none text-primary transition-[border-radius,background-color,color] hover:bg-md-primary-container/60 hover:text-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                    >
                                      <span>{t("detailsBtn")}</span>
                                      <ArrowRight className="h-3 w-3 shrink-0 rtl:rotate-180" aria-hidden="true" />
                                    </Link>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="rounded-[20px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-4 text-center text-xs text-muted">
                              {t("noPublicGroupsAssigned")}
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
