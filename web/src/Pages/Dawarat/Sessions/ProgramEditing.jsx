import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import FullCalendar from "@fullcalendar/react";
import frLocale from "@fullcalendar/core/locales/fr";
import arLocale from "@fullcalendar/core/locales/ar";
import resourceTimelinePlugin from "@fullcalendar/resource-timeline";
import adaptivePlugin from "@fullcalendar/adaptive";
import listPlugin from "@fullcalendar/list";
import resourceTimeGridPlugin from "@fullcalendar/resource-timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import rrulePlugin from "@fullcalendar/rrule";
import scrollgridPlugin from "@fullcalendar/scrollgrid";
import { niroAlert } from "@/Components/Feedback/feedbackStore.js";
import { Dialog } from "@/Components/UI/Dialog";
import { SessionForm } from "./SessionForm";
import {
	fetchAllDawaratSessions,
	updateSession,
	deleteSession,
	createException,
} from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { ActionButton, CalendarSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";

function calculateDuration(start, end) {
	const durationMs = new Date(end) - new Date(start);
	const hours = Math.floor(durationMs / (1000 * 60 * 60));
	const minutes = Math.floor((durationMs / (1000 * 60)) % 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function renderEventContent(eventInfo) {
	const label = eventInfo.event.extendedProps.session?.label;
	return (
		<div className="overflow-y-auto p-1.5 text-xs leading-snug whitespace-break-spaces">
			<span className="font-semibold">{eventInfo.timeText}</span>{" "}
			<span>{label}</span>
		</div>
	);
}

export function ProgramEditing({ defaultGroup }) {
	const { t, i18n } = useTranslation();
	const calendarRef = useRef();
	const [selectedInfo, setSelectedInfo] = useState("");
	const [form, setForm] = useState(false);
	const [sessions, setSessions] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const mutatingRef = useRef(false);

	const getSessions = useCallback(async () => {
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchAllDawaratSessions();
			setSessions(
				(data ?? []).map((option) => ({
					title: [option.group?.teacher?.user?.firstname, option.group?.module, option.group?.type]
						.filter(Boolean)
						.join(" "),
					duration: calculateDuration(`${option.starts_at}Z`, `${option.ends_at}Z`),
					start: new Date(`${option.starts_at}Z`),
					end: new Date(`${option.ends_at}Z`),
					borderColor: "white",
					exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
					rrule:
						option.repeating === "once"
							? null
							: { freq: option.repeating, dtstart: `${option.starts_at}Z` },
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
							]
								.filter(Boolean)
								.join(" "),
						},
						exdate: option.repeating === "once" ? [] : (option.exceptions ?? []).map((e) => e.date),
						rrule:
							option.repeating === "once"
								? null
								: { freq: option.repeating, dtstart: `${option.starts_at}Z` },
					},
				}))
			);
		} catch (err) {
			setError(translateApiMessage(extractApiErrors(err).message));
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		getSessions();
	}, [getSessions]);

	const handleEventClick = (eventInfo) => {
		if (mutatingRef.current) return;
		const event = eventInfo.event;
		niroAlert.fire({
			title: t("areYouSure"),
			text: t("deleteRecurringSessionConfirmText"),
			icon: "warning",
			confirmButtonColor: "#d33",
			denyButtonColor: "#3085d6",
			confirmButtonText: t("delete"),
			denyButtonText: t("deleteThisOccurrence"),
			showDenyButton: true,
			showCloseButton: true,
		}).then(async (result) => {
			if (!result.isConfirmed && !result.isDenied) return;
			mutatingRef.current = true;
			try {
				if (result.isConfirmed) {
					await deleteSession(event.extendedProps.session.id);
					event.remove();
					notifySuccess(t("sessionDeleted"));
				} else if (result.isDenied) {
					await createException(event.extendedProps.session.id, { date: event.startStr });
					const api = calendarRef.current?.getApi();
					api?.addEvent({
						resourceId: event.resourceId,
						title: event.title,
						start: event.startStr,
						end: event.endStr,
						allDay: event.allDay,
						rrule: event.extendedProps.rrule,
						duration: calculateDuration(event.startStr, event.endStr),
						exdate: [...(event.extendedProps.exdate ?? []), event.startStr],
						extendedProps: {
							session: event.extendedProps.session,
							rrule: event.extendedProps.rrule,
							exdate: [...(event.extendedProps.exdate ?? []), event.startStr],
						},
					});
					event.remove();
					notifySuccess(t("sessionDeleted"));
				}
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				mutatingRef.current = false;
			}
		});
	};

	const handleEventResize = async (info) => {
		try {
			await updateSession(info.event.extendedProps.session.id, {
				starts_at: info.event.startStr,
				ends_at: info.event.endStr,
			});
			notifySuccess(t("sessionUpdated"));
		} catch (err) {
			info.revert();
			notifyError(extractApiErrors(err).message);
		}
	};

	const handleEventDrop = async (info) => {
		try {
			await updateSession(info.event.extendedProps.session.id, {
				starts_at: info.event.startStr,
				ends_at: info.event.endStr,
			});
			notifySuccess(t("sessionUpdated"));
		} catch (err) {
			info.revert();
			notifyError(extractApiErrors(err).message);
		}
	};

	return (
		<>
			<Dialog
				open={form}
				size="md"
				closeLabel={t("close")}
				title={t("sessionForm")}
				onClose={() => setForm(false)}
			>
				<SessionForm
					setForm={setForm}
					defaultGroup={defaultGroup}
					selectedInfo={selectedInfo}
					getSessions={getSessions}
				/>
			</Dialog>
			{error ? (
				<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
					<FormErrorBanner message={error} className="flex-1" />
					<ActionButton type="button" variant="secondary" size="sm" onClick={getSessions}>
						{t("commonRetry")}
					</ActionButton>
				</div>
			) : null}
			{isLoading && sessions.length === 0 ? (
				<CalendarSkeleton />
			) : (
				<SafeBoundary variant="section" title={t("calendarError")} fallback={<CalendarSkeleton />}>
					<div className="overflow-auto rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-3 whitespace-nowrap">
						<FullCalendar
							locales={[frLocale, arLocale]}
							locale={i18n.language === "ar" ? "ar" : i18n.language === "fr" ? "fr" : "en"}
							contentHeight="auto"
							viewClassNames="bg-md-surface-lowest"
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
							plugins={[
								adaptivePlugin,
								resourceTimelinePlugin,
								scrollgridPlugin,
								resourceTimeGridPlugin,
								interactionPlugin,
								listPlugin,
								rrulePlugin,
							]}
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
							buttonText={{
								today: t("calendarToday"),
								timeGrid: t("calendarDay"),
								week: t("calendarWeek"),
								listWeek: t("calendarWeekList"),
							}}
							select={(info) => {
								setSelectedInfo(info);
								setForm(true);
							}}
							eventClick={handleEventClick}
							eventResize={handleEventResize}
							eventDrop={handleEventDrop}
							eventOverlap={false}
							selectOverlap={false}
							aspectRatio={1}
						/>
					</div>
				</SafeBoundary>
			)}
		</>
	);
}
