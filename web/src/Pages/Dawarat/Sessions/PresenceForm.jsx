import { lazy, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import { fetchAllDawaratSessions, createDawaratPresence } from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import {
  ActionButton,
  CalendarSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";

const FullCalendar = lazy(() => import("@fullcalendar/react"));

function calculateDuration(start, end) {
  const durationMs = new Date(end) - new Date(start);
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs / (1000 * 60)) % 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

const CLASSROOM_COLORS = {
  A1: "#104e84",
  A2: "#1631c4",
  S1: "#0f5bdd",
  S2: "#1290d4",
  CC: "#1ec3c0",
  OPTIONAL: "#64748b",
};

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

export function PresenceForm({ presences = [], setIds, ids = [] }) {
  const { t, i18n } = useTranslation();
  const calendarRef = useRef();
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  const isCreatingRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadSessions = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchAllDawaratSessions();
      if (requestId !== requestIdRef.current) return;
      const mapped = (data ?? []).map((option) => {
        const exceptions = Array.isArray(option.exceptions) ? option.exceptions : [];
        return {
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
          ]
            .filter(Boolean)
            .join(" "),
          extendedProps: {
            session: { ...option },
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
      });
      setSessions(mapped);
    } catch (err) {
      if (requestId === requestIdRef.current) {
        setError(translateApiMessage(extractApiErrors(err).message));
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSessions();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadSessions]);

  const handleEventClick = async (eventInfo) => {
    if (isCreatingRef.current) return;
    const event = eventInfo.event;
    const confirmed = await confirmAction({
      title: t("createPresenceSheetConfirmTitle"),
      text: t("createPresenceSheetConfirmText", { session: event.title || t("thisSession") }),
      confirmText: t("yesCreateIt"),
      cancelText: t("cancel"),
      icon: "question",
      confirmButtonColor: "#2563eb",
    });
    if (!confirmed) return;

    isCreatingRef.current = true;
    setIsPending(true);
    try {
      const presence = await createDawaratPresence({
        session_id: event.extendedProps.session.id,
        group_id: event.extendedProps.session.group_id,
        starts_at: event.startStr,
        ends_at: event.endStr,
      });
      if (presence?.id && !presences.some((item) => item.id === presence.id) && !ids.includes(presence.id)) {
        setIds?.([...ids, presence.id]);
      }
      notifySuccess(t("presenceSheetCreated"));
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      isCreatingRef.current = false;
      setIsPending(false);
    }
  };

  return (
    <SafeBoundary
      variant="section"
      title={t("unableToLoadAttendanceCalendar")}
      fallback={<CalendarSkeleton />}
      onReset={loadSessions}
    >
      <div className="flex w-full flex-col gap-4">
        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={loadSessions}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}
        {isLoading ? (
          <CalendarSkeleton />
        ) : (
          <div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-3">
            <FullCalendar
              locales={[frLocale, arLocale]}
              locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
              viewClassNames="bg-md-surface-lowest"
              schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
              ref={calendarRef}
              aspectRatio={1}
              navLinks={true}
              plugins={[listPlugin, timeGridPlugin, rrulePlugin]}
              slotDuration="00:30:00"
              slotMinTime="06:00:00"
              slotMaxTime="22:00:00"
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: "timeGrid,timeGridWeek,listWeek",
              }}
              eventClassNames={isPending ? "pointer-events-none opacity-60" : "hover:cursor-pointer"}
              initialView="timeGridWeek"
              eventContent={renderEventContent}
              titleFormat={{ weekday: "long" }}
              dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
              events={sessions}
              resourceAreaWidth="10%"
              contentHeight="auto"
              allDaySlot={false}
              height="80vh"
              timeZone="UTC"
              buttonText={{
                today: t("calendarToday"),
                week: t("calendarWeek"),
                timeGrid: t("calendarDay"),
                list: t("calendarWeekList"),
              }}
              eventClick={handleEventClick}
            />
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
