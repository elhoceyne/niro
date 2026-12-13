import { lazy, useMemo, useRef } from "react";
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

const FullCalendar = lazy(() => import("@fullcalendar/react"));

const CLASSROOM_COLORS = {
  A1: "#104e84", A2: "#1631c4", S1: "#0f5bdd",
  S2: "#1290d4", CC: "#1ec3c0", OPTIONAL: "#b3b3b3",
};

const RESOURCES = Object.entries(CLASSROOM_COLORS).map(([id, eventColor]) => ({
  id, title: id, eventColor,
}));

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
  const calendarRef = useRef();
  const rawSessions = useGroupSessions(group?.id);
  const events = useMemo(() => rawSessions.map(toCalendarEvent), [rawSessions]);

  return (
    <SafeBoundary
      variant="section"
      title="Unable to display group sessions"
      fallback={<CalendarSkeleton />}
      onReset={rawSessions.reload}
    >
      <div className="w-full flex gap-4 flex-col">
        {rawSessions.error && (
          <div className="flex flex-col gap-2">
            <FormErrorBanner message={rawSessions.error} />
            <div>
              <ActionButton variant="secondary" onClick={rawSessions.reload}>
                Retry
              </ActionButton>
            </div>
          </div>
        )}
        {rawSessions.isLoading ? (
          <CalendarSkeleton />
        ) : (
          <FullCalendar
            viewClassNames="bg-canvas"
            navLinks={true}
            navLinkDayClick="resourceTimeline"
            titleFormat={{ weekday: "long" }}
            dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
            schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
            resourceAreaHeaderContent="Classrooms"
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
              <div className="flex p-2 flex-col overflow-auto transition-all ease-linear duration-200">
                <b>{info.timeText}</b>
                <i>{info.event.title}</i>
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
            resources={RESOURCES}
            events={events}
            resourceAreaWidth="10%"
            contentHeight="auto"
            allDaySlot={false}
            height="80vh"
            timeZone="UTC"
            buttonText={{
              today: "Today",
              week: "Week",
              resourceTimeline: "Day",
              list: "List",
              resourceTimeGrid: "Time Line",
              timeLineWeek: "Week Time Line",
            }}
          />
        )}
      </div>
    </SafeBoundary>
  );
}


