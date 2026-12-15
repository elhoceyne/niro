import { lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import { fetchAllDawaratSessions } from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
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

function renderEventContent(eventInfo) {
	return (
		<div className="flex h-[inherit] flex-col gap-0.5 overflow-auto p-1.5 transition-colors duration-200 ease-linear">
			<span className="font-mono-num text-xs font-semibold leading-tight">
				{eventInfo.timeText}
			</span>
			<span className="text-xs leading-snug opacity-95">
				{eventInfo.event.title}
			</span>
		</div>
	);
}

export function ProgramCalendar() {
	const { t, i18n } = useTranslation();
	const calendarRef = useRef();
	const requestIdRef = useRef(0);
	const [rawSessions, setRawSessions] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");

	const loadSessions = useCallback(async () => {
		const requestId = ++requestIdRef.current;
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchAllDawaratSessions();
			if (requestId !== requestIdRef.current) return;
			setRawSessions(Array.isArray(data) ? data : []);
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
				const exdate = option.repeating === "once" ? [] : exceptions.map((e) => e.date);
				const rrule =
					option.repeating === "once"
						? null
						: { freq: option.repeating, dtstart: `${option.starts_at}Z` };

				return {
					resourceId: option.classroom,
					title: label,
					extendedProps: {
						session: { ...option, label },
						exdate,
						rrule,
					},
					duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
					start: new Date(`${option.starts_at}Z`),
					end: new Date(`${option.ends_at}Z`),
					rrule,
					exdate,
				};
			}),
		[rawSessions],
	);

	return (
		<SafeBoundary
			variant="section"
			title={t("unableToLoadSchedule")}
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
						<ActionButton type="button" variant="secondary" size="sm" onClick={loadSessions}>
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
							eventMaxStack={1}
							viewClassNames="bg-md-surface-lowest"
							schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
							ref={calendarRef}
							aspectRatio={1}
							navLinks={true}
							navLinkDayClick="timeGrid"
							plugins={[listPlugin, timeGridPlugin, rrulePlugin]}
							slotDuration="00:30:00"
							slotMinTime="06:00:00"
							slotMaxTime="22:00:00"
							headerToolbar={{
								left: "prev,next today",
								center: "title",
								right: "timeGrid,timeGridWeek,listWeek",
							}}
							eventContent={renderEventContent}
							titleFormat={{ weekday: "long" }}
							dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
							initialView="timeGridWeek"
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
						/>
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
