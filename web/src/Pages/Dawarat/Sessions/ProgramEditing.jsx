import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import adaptivePlugin from "@fullcalendar/adaptive";
import listPlugin from "@fullcalendar/list";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";
import scrollgridPlugin from "@fullcalendar/scrollgrid";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { SessionForm } from "./SessionForm.jsx";
import {
	fetchAllDawaratSessions,
	updateSession,
	deleteSession,
	createException,
} from "@/services/sessions.js";

function calculateDuration(start, end) {
	const durationMs = new Date(end) - new Date(start);
	const hours = Math.floor(durationMs / (1000 * 60 * 60));
	const minutes = Math.floor((durationMs / (1000 * 60)) % 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function renderEventContent(eventInfo) {
	const label = eventInfo.event.extendedProps.session.label;
	return (
		<div className="overflow-y-auto p-2 h-fit whitespace-break-spaces transition-all ease-linear duration-200">
			<b>{eventInfo.timeText}</b>&nbsp;
			<p>{label}</p>
		</div>
	);
}

export function ProgramEditing({ defaultGroup }) {
	const calendarRef = useRef();
	const [calendarApi, setCalendarApi] = useState();
	const [selectedInfo, setSelectedInfo] = useState("");
	const [form, setForm] = useState(false);
	const [sessions, setSessions] = useState([]);

	const getSessions = async () => {
		fetchAllDawaratSessions().then((data) => {
			setSessions(data.map((option) => ({
				title: [option.group?.teacher?.user?.firstname, option.group?.module, option.group?.type].filter(Boolean).join(" "),
				duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
				start: new Date(`${option.starts_at}Z`),
				end: new Date(`${option.ends_at}Z`),
				borderColor: "white",
				exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
				rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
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
						].filter(Boolean).join(" "),
					},
					exdate: option.repeating === "once" ? [] : option.exceptions.map((e) => e.date),
					rrule: option.repeating === "once" ? null : { freq: option.repeating, dtstart: `${option.starts_at}Z` },
				},
			})));
		}).catch(() => {});
	};

	useEffect(() => {
		setCalendarApi(calendarRef.current.getApi());
		getSessions();
	}, []);

	const handleEventClick = (eventInfo) => {
		const event = eventInfo.event;
		Swal.fire({
			title: "Are you sure?",
			text: "This will remove the event and all its recurring events.",
			icon: "warning",
			confirmButtonColor: "#d33",
			denyButtonColor: "#3085d6",
			confirmButtonText: "Delete",
			denyButtonText: "Delete this",
			showDenyButton: true,
			showCloseButton: true,
		}).then(async (result) => {
			if (result.isConfirmed) {
				event.remove();
				await deleteSession(event.extendedProps.session.id).catch(() => {});
				toast.success("Session Deleted", {
					position: "top-center", autoClose: 3000, hideProgressBar: true,
					closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
				});
			} else if (result.isDenied) {
				calendarApi.addEvent({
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
				await createException(event.extendedProps.session.id, { date: event.startStr }).catch(() => {});
				toast.success("Session Deleted", {
					position: "top-center", autoClose: 3000, hideProgressBar: true,
					closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
				});
			}
		});
	};

	const handleEventResize = async (info) => {
		await updateSession(info.event.extendedProps.session.id, {
			starts_at: info.event.startStr,
			ends_at: info.event.endStr,
		}).catch(() => {});
		toast.success("Session Updated", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
	};

	const handleEventDrop = async (info) => {
		await updateSession(info.event.extendedProps.session.id, {
			starts_at: info.event.startStr,
			ends_at: info.event.endStr,
		}).catch(() => {});
		toast.success("Session Updated", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
	};

	return (
		<>
			{form && (
				<FormModal hide={() => setForm(false)} title="Session Form">
					<SessionForm
						setForm={setForm}
						defaultGroup={defaultGroup}
						selectedInfo={selectedInfo}
						getSessions={getSessions}
					/>
				</FormModal>
			)}
			<div className="whitespace-nowrap min-w-fit overflow-auto gap-4 bg-white rounded-lg p-4">
				<FullCalendar
					contentHeight="auto"
					viewClassNames="bg-white"
					navLinks={true}
					stickyFooterScrollbar={true}
					resourceAreaWidth="10%"
					navLinkDayClick="resourceTimeline"
					titleFormat={{ weekday: "long" }}
					datesAboveResources={true}
					dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
					dayMinWidth={220}
					selectable={true}
					editable={true}
					allDaySlot={false}
					schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
					ref={calendarRef}
					plugins={[adaptivePlugin, resourceTimelinePlugin, scrollgridPlugin, resourceTimeGridPlugin, interactionPlugin, listPlugin, rrulePlugin]}
					headerToolbar={{
						left: "prev,next today",
						center: "title",
						right: "timeGrid,timeGridWeek,listWeek",
					}}
					initialView="timeGridWeek"
					slotDuration="00:30:00"
					slotMinTime="06:00:00"
					slotMaxTime="22:00:00"
					events={sessions}
					timeZone="UTC"
					eventContent={renderEventContent}
					buttonText={{ today: "Today", timeGrid: "Day", week: "Week", listWeek: "Week List" }}
					select={(info) => { setSelectedInfo(info); setForm(true); }}
					eventClick={handleEventClick}
					eventResize={handleEventResize}
					eventDrop={handleEventDrop}
					eventOverlap={false}
					selectOverlap={false}
					aspectRatio={1}
				/>
			</div>
		</>
	);
}
