import { useEffect, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import { fetchAllDawaratSessions } from "@/services/sessions.js";
import { fetchDawarats } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchTeachers } from "@/services/teachers.js";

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
	const [teachers, setTeachers] = useState([]);
	const [levelOption, setLevelOption] = useState("");
	const [teacherOption, setTeacherOption] = useState("");
	const [levels, setLevels] = useState([]);
	const [dawaratOption, setDawaratOption] = useState("");
	const [dawarats, setDawarats] = useState([]);
	const [allSessions, setAllSessions] = useState([]);
	const [sessions, setSessions] = useState([]);
	const [levelPage, setLevelPage] = useState(1);
	const [dawaratPage, setDawaratPage] = useState(1);
	const [teacherPage, setTeacherPage] = useState(1);
	const [lastTeacherPage, setLastTeacherPage] = useState(1);
	const [lastLevelPage, setLastLevelPage] = useState(1);
	const [lastDawaratPage, setLastDawaratPage] = useState(1);

	useEffect(() => {
		fetchAllDawaratSessions().then((data) => {
			const mapped = data.map((option) => {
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
			setAllSessions(mapped);
			setSessions(mapped);
		}).catch(() => {});

		fetchDawarats({ page: dawaratPage }).then((res) => {
			setDawarats((res.data ?? []).map((item) => ({ ...item, label: item.module ?? "" })));
			setLastDawaratPage(res.last_page ?? 1);
		}).catch(() => {});

		fetchLevels({ page: levelPage }).then((res) => {
			setLevels((res.data ?? []).map((item) => ({
				...item,
				label: `${item.education ?? ""} ${item.year ?? ""} ${item.specialty ?? ""}`.trim(),
			})));
			setLastLevelPage(res.last_page ?? 1);
		}).catch(() => {});

		fetchTeachers({ level: levelOption, page: teacherPage }).then((res) => {
			setTeachers((res.data ?? []).map((item) => ({ ...item, label: item.user.firstname })));
			setLastTeacherPage(res.last_page ?? 1);
		}).catch(() => {});
	}, [levelPage, dawaratPage, teacherPage]);

	useEffect(() => {
		setSessions(allSessions.filter((item) =>
			item.extendedProps.session.label.includes(levelOption) &&
			item.extendedProps.session.label.includes(dawaratOption) &&
			item.extendedProps.session.label.includes(teacherOption)
		));
	}, [levelOption, teacherOption, dawaratOption, allSessions]);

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
		</div>
	);
}
