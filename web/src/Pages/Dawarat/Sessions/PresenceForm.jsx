import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import { toast } from "react-toastify";
import { fetchAllDawaratSessions, createDawaratPresence } from "@/services/sessions.js";

function calculateDuration(start, end) {
	const durationMs = new Date(end) - new Date(start);
	const hours = Math.floor(durationMs / (1000 * 60 * 60));
	const minutes = Math.floor((durationMs / (1000 * 60)) % 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

const CLASSROOM_COLORS = {
	A1: "#104e84", A2: "#1631c4", S1: "#0f5bdd", S2: "#1290d4", CC: "#1ec3c0", OPTIONAL: "#b3b3b3",
};

function renderEventContent(eventInfo) {
	return (
		<div className="flex flex-col p-2 h-[inherit] overflow-auto transition-all ease-linear duration-200">
			<b>{eventInfo.timeText}</b>
			<i>{eventInfo.event.title}</i>
		</div>
	);
}

export function PresenceForm({ presences, setIds, ids }) {
	const calendarRef = useRef();
	const [sessions, setSessions] = useState([]);
	const [allSessions, setAllSessions] = useState([]);
	const [search, setSearch] = useState("");

	useEffect(() => {
		fetchAllDawaratSessions().then((data) => {
			const mapped = data.map((option) => ({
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
			setAllSessions(mapped);
			setSessions(mapped);
		}).catch(() => {});
	}, []);

	useEffect(() => {
		if (!search) {
			setSessions(allSessions);
			return;
		}
		setSessions(allSessions.filter((item) =>
			item.title.toLowerCase().includes(search.toLowerCase())
		));
	}, [search, allSessions]);

	const handleEventClick = (eventInfo) => {
		const event = eventInfo.event;
		createDawaratPresence({
			session_id: event.extendedProps.session.id,
			group_id: event.extendedProps.session.group_id,
			starts_at: event.startStr,
			ends_at: event.endStr,
		}).then((presence) => {
			if (!presences.some((item) => item.id === presence.id)) {
				setIds([...ids, presence.id]);
			}
			toast.success("Presence Sheet Created", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
		}).catch(() => {});
	};

	return (
		<div className="p-4">
			<div className="w-full flex gap-4 flex-col">
				<FullCalendar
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
					eventClassNames="hover:cursor-pointer"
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
					buttonText={{ today: "Today", week: "Week", timeGrid: "Day", list: "Week List" }}
					eventClick={handleEventClick}
				/>
			</div>
		</div>
	);
}
