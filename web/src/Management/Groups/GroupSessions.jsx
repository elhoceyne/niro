import { lazy, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import adaptivePlugin from "@fullcalendar/adaptive";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import interactionPlugin from "@fullcalendar/interaction";
import {
  ActionButton,
  CalendarSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { useGroupSessions } from "@/hooks/useGroups.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

const FullCalendar = lazy(() => import("@fullcalendar/react"));

const CLASSROOM_COLORS = {
  A1: "#104e84",
  A2: "#1631c4",
  S1: "#0f5bdd",
  S2: "#0284c7",
  CC: "#0f766e",
  OPTIONAL: "#475569",
};

function calculateDuration(start, end) {
  const ms = new Date(end) - new Date(start);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms / 60000) % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function toCalendarEvent(option) {
  const exceptions = Array.isArray(option.exceptions) ? option.exceptions : [];
  return {
    backgroundColor: CLASSROOM_COLORS[option.classroom] ?? "",
    borderColor: "white",
    resourceId: option.classroom,
    title: [option.group?.teacher?.user?.firstname, option.group?.module].filter(Boolean).join(" "),
    extendedProps: {
      session: {
        ...option,
        label: [
          option.group?.teacher_id,
          option.group_id,
          option.group?.level?.education,
          option.group?.level?.year,
          option.group?.level?.specialty,
        ]
          .filter(Boolean)
          .join(" "),
      },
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
}

export function GroupSessions({ group }) {
  const { t, i18n } = useTranslation();
  const calendarRef = useRef();
  const resources = useMemo(
    () =>
      Object.entries(CLASSROOM_COLORS).map(([id, eventColor]) => ({
        id,
        title: id === "OPTIONAL" ? t("classroomOptional") : id,
        eventColor,
      })),
    [t],
  );
  const rawSessions = useGroupSessions(group?.id);
  const events = useMemo(() => rawSessions.map(toCalendarEvent), [rawSessions]);

  return (
    <SafeBoundary
      variant="section"
      title={t("groupSessionsError")}
      fallback={<CalendarSkeleton />}
      onReset={rawSessions.reload}
    >
      <div className="flex w-full flex-col gap-4">
        {rawSessions.error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(rawSessions.error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={rawSessions.reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}
        {rawSessions.isLoading ? (
          <CalendarSkeleton />
        ) : (
          <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
            <FullCalendar
              locales={[frLocale, arLocale]}
              locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
              direction={i18n.dir()}
              viewClassNames="bg-md-surface-lowest"
              navLinks={true}
              navLinkDayClick="resourceTimeline"
              titleFormat={{ weekday: "long" }}
              dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
              schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
              resourceAreaHeaderContent={t("classrooms")}
              aspectRatio={1}
              ref={calendarRef}
              plugins={[
                resourceTimelinePlugin,
                listPlugin,
                timeGridPlugin,
                interactionPlugin,
                adaptivePlugin,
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
              eventContent={(info) => (
                <div className="flex flex-col overflow-hidden px-1.5 py-1 text-xs leading-tight text-white">
                  <b className="font-mono-num truncate">{info.timeText}</b>
                  <i className="truncate not-italic opacity-95">{info.event.title}</i>
                </div>
              )}
              initialView="timeLineWeek"
              views={{
                timeLineWeek: {
                  type: "resourceTimelineWeek",
                  slotDuration: { days: 1 },
                  slotLabelFormat: [{ weekday: "long" }],
                },
              }}
              resources={resources}
              events={events}
              resourceAreaWidth="130px"
              contentHeight="auto"
              allDaySlot={false}
              height="80vh"
              timeZone="UTC"
              buttonText={{
                today: t("calendarToday"),
                week: t("calendarWeek"),
                resourceTimeline: t("calendarDay"),
                list: t("calendarList"),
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


