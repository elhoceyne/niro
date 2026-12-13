import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import adaptivePlugin from "@fullcalendar/adaptive";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import interactionPlugin from "@fullcalendar/interaction";
import { fetchDawaratSessions } from "@/services/dawarat.js";
import { extractApiErrors } from "@/config/axios.js";
import { CalendarSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";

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
	OPTIONAL: "#b3b3b3",
};

const resources = [
	{ id: "A1", title: "A1", eventColor: "#104e84" },
	{ id: "A2", title: "A2", eventColor: "#1631c4" },
	{ id: "S1", title: "S1", eventColor: "#0f5bdd" },
	{ id: "S2", title: "S2", eventColor: "#1290d4" },
	{ id: "CC", title: "CC", eventColor: "#1ec3c0" },
	{ id: "OPTIONAL", title: "OPTIONAL", eventColor: "#b3b3b3" },
];

export function DawaratSessions({ dawarat }) {
	const calendarRef = useRef();
	const [sessions, setSessions] = useState([]);
	const [isLoading, setIsLoading] = useState(Boolean(dawarat?.id));
	const [error, setError] = useState("");

	useEffect(() => {
		if (!dawarat?.id) {
			setIsLoading(false);
			return;
		}
		let cancelled = false;
		setIsLoading(true);
		setError("");
		fetchDawaratSessions(dawarat.id)
			.then((data) => {
				if (cancelled) return;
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
	}, [dawarat?.id]);

	const renderEventContent = (eventInfo) => (
		<div className="flex p-2 flex-col overflow-auto transition-all ease-linear duration-200">
			<b>{eventInfo.timeText}</b>
			<i>{eventInfo.event.title}</i>
		</div>
	);

	return (
		<div className="w-full flex gap-4 flex-col">
			<FormErrorBanner message={error} />
			{isLoading ? (
				<CalendarSkeleton />
			) : (
				<SafeBoundary variant="section" title="Calendar error" fallback={<CalendarSkeleton />}>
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
						eventContent={renderEventContent}
						initialView="timeGridWeek"
						resources={resources}
						events={sessions}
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
				</SafeBoundary>
			)}
		</div>
	);
}
