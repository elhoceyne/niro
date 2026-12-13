import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import { fetchAllDawaratSessions } from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { CalendarSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";

function calculateDuration(start, end) {
	const durationMs = new Date(end) - new Date(start);
	const hours = Math.floor(durationMs / (1000 * 60 * 60));
	const minutes = Math.floor((durationMs / (1000 * 60)) % 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function renderEventContent(eventInfo) {
	return (
		<div className="flex p-2 flex-col h-[inherit] overflow-auto transition-all ease-linear duration-200">
			<b>{eventInfo.timeText}</b>
			<i>{eventInfo.event.title}</i>
		</div>
	);
}

export function ProgramCalendar() {
	const calendarRef = useRef();
	const [sessions, setSessions] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		let cancelled = false;
		setIsLoading(true);
		setError("");
		fetchAllDawaratSessions()
			.then((data) => {
				if (cancelled) return;
				const mapped = (data ?? []).map((option) => {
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
					return {
						resourceId: option.classroom,
						title: label,
						extendedProps: {
							session: { ...option, label },
							exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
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
						exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
					};
				});
				setSessions(mapped);
			})
			.catch((err) => {
				if (!cancelled) setError(extractApiErrors(err).message);
			})
			.finally(() => {
				if (!cancelled) setIsLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, []);

	return (
		<div className="w-full flex gap-4 flex-col bg-canvas rounded-lg">
			<FormErrorBanner message={error} />
			{isLoading ? (
				<CalendarSkeleton />
			) : (
				<SafeBoundary variant="section" title="Calendar error" fallback={<CalendarSkeleton />}>
					<FullCalendar
						eventMaxStack={1}
						viewClassNames="bg-canvas"
						schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
						ref={calendarRef}
						aspectRatio={1}
						navLinks={true}
						navLinkDayClick="resourceTimeline"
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
						buttonText={{ today: "Today", week: "Week", timeGrid: "Day", list: "Week List" }}
					/>
				</SafeBoundary>
			)}
		</div>
	);
}
