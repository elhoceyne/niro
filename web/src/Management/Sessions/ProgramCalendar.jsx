import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import { useSessions, useGroupOptions } from "@/hooks/useSessions.js";
import { useLevelOptions, useTeacherOptions } from "@/hooks/useGroups.js";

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
  { id: "OPTIONAL", title: "OPTIONAL", eventColor: "#b3b3b3" },
];

export function ProgramCalendar() {
  function renderEventContent(eventInfo) {
    return (
      <div className="flex p-2 flex-col h-[inherit] overflow-auto transition-all ease-linear duration-200">
        <b>{eventInfo.timeText}</b>
        <i>{eventInfo.event.title}</i>
      </div>
    );
  }

  const calendarRef = useRef();

  const [levelOption, setLevelOption] = useState("");
  const [teacherOption, setTeacherOption] = useState("");
  const [groupOption, setGroupOption] = useState("");
  const [levelPage, setLevelPage] = useState(1);
  const [groupPage, setGroupPage] = useState(1);
  const [teacherPage, setTeacherPage] = useState(1);

  const { sessions: rawSessions } = useSessions();
  const { groups, lastPage: lastGroupPage } = useGroupOptions({ page: groupPage });
  const { levels, lastPage: lastLevelPage } = useLevelOptions({ page: levelPage });
  const { teachers, lastPage: lastTeacherPage } = useTeacherOptions({ page: teacherPage, level: levelOption });

  const allEvents = rawSessions.map((option) => {
    const label = [
      option.group?.teacher?.user?.firstname,
      option.group?.module,
      option.group?.type,
      option.group?.level?.education,
      option.group?.level?.year,
      option.group?.level?.specialty,
    ].filter(Boolean).join(" ");

    return {
      resourceId: option.classroom,
      title: label,
      extendedProps: {
        session: { ...option, label },
        exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
        rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
      },
      duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
      start: new Date(`${option.starts_at}Z`),
      end: new Date(`${option.ends_at}Z`),
      rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
      exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
    };
  });

  const sessions = allEvents.filter(
    (item) =>
      item.extendedProps.session.label.includes(levelOption) &&
      item.extendedProps.session.label.includes(groupOption) &&
      item.extendedProps.session.label.includes(teacherOption),
  );

  useEffect(() => {
    calendarRef.current?.getApi();
  }, []);

  return (
    <div className="w-full flex gap-4 flex-col bg-white rounded-lg p-4">
      <FullCalendar
        eventMaxStack={1}
        viewClassNames="bg-white"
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
        resourceAreaWidth="10%"
        contentHeight="auto"
        allDaySlot={false}
        height="80vh"
        timeZone="UTC"
        buttonText={{
          today: "Today", week: "Week", resourceTimeline: "Day",
          list: "Week List", resourceTimeGrid: "Time Line", timeLineWeek: "Week Time Line",
        }}
      />
    </div>
  );
}
