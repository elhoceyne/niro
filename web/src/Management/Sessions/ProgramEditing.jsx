import { lazy, useMemo, useRef, useState } from "react";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import adaptivePlugin from "@fullcalendar/adaptive";
import listPlugin from "@fullcalendar/list";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";
import scrollgridPlugin from "@fullcalendar/scrollgrid";
import Swal from "sweetalert2";
import { SessionForm } from "./SessionForm";
import { Dialog } from "@/Components/UI/Dialog";
import {
  ActionButton,
  CalendarSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { useSessions, useSessionActions } from "@/hooks/useSessions.js";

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

export function ProgramEditing({ defaultGroup }) {
  function renderEventContent(eventInfo) {
    return (
      <div className="flex h-fit flex-row items-baseline gap-1.5 overflow-y-auto p-2 transition-colors duration-200 ease-linear">
        <span className="font-mono-num text-xs font-semibold">
          {eventInfo.timeText}
        </span>
        <span className="text-xs opacity-95">
          {eventInfo.event.extendedProps.session.label}
        </span>
      </div>
    );
  }

  const calendarRef = useRef();
  const mutatingRef = useRef(false);

  const [classroom, setClassroom] = useState("");
  const [selectedInfo, setSelectedInfo] = useState("");
  const [form, setForm] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const { sessions: rawSessions, isLoading, error, refresh } = useSessions();
  const { updateSession, deleteSession, addException } = useSessionActions(refresh);

  const sessions = useMemo(
    () =>
      rawSessions.map((option) => {
        const exceptions = Array.isArray(option.exceptions) ? option.exceptions : [];
        return {
          resourceId: option.classroom,
          title: [
            option.group?.teacher?.user?.firstname,
            option.group?.module,
            option.group?.type,
          ]
            .filter(Boolean)
            .join(" "),
          duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
          start: new Date(`${option.starts_at}Z`),
          end: new Date(`${option.ends_at}Z`),
          borderColor: "white",
          exdate: option.repeating === "once" ? [] : exceptions.map((e) => e.date),
          rrule:
            option.repeating === "once"
              ? null
              : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
          extendedProps: {
            session: {
              ...option,
              label: [
                option.group?.teacher?.user?.firstname,
                option.group?.module,
                option.group?.type,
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
        };
      }),
    [rawSessions],
  );

  const handleEventClick = async (eventInfo) => {
    if (mutatingRef.current) return;
    const event = eventInfo.event;
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "This will remove the event and all its recurring events.",
      icon: "warning",
      confirmButtonColor: "#d33",
      denyButtonColor: "#3085d6",
      confirmButtonText: "Delete",
      denyButtonText: "Delete this",
      showDenyButton: true,
      showCloseButton: true,
    });

    if (mutatingRef.current) return;

    if (result.isConfirmed) {
      mutatingRef.current = true;
      setIsMutating(true);
      try {
        const res = await deleteSession(event.extendedProps.session.id);
        if (res?.success) {
          event.remove();
        }
      } finally {
        mutatingRef.current = false;
        setIsMutating(false);
      }
    } else if (result.isDenied) {
      mutatingRef.current = true;
      setIsMutating(true);
      try {
        const res = await addException(event.extendedProps.session.id, event.startStr);
        if (res?.success) {
          calendarRef.current?.getApi()?.addEvent({
            resourceId: event.resourceId,
            title: event.title,
            start: event.startStr,
            end: event.endStr,
            allDay: event.allDay,
            rrule: event.extendedProps.rrule,
            duration: calculateDuration(event.startStr, event.endStr),
            exdate: [...event.extendedProps.exdate, event.startStr],
            extendedProps: {
              session: event.extendedProps.session,
              rrule: event.extendedProps.rrule,
              exdate: [...event.extendedProps.exdate, event.startStr],
            },
          });
          event.remove();
        }
      } finally {
        mutatingRef.current = false;
        setIsMutating(false);
      }
    }
  };

  const handleEventResize = async (info) => {
    if (mutatingRef.current) {
      info.revert();
      return;
    }
    mutatingRef.current = true;
    setIsMutating(true);
    try {
      const res = await updateSession(info.event.extendedProps.session.id, {
        classroom: info.event.extendedProps.session.classroom,
        starts_at: info.event.startStr,
        ends_at: info.event.endStr,
      });
      if (!res?.success) {
        info.revert();
      }
    } catch {
      info.revert();
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const handleEventDrop = async (info) => {
    if (mutatingRef.current) {
      info.revert();
      return;
    }
    mutatingRef.current = true;
    setIsMutating(true);
    try {
      const res = await updateSession(info.event.extendedProps.session.id, {
        classroom: info.newResource
          ? info.newResource.id
          : info.event.extendedProps.session.classroom,
        starts_at: info.event.startStr,
        ends_at: info.event.endStr,
      });
      if (!res?.success) {
        info.revert();
      }
    } catch {
      info.revert();
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const handleDateSelect = (selectInfo) => {
    if (mutatingRef.current) return;
    setClassroom(selectInfo.resource.id);
    setSelectedInfo(selectInfo);
    setForm(true);
  };

  return (
    <SafeBoundary
      variant="section"
      title="Unable to load session editor"
      fallback={<CalendarSkeleton />}
      onReset={refresh}
    >
      <Dialog
        open={form}
        onClose={() => setForm(false)}
        title="Add Session"
        subtitle={classroom ? `Classroom ${classroom}` : undefined}
        size="md"
      >
        <SessionForm
          setForm={setForm}
          defaultGroup={defaultGroup}
          selectedInfo={selectedInfo}
          classroom={classroom}
          getSessions={refresh}
        />
      </Dialog>
      <div className="flex w-full flex-col gap-4">
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={refresh}>
              Retry
            </ActionButton>
          </div>
        )}
        <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
          {isLoading ? (
            <CalendarSkeleton />
          ) : (
            <FullCalendar
              contentHeight="auto"
              viewClassNames="bg-md-surface-lowest"
              navLinks={true}
              stickyFooterScrollbar={true}
              resourceAreaWidth="10%"
              navLinkDayClick="resourceTimeline"
              titleFormat={{ weekday: "long" }}
              datesAboveResources={true}
              dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
              dayMinWidth={220}
              selectable={!isMutating}
              editable={!isMutating}
              allDaySlot={false}
              schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
              ref={calendarRef}
              plugins={[
                adaptivePlugin,
                resourceTimelinePlugin,
                scrollgridPlugin,
                resourceTimeGridPlugin,
                interactionPlugin,
                listPlugin,
                rrulePlugin,
              ]}
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: "resourceTimeline,resourceTimeWeek,listWeek",
              }}
              views={{
                resourceTimeWeek: { type: "resourceTimeGridWeek", slotDuration: "00:15:00" },
              }}
              initialView="resourceTimeline"
              slotDuration="00:30:00"
              slotMinTime="06:00:00"
              slotMaxTime="22:00:00"
              resources={resources}
              resourceAreaHeaderContent="Classrooms"
              events={sessions}
              timeZone="UTC"
              eventContent={renderEventContent}
              buttonText={{
                today: "Today",
                resourceTimeGridWeek: "Week",
                listWeek: "List",
                resourceTimeline: "Day",
              }}
              select={handleDateSelect}
              eventClick={handleEventClick}
              eventResize={handleEventResize}
              eventDrop={handleEventDrop}
              eventOverlap={false}
              selectOverlap={false}
              aspectRatio={1}
            />
          )}
        </div>
      </div>
    </SafeBoundary>
  );
}
