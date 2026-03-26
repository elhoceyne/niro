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
export default function MySessions() {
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
	const resources = [
		{ id: "A1", title: "A1", eventColor: "#104e84" },
		{ id: "A2", title: "A2", eventColor: "#1631c4" },
		{ id: "S1", title: "S1", eventColor: "#0f5bdd" },
		{ id: "S2", title: "S2", eventColor: "#1290d4" },
		{ id: "CC", title: "CC", eventColor: "#1ec3c0" },
		{ id: "OPTIONAL", title: "OPTIONAL", eventColor: "#b3b3b3" },
	];
	const [classroomOption, setClassroomOption] = useState("");
	const [groupOption, setGroupOption] = useState("");
	const classrooms = ["A1", "A2", "S1", "S2", "CC", "OPTIONAL"];
	const [groups, setGroups] = useState([]);
	const [sessions, setSessions] = useState([]);
	const [events, setEvents] = useState([]);
	const [calendarApi, setCalendarApi] = useState();
	const [groupPage, setGroupPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);

	const getSessions = () => {
		axios({
			// Endpoint to send files
			url: url + "/sessions",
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
						backgroundColor:
							option.classroom === "A1"
								? "#104e84"
								: option.classroom === "A2"
								? "#1631c4"
								: option.classroom === "S1"
								? "#0f5bdd"
								: option.classroom === "S2"
								? "#1290d4"
								: option.classroom === "CC"
								? "#1ec3c0"
								: option.classroom === "OPTIONAL"
								? "#b3b3b3"
								: "",
						borderColor: "white",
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
							session: { ...option },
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
	const getGroups = () => {
		axios({
			// Endpoint to send files
			url: url + "/groups/all",
			method: "get",
			params: {
				page: groupPage,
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
				setGroups(data);
				setLastGroupPage(response?.data?.last_page);
			})
			.catch(() => {});
	};
	useEffect(() => {
		setCalendarApi(calendarRef.current.getApi());

		getSessions();
		getGroups();
	}, [groupPage]);

	useEffect(() => {
		setSessions(events.filter((item) => item.extendedProps.session.classroom.includes(classroomOption) && item.extendedProps.session.group_id?.includes(groupOption)));
	}, [classroomOption, groupOption]);
	return (
		<>
			<div className="  bg-white rounded-lg  w-full flex gap-4 flex-col">
				<div>
					<h1> Filter by classroom</h1>
					<button onClick={() => setClassroomOption("")} className="border  ">
						All
					</button>
					{classrooms.map((classroom) => {
						return (
							<button
								onClick={() => setClassroomOption(classroom)}
								className={
									classroom === "A1"
										? "border   text-white bg-[#104e84]"
										: classroom === "A2"
										? "border   text-white bg-[#1631c4]"
										: classroom === "S1"
										? "border   text-white bg-[#0f5bdd]"
										: classroom === "S2"
										? "border   text-white bg-[#1290d4]"
										: classroom === "CC"
										? "border   text-white bg-[#1ec3c0]"
										: classroom === "OPTIONAL"
										? "border   text-white bg-[#b3b3b3]"
										: ""
								}
							>
								{classroom}
							</button>
						);
					})}
					<h1> Filter by Group</h1>
					<SelectOption
						onChange={(option) => {
							setGroupOption(option.id);
						}}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						withPagination={true}
						lastPage={lastGroupPage}
					></SelectOption>
				</div>
				<FullCalendar
					schedulerLicenseKey={import.meta.env.VITE_FULLCALENDAR_LICENSE_KEY}
					ref={calendarRef}
					aspectRatio={1}
					navLinks={true}
					navLinkDayClick={"resourceTimeline"}
					plugins={[resourceTimelinePlugin, listPlugin, timeGridPlugin, resourceTimeGridPlugin, rrulePlugin]}
					slotDuration="00:30:00"
					slotMinTime={"06:00:00"}
					slotMaxTime={"22:00:00"}
					headerToolbar={{
						left: "prev,next today",
						center: "title",
						right: "timeLineWeek,resourceTimeline,timeGridWeek,listWeek",
					}}
					eventContent={renderEventContent}
					titleFormat={{ weekday: "long" }}
					dayHeaderFormat={{ weekday: "long", meridiem: "long" }}
					initialView="timeLineWeek"
					views={{
						timeLineWeek: {
							type: "resourceTimelineWeek",
							slotDuration: { days: 1 },
							slotLabelFormat: [
								// top level of text
								{ weekday: "long" }, // lower level of text
							],
						},
					}}
					resources={resources}
					resourceAreaHeaderContent="Classrooms"
					events={sessions}
					resourceAreaWidth="10%"
					contentHeight={"auto"}
					allDaySlot={false}
					height={"80vh"}
					timeZone="UTC"
					buttonText={{
						today: "Today",
						week: "Week",
						resourceTimeline: "Day",

						list: "Week List",
						resourceTimeGrid: "Time Line",
						timeLineWeek: "Week Time Line",
					}}
				/>
			</div>
		</>
	);
}
