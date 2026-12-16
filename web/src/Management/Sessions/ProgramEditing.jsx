import { lazy, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import adaptivePlugin from "@fullcalendar/adaptive";
import listPlugin from "@fullcalendar/list";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";
import scrollgridPlugin from "@fullcalendar/scrollgrid";
import { niroAlert } from "@/Components/Feedback/feedbackStore.js";
import { SessionForm } from "./SessionForm";
import { Dialog } from "@/Components/UI/Dialog";
import {
  ActionButton,
  CalendarSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { useSessions, useSessionActions } from "@/hooks/useSessions.js";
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

export function ProgramEditing({ defaultGroup }) {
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
      rawSessions
        .filter(
          (option) =>
            !(
              option.repeating === "once" &&
              Array.isArray(option.exceptions) &&
              option.exceptions.length > 0
            ),
        )
        .map((option) => {
        const exceptions = Array.isArray(option.exceptions) ? option.exceptions : [];
        const typeKey = option.group?.type
          ? GROUP_TYPE_KEYS[String(option.group.type).trim().toLowerCase()]
          : null;
        const eduKey = option.group?.level?.education
          ? EDUCATION_KEYS[String(option.group.level.education).trim().toLowerCase()]
          : null;
        const specKey = option.group?.level?.specialty
          ? SPECIALTY_KEYS[String(option.group.level.specialty).trim().toLowerCase()]
          : null;
        const typeLabel = typeKey ? t(typeKey) : option.group?.type;
        return {
          resourceId: option.classroom,
          title: [
            option.group?.teacher?.user?.firstname,
            option.group?.module,
            typeLabel,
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
                typeLabel,
                eduKey ? t(eduKey) : option.group?.level?.education,
                option.group?.level?.year ? t("levelYearNum", { number: option.group.level.year }) : null,
                specKey ? t(specKey) : option.group?.level?.specialty,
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
    [rawSessions, t],
  );

  const handleEventClick = async (eventInfo) => {
    if (mutatingRef.current) return;
    const event = eventInfo.event;
    const isOneTime = event.extendedProps.session?.repeating === "once";
    const result = await niroAlert.fire({
      title: t("areYouSure"),
      text: t("sessionDeleteRecurringText"),
      icon: "warning",
      confirmButtonColor: "#d33",
      denyButtonColor: "#3085d6",
      confirmButtonText: t("delete"),
      denyButtonText: t("sessionDeleteThis"),
      showDenyButton: !isOneTime,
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
      } else if (res.data) {
        info.event.setExtendedProp("session", {
          ...info.event.extendedProps.session,
          ...res.data,
        });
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
      const nextClassroom = info.newResource
        ? info.newResource.id
        : info.event.extendedProps.session.classroom;
      const res = await updateSession(info.event.extendedProps.session.id, {
        classroom: nextClassroom,
        starts_at: info.event.startStr,
        ends_at: info.event.endStr,
      });
      if (!res?.success) {
        info.revert();
      } else {
        info.event.setExtendedProp("session", {
          ...info.event.extendedProps.session,
          ...(res.data ?? {}),
          classroom: nextClassroom,
        });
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
      title={t("sessionEditorLoadError")}
      fallback={<CalendarSkeleton />}
      onReset={refresh}
    >
      <Dialog
        open={form}
        onClose={() => setForm(false)}
        dataLabel="session-form-dialog"
        title={t("sessionAddTitle")}
        subtitle={classroom ? t("classroomLabel", { classroom }) : undefined}
        closeLabel={t("close")}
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
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            data-label="schedule-session-btn"
            onClick={() => {
              setClassroom("A1");
              setSelectedInfo(null);
              setForm(true);
            }}
          >
            <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
            <span>{t("scheduleSessionBtn", { defaultValue: "Schedule Session" })}</span>
          </ActionButton>
        </div>
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={refresh}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}
        <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
          {isLoading ? (
            <CalendarSkeleton />
          ) : (
            <FullCalendar
              locales={[frLocale, arLocale]}
              locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
              direction={i18n.dir()}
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
              resourceAreaHeaderContent={t("classrooms")}
              events={sessions}
              timeZone="UTC"
              eventContent={renderEventContent}
              buttonText={{
                today: t("calendarToday"),
                resourceTimeGridWeek: t("calendarWeek"),
                listWeek: t("calendarList"),
                resourceTimeline: t("calendarDay"),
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
