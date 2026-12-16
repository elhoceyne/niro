import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CalendarDays, CheckCircle2 } from "lucide-react";

function formatLevelOption(level) {
  if (!level) return "";
  return (
    [level.education, level.year, level.specialty].filter(Boolean).join(" ").trim() ||
    level.name ||
    String(level.id ?? "")
  );
}

function formatTimeSlot(session) {
  if (session?.time_label) return session.time_label;
  const startPart = session?.starts_at ? String(session.starts_at).slice(11, 16) : "";
  const endPart = session?.ends_at ? String(session.ends_at).slice(11, 16) : "";
  if (startPart && endPart) return `${startPart} - ${endPart}`;
  return startPart || "—";
}

export function DeskDaySessionsCard({
  sessions = [],
  levels = [],
  levelFilter = "all",
  onLevelFilterChange,
  selectedOccurrenceId,
  onSelectSession,
}) {
  const { t } = useTranslation();

  const visibleSessions = useMemo(() => {
    const list = Array.isArray(sessions) ? sessions : [];
    if (!levelFilter || levelFilter === "all") return list;
    return list.filter((s) => String(s?.level_id ?? "") === String(levelFilter));
  }, [sessions, levelFilter]);

  return (
    <section
      data-label="desk-day-sessions-card"
      className="min-h-0 flex flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest"
    >
      {/* Compact Header with Level Selector */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/65 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-md-secondary-container text-md-on-secondary-container">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="font-display truncate text-xs font-semibold text-foreground">
            {t("deskDayGroupSessions")}
          </h2>
          <span
            data-label="desk-sessions-count"
            className="font-mono-num inline-flex h-5 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-container px-2 text-[11px] font-medium text-muted"
          >
            {visibleSessions.length}
          </span>
        </div>

        <select
          value={levelFilter || "all"}
          onChange={(e) => onLevelFilterChange?.(e.target.value)}
          aria-label={t("deskFilterByLevelAria")}
          data-label="desk-sessions-level-filter"
          className="h-7 max-w-full sm:max-w-[132px] min-w-0 shrink-0 truncate rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 text-[11px] font-medium text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        >
          <option value="all">{t("allLevels")}</option>
          {(Array.isArray(levels) ? levels : []).map((lv) => (
            <option key={lv.id} value={lv.id}>
              {formatLevelOption(lv)}
            </option>
          ))}
        </select>
      </div>

      {/* Scrollable Sessions List */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {visibleSessions.length === 0 ? (
          <div className="flex h-full min-h-[88px] flex-col items-center justify-center px-3 py-6 text-center">
            <p className="text-xs font-medium text-foreground">
              {t("deskNoSessionsForDay")}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {t("deskNoSessionsForDayHint")}
            </p>
          </div>
        ) : (
          <div
            role="list"
            data-label="desk-sessions-list"
            className="w-full divide-y divide-md-outline-variant/60"
          >
            {visibleSessions.map((session) => {
              const occId = session.occurrence_id ?? session.session_id;
              const isSelected =
                selectedOccurrenceId !== null &&
                selectedOccurrenceId !== undefined &&
                String(occId) === String(selectedOccurrenceId);

              const groupTitle = session.group_name || session.module || t("deskSessionFallback");
              const moduleSub =
                session.module && session.group_name && session.module !== session.group_name
                  ? session.module
                  : "";
              const titleText = moduleSub ? `${groupTitle} - ${moduleSub}` : groupTitle;
              const levelTag = session.level_label ? String(session.level_label).trim() : "";
              const timeSlot = formatTimeSlot(session);
              const presentCount = Number(session.present_count ?? 0);
              const enrolledCount = Number(session.enrolled_count ?? 0);

              return (
                <button
                  key={occId}
                  type="button"
                  role="listitem"
                  aria-pressed={isSelected}
                  data-label="desk-session-row"
                  onClick={() => onSelectSession?.(session)}
                  className={`flex w-full min-w-0 flex-col gap-1 px-3 py-2 text-start transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                    isSelected
                      ? "bg-md-primary-container/60 hover:bg-md-primary-container/75"
                      : "bg-md-surface-lowest hover:bg-md-surface-low"
                  }`}
                >
                  <div className="flex w-full min-w-0 items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="truncate text-xs font-medium text-foreground">
                        {titleText}
                      </span>
                      {levelTag ? (
                        <span className="max-w-[38%] shrink-0 truncate rounded-full border border-md-outline-variant bg-md-surface-container px-1.5 py-0.5 text-[10px] font-medium text-muted">
                          {levelTag}
                        </span>
                      ) : null}
                    </div>

                    <span className="font-mono-num shrink-0 text-[11px] font-medium whitespace-nowrap text-foreground">
                      {timeSlot}
                    </span>
                  </div>

                  <div className="flex w-full min-w-0 items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate text-[11px] text-muted">
                      {[session.teacher_name || "—", session.classroom].filter(Boolean).join(" / ")}
                    </span>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {isSelected ? (
                        <span
                          data-label="desk-session-auto-ready"
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-emerald-700 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          <span>{t("deskAutoAttendanceReady")}</span>
                        </span>
                      ) : null}
                      <span className="font-mono-num inline-flex items-center rounded-full border border-md-outline-variant bg-md-surface-container px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-muted">
                        {presentCount}/{enrolledCount}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default DeskDaySessionsCard;
