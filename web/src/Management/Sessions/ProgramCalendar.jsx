import { lazy, useMemo, useRef } from "react";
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

const FullCalendar = lazy(() => import("@fullcalendar/react"));

function calculateDuration(start, end) {
  const durationMs = new Date(end) - new Date(start);
  const h = Math.floor(durationMs / (1000 * 60 * 60));
  const m = Math.floor((durationMs / (1000 * 60)) % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const resources = [
  { id: "A1", title: "A1", eventColor: "#104e84" },
  { id: "A2", title: "A2", eventColor: "#1631c4" },
  { id: "S1", title: "S1", eventColor: "#0f5bdd" },
  { id: "S2", title: "S2", eventColor: "#1290d4" },
  { id: "CC", title: "CC", eventColor: "#1ec3c0" },
  { id: "OPTIONAL", title: "OPTIONAL", eventColor: "#64748b" },
];

export function ProgramCalendar() {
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
        const label = [
          option.group?.teacher?.user?.firstname,
          option.group?.module,
          option.group?.type,
          option.group?.level?.education,
          option.group?.level?.year,
          option.group?.level?.specialty,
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
    [rawSessions],
  );

  return (
    <SafeBoundary
      variant="section"
      title="Unable to load schedule"
      fallback={<CalendarSkeleton />}
      onReset={reload}
    >
      <div className="flex w-full flex-col gap-4">
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        )}
        {isLoading ? (
          <CalendarSkeleton />
        ) : (
          <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
            <FullCalendar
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
              resourceAreaHeaderContent="Classrooms"
              events={sessions}
              resourceAreaWidth="130px"
              contentHeight="auto"
              allDaySlot={false}
              height="80vh"
              timeZone="UTC"
              buttonText={{
                today: "Today",
                week: "Week",
                resourceTimeline: "Day",
                list: "Week List",
                resourceTimeGrid: "Time Line",
                timeLineWeek: "Week Time Line",
              }}
            />
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
