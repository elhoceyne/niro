import { useEffect, useRef } from "react";
import { useAtom } from "jotai";
import { groupsPresenceSheetsAtom } from "@/atoms.js";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import { useSessions, useCreatePresenceSheet } from "@/hooks/useSessions.js";

function renderEventContent(eventInfo) {
  return (
    <div className="flex p-2 flex-col h-[inherit] overflow-auto transition-all ease-linear duration-200">
      <b>{eventInfo.timeText}</b>
      <i>{eventInfo.event.title}</i>
    </div>
  );
}

function calculateDuration(start, end) {
  const durationMs = new Date(end) - new Date(start);
  const h = Math.floor(durationMs / (1000 * 60 * 60));
  const m = Math.floor((durationMs / (1000 * 60)) % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const CLASSROOM_COLORS = {
  A1: "#104e84", A2: "#1631c4", S1: "#0f5bdd",
  S2: "#1290d4", CC: "#1ec3c0", OPTIONAL: "#b3b3b3",
};

const resources = Object.entries(CLASSROOM_COLORS).map(([id, eventColor]) => ({
  id, title: id, eventColor,
}));

export function PresenceForm({ presences, setIds, ids }) {
  const calendarRef = useRef();
  const [, setGlobalIds] = useAtom(groupsPresenceSheetsAtom);

  const { sessions: rawSessions } = useSessions();

  const { create } = useCreatePresenceSheet((presence) => {
    if (!presences.some((item) => item.id === presence.id)) {
      const next = [...ids, presence.id];
      setIds(next);
      setGlobalIds(next);
    }
  });

  const sessions = rawSessions.map((option) => ({
    backgroundColor: CLASSROOM_COLORS[option.classroom] ?? "",
    borderColor: "white",
    resourceId: option.classroom,
    title: [
      option.group?.teacher?.user?.firstname,
      option.group?.module,
      option.group?.type,
      option.group?.level?.education,
      option.group?.level?.year,
      option.group?.level?.specialty,
    ].filter(Boolean).join(" "),
    extendedProps: {
      session: { ...option },
      exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
      rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
    },
    duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
    start: new Date(`${option.starts_at}Z`),
    end: new Date(`${option.ends_at}Z`),
    rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
    exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
  }));

  const createPresenceSheet = (eventInfo) => {
    const event = eventInfo.event;
    create({
      session_id: event.extendedProps.session.id,
      group_id: event.extendedProps.session.group_id,
      starts_at: event.startStr,
      ends_at: event.endStr,
    });
  };

  return (
    <div className="min-w-full p-4">
      <div className="w-full flex gap-4 flex-col">
        <FullCalendar
          schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
          ref={calendarRef}
          aspectRatio={1}
          navLinks={true}
          navLinkDayClick="resourceTimeline"
          plugins={[resourceTimelinePlugin, listPlugin, timeGridPlugin, resourceTimeGridPlugin, rrulePlugin]}
          slotDuration="00:30:00"
          slotMinTime="06:00:00"
          slotMaxTime="22:00:00"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "resourceTimeline,timeLineWeek,timeGridWeek,listDay",
          }}
          eventClassNames="hover:cursor-pointer"
          eventContent={renderEventContent}
          titleFormat={{ weekday: "long" }}
          dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
          initialView="timeGridWeek"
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
          resourceAreaWidth="10%"
          contentHeight="auto"
          allDaySlot={false}
          height="80vh"
          timeZone="UTC"
          buttonText={{
            today: "Today", week: "Week", resourceTimeline: "Day",
            list: "List", resourceTimeGrid: "Time Line", timeLineWeek: "Week Time Line",
          }}
          eventClick={createPresenceSheet}
        />
      </div>
    </div>
  );
}
