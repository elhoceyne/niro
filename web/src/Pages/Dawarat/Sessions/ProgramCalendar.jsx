import React, { useEffect, useRef, useState } from "react";
import axios from "@/config/axios.js";
import { useAtom } from "jotai";
import { urlAtom } from "@/atoms.js";
import { Link, useNavigate } from "react-router-dom";
import FullCalendar from "@fullcalendar/react";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import rrulePlugin from "@fullcalendar/rrule";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";

// components

function calculateDuration(start, end) {
	const startDate = new Date(start);
	const endDate = new Date(end);
	const durationMs = endDate - startDate;
	const durationHours = Math.floor(durationMs / (1000 * 60 * 60));
	const durationMinutes = Math.floor((durationMs / (1000 * 60)) % 60);

	return `${padZero(durationHours)}:${padZero(durationMinutes)}`;
}

function padZero(value) {
	return value.toString().padStart(2, "0");
}
export default function ProgramCalendar() {
	function renderEventContent(eventInfo) {
		return (
			<div className="flex p-2 flex-col h-[inherit] overflow-auto transition-all ease-linear duration-200 ">
				<b>{eventInfo.timeText}</b>
				<i>{eventInfo.event.title}</i>
			</div>
		);
	}

	const token = window.localStorage.getItem("token");
	const [url, setUrl] = useAtom(urlAtom);
	const navigate = useNavigate();
	const calendarRef = useRef();
	const [teachers, setTeachers] = useState([]);
	const [levelOption, setLevelOption] = useState("");
	const [teacherOption, setTeacherOption] = useState("");
	const [levels, setLevels] = useState([]);
	const [dawaratOption, setDawaratOption] = useState("");
	const [dawarats, setDawarats] = useState([]);
	const [sessions, setSessions] = useState([]);
	const [events, setEvents] = useState([]);
	const [calendarApi, setCalendarApi] = useState();
	const [levelPage, setLevelPage] = useState(1);
	const [dawaratPage, setDawaratPage] = useState(1);
	const [teacherPage, setTeacherPage] = useState(1);
	const [lastTeacherPage, setLastTeacherPage] = useState(1);
	const [lastLevelPage, setLastLevelPage] = useState(1);
	const [lastDawaratPage, setLastDawaratPage] = useState(1);
	const getSessions = () => {
		axios({
			// Endpoint to send files
			url: url + "/dawarat/sessions",
			method: "get",
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response.data;
				data = data.map((option) => {
					return {
						resourceId: option.classroom,
						title:
							(option.group?.teacher?.user?.firstname ?? "") +
							" " +
							(option.group?.module ?? "") +
							" " +
							(option.group?.type ?? "") +
							" " +
							(option.group?.level?.education ?? "") +
							" " +
							(option.group?.level?.year ?? "") +
							" " +
							(option.group?.level?.specialty ?? ""),
						extendedProps: {
							session: {
								...option,
								label:
									(option.group?.teacher?.user?.firstname ?? "") +
									" " +
									(option.group?.module ?? "") +
									" " +
									(option.group?.type ?? "") +
									" " +
									(option.group?.level?.education ?? "") +
									" " +
									(option.group?.level?.year ?? "") +
									" " +
									(option.group?.level?.specialty ?? ""),
							},
							exdate: option.repeating === "once" ? [] : option.exceptions.map((exception) => exception.date),
							rrule:
								option.repeating === "once"
									? null
									: {
											freq: option.repeating,
											dtstart: `${option.starts_at}Z`,
									  },
						},
						duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
						start: new Date(`${option.starts_at}Z`),
						end: new Date(`${option.ends_at}Z`),
						rrule:
							option.repeating === "once"
								? null
								: {
										freq: option.repeating,
										dtstart: `${option.starts_at}Z`,
								  },
						exdate: option.repeating === "once" ? [] : option.exceptions.map((exception) => exception.date),
					};
				});
				setSessions(data);
				setEvents(data);
			})
			.catch(() => {});
	};
	const getDawarats = () => {
		axios({
			// Endpoint to send files
			url: url + "/dawarat",
			method: "get",
			params: {
				page: dawaratPage,
			},
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return {
						...item,
						label:
							(item.group?.teacher?.user?.firstname ?? "") +
							" " +
							(item.group?.module ?? "") +
							" " +
							(item.group?.type ?? "") +
							" " +
							(item.group?.level?.education ?? "") +
							" " +
							(item.group?.level?.year ?? "") +
							" " +
							(item.group?.level?.specialty ?? ""),
					};
				});
				setDawarats(data);
				setLastDawaratPage(response?.data?.last_page);
			})
			.catch(() => {});
	};
	const getLevels = () => {
		axios({
			// Endpoint to send files
			url: url + "/levels",
			method: "get",
			params: {
				page: levelPage,
			},
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return { ...item, label: item.education ? item.education + " " : "" + item.year ? item.year + " " : "" + item.specialty ? item.specialty : "" };
				});
				setLevels(data);
				setLastLevelPage(response?.data?.last_page);
			})
			.catch(() => {});
	};
	const getTeachers = () => {
		axios({
			// Endpoint to send files
			url: url + "/teachers",
			method: "get",
			params: { level: levelOption, page: teacherPage },
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return { ...item, label: item.user.firstname };
				});
				setTeachers(data);
				setLastTeacherPage(response?.data?.last_page);
			})
			.catch(() => {});
	};

	useEffect(() => {
		setCalendarApi(calendarRef.current.getApi());

		getSessions();
		getDawarats();
		getLevels();
		getTeachers();
	}, [levelPage, dawaratPage, teacherPage]);

	useEffect(() => {
		setSessions(
			events.filter(
				(item) => item.extendedProps.session.label.includes(levelOption) && item.extendedProps.session.label.includes(dawaratOption) && item.extendedProps.session.label.includes(teacherOption)
			)
		);
	}, [levelOption, teacherOption, dawaratOption]);
	return (
		<>
			<div className=" w-full flex gap-4 flex-col bg-white rounded-lg p-4">
				<FullCalendar
					eventMaxStack={1}
					viewClassNames={"bg-white"}
					schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
					ref={calendarRef}
					aspectRatio={1}
					navLinks={true}
					navLinkDayClick={"resourceTimeline"}
					plugins={[listPlugin, timeGridPlugin, rrulePlugin]}
					slotDuration="00:30:00"
					slotMinTime={"06:00:00"}
					slotMaxTime={"22:00:00"}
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
					contentHeight={"auto"}
					allDaySlot={false}
					height={"80vh"}
					timeZone="UTC"
					buttonText={{
						today: "Today",
						week: "Week",
						timeGrid: "Day",
						list: "Week List",
					}}
				/>
			</div>
		</>
	);
}
