import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FullCalendar from "@fullcalendar/react";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import adaptivePlugin from "@fullcalendar/adaptive";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import interactionPlugin from "@fullcalendar/interaction";
import { fetchDawaratSessions } from "@/services/dawarat.js";
import { extractApiErrors } from "@/config/axios.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { ActionButton, CalendarSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";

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
	S2: "#0284c7",
	CC: "#0f766e",
	OPTIONAL: "#475569",
};

const RESOURCES = Object.entries(CLASSROOM_COLORS).map(([id, eventColor]) => ({
	id,
	title: id,
	eventColor,
}));

export function DawaratSessions({ dawarat }) {
	const { t, i18n } = useTranslation();
	const calendarRef = useRef();
	const requestIdRef = useRef(0);
	const [sessions, setSessions] = useState([]);
	const [isLoading, setIsLoading] = useState(Boolean(dawarat?.id));
	const [error, setError] = useState("");

	const loadSessions = useCallback(async () => {
		const requestId = ++requestIdRef.current;
		if (!dawarat?.id) {
			setSessions([]);
			setIsLoading(false);
			setError("");
			return;
		}
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchDawaratSessions(dawarat.id);
			if (requestId !== requestIdRef.current) return;
			setSessions(
				(data ?? []).map((option) => ({
					backgroundColor: CLASSROOM_COLORS[option.classroom] ?? "",
					borderColor: "white",
					resourceId: option.classroom,
					title: `${option.group?.teacher?.user?.firstname ?? ""} ${option.group?.module ?? ""}`.trim(),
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
						exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
						rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
					},
					duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
					start: new Date(`${option.starts_at}Z`),
					end: new Date(`${option.ends_at}Z`),
					rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
					exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
				}))
			);
		} catch (err) {
			if (requestId === requestIdRef.current) {
				setError(translateApiMessage(extractApiErrors(err).message));
			}
		} finally {
			if (requestId === requestIdRef.current) {
				setIsLoading(false);
			}
		}
	}, [dawarat?.id]);

	useEffect(() => {
		loadSessions();
		return () => {
			requestIdRef.current += 1;
		};
	}, [loadSessions]);

	const renderEventContent = (eventInfo) => (
		<div className="flex flex-col overflow-hidden px-1.5 py-1 text-xs leading-tight text-white">
			<b className="font-mono-num truncate">{eventInfo.timeText}</b>
			<i className="truncate not-italic opacity-95">{eventInfo.event.title}</i>
		</div>
	);

	return (
		<SafeBoundary
			variant="section"
			title={t("unableToDisplayDawaratSessions")}
			fallback={<CalendarSkeleton />}
			onReset={loadSessions}
		>
			<div className="flex w-full flex-col gap-4">
				{error ? (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
						<FormErrorBanner
							message={error}
							className="flex-1 border-0 bg-transparent p-0"
						/>
						<ActionButton variant="secondary" size="sm" onClick={loadSessions}>
							{t("commonRetry")}
						</ActionButton>
					</div>
				) : null}
				{isLoading ? (
					<CalendarSkeleton />
				) : (
					<div className="w-full max-w-full overflow-x-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-3">
						<FullCalendar
							locales={[frLocale, arLocale]}
							locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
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
							views={{
								timeLineWeek: {
									type: "resourceTimelineWeek",
									slotDuration: { days: 1 },
									slotLabelFormat: [{ weekday: "long" }],
								},
							}}
							eventContent={renderEventContent}
							initialView="timeGridWeek"
							resources={RESOURCES}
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
