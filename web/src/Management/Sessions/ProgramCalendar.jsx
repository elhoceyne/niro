import { lazy, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import {
  ActionButton,
  CalendarSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { useSessions } from "@/hooks/useSessions.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

const FullCalendar = lazy(() => import("@fullcalendar/react"));

function calculateDuration(start, end) {
  const durationMs = new Date(end) - new Date(start);
  const h = Math.floor(durationMs / (1000 * 60 * 60));
  const m = Math.floor((durationMs / (1000 * 60)) % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const CLASSROOM_COLORS = {
  A1: "#104e84",
  A2: "#1631c4",
  S1: "#0f5bdd",
  S2: "#1290d4",
  CC: "#1ec3c0",
  OPTIONAL: "#64748b",
};

const EDUCATION_KEYS = {
  preschool: "levelEduPreschool",
  "primary school": "levelEduPrimary",
  "middle school": "levelEduMiddle",
  "high school": "levelEduHigh",
  "higher education": "levelEduHigher",
};

const SPECIALTY_KEYS = {
  ccst: "levelSpecCcst",
  es: "levelSpecEs",
  ts: "levelSpecTs",
  mathematics: "levelSpecMath",
  ccl: "levelSpecCcl",
  literature: "levelSpecLit",
  languages: "levelSpecLang",
  philosophy: "levelSpecPhil",
};

const GROUP_TYPE_KEYS = {
  normal: "groupTypeNormal",
  special: "groupTypeSpecial",
  individual: "groupTypeIndividual",
  revision: "groupTypeRevision",
};

export function ProgramCalendar() {
  const { t, i18n } = useTranslation();

  const resources = useMemo(
    () =>
      Object.entries(CLASSROOM_COLORS).map(([id, eventColor]) => ({
        id,
        title: id === "OPTIONAL" ? t("classroomOptional") : id,
        eventColor,
      })),
    [t],
  );

  function renderEventContent(eventInfo) {
    return (
      <div className="flex h-[inherit] flex-col gap-0.5 overflow-auto p-2 transition-colors duration-200 ease-linear">
        <span className="font-mono-num text-xs font-semibold leading-tight">
          {eventInfo.timeText}
        </span>
        <span className="text-xs leading-snug opacity-95">
          {eventInfo.event.title}
        </span>
      </div>
    );
  }

  const calendarRef = useRef();

  const { sessions: rawSessions, isLoading, error, reload } = useSessions();

  const sessions = useMemo(
    () =>
      rawSessions.map((option) => {
        const typeKey = option.group?.type
          ? GROUP_TYPE_KEYS[String(option.group.type).trim().toLowerCase()]
          : null;
        const eduKey = option.group?.level?.education
          ? EDUCATION_KEYS[String(option.group.level.education).trim().toLowerCase()]
          : null;
        const specKey = option.group?.level?.specialty
          ? SPECIALTY_KEYS[String(option.group.level.specialty).trim().toLowerCase()]
          : null;
        const label = [
          option.group?.teacher?.user?.firstname,
          option.group?.module,
          typeKey ? t(typeKey) : option.group?.type,
          eduKey ? t(eduKey) : option.group?.level?.education,
          option.group?.level?.year ? t("levelYearNum", { number: option.group.level.year }) : null,
          specKey ? t(specKey) : option.group?.level?.specialty,
        ]
          .filter(Boolean)
          .join(" ");

        const exceptions = Array.isArray(option.exceptions) ? option.exceptions : [];

        return {
          resourceId: option.classroom,
          title: label,
          extendedProps: {
            session: { ...option, label },
            exdate: option.repeating === "once" ? [] : exceptions.map((e) => e.date),
            rrule:
              option.repeating === "once"
                ? null
                : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
          },
          duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
          start: new Date(`${option.starts_at}Z`),
          end: new Date(`${option.ends_at}Z`),
          rrule:
            option.repeating === "once"
              ? null
              : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
          exdate: option.repeating === "once" ? [] : exceptions.map((e) => e.date),
        };
      }),
    [rawSessions, t],
  );

  return (
    <SafeBoundary
      variant="section"
      title={t("scheduleLoadError")}
      fallback={<CalendarSkeleton />}
      onReset={reload}
    >
      <div className="flex w-full flex-col gap-4">
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}
        {isLoading ? (
          <CalendarSkeleton />
        ) : (
          <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
            <FullCalendar
              locales={[frLocale, arLocale]}
              locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
              direction={i18n.dir()}
              eventMaxStack={1}
              viewClassNames="bg-md-surface-lowest"
              schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
              ref={calendarRef}
              aspectRatio={1}
              navLinks={true}
              navLinkDayClick="resourceTimeline"
              plugins={[
                resourceTimelinePlugin,
                listPlugin,
                timeGridPlugin,
                resourceTimeGridPlugin,
                rrulePlugin,
              ]}
              slotDuration="00:30:00"
              slotMinTime="06:00:00"
              slotMaxTime="22:00:00"
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: "timeLineWeek,resourceTimeline,timeGridWeek,listWeek",
              }}
              eventContent={renderEventContent}
              titleFormat={{ weekday: "long" }}
              dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
              initialView="timeLineWeek"
              views={{
                timeLineWeek: {
                  type: "resourceTimelineWeek",
                  slotDuration: { days: 1 },
                  slotLabelFormat: [{ weekday: "long" }],
                },
              }}
              resources={resources}
              resourceAreaHeaderContent={t("classrooms")}
              events={sessions}
              resourceAreaWidth="130px"
              contentHeight="auto"
              allDaySlot={false}
              height="80vh"
              timeZone="UTC"
              buttonText={{
                today: t("calendarToday"),
                week: t("calendarWeek"),
                resourceTimeline: t("calendarDay"),
                list: t("calendarWeekList"),
                resourceTimeGrid: t("calendarTimeline"),
                timeLineWeek: t("calendarWeekTimeline"),
              }}
            />
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
