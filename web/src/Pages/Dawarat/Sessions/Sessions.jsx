import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Calendar, SquarePen, Users } from "lucide-react";
import { ProgramCalendar } from "./ProgramCalendar";
import { ProgramEditing } from "./ProgramEditing";
import { SessionTeachersDialog } from "./SessionForm";
import { fetchAllDawaratSessions } from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { ActionButton, CalendarSkeleton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";

function parseUtcDate(value) {
	if (!value) return null;
	const raw = String(value).trim();
	const normalized = /Z$|[+-]\d{2}:?\d{2}$/i.test(raw) ? raw : `${raw.replace(" ", "T")}Z`;
	const dt = new Date(normalized);
	return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatSessionWindow(startsAt, endsAt, locale) {
	if (!startsAt) return "—";
	const start = parseUtcDate(startsAt);
	const end = parseUtcDate(endsAt);
	if (!start) return String(startsAt);
	const datePart = new Intl.DateTimeFormat(locale, {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "UTC",
	}).format(start);
	const endPart = end
		? new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: "UTC" }).format(end)
		: "";
	return endPart ? `${datePart} – ${endPart}` : datePart;
}

export function Sessions() {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const [activeTab, setActiveTab] = useState("view");
	const [sessions, setSessions] = useState([]);
	const [loadingTeachers, setLoadingTeachers] = useState(false);
	const [teachersError, setTeachersError] = useState("");
	const [editingSession, setEditingSession] = useState(null);

	const sessionTabs = useMemo(
		() => [
			{ id: "view", label: t("viewSessions"), icon: Calendar },
			{ id: "edit", label: t("editSessions"), icon: SquarePen },
			{ id: "teachers", label: t("sessionTeachers"), icon: Users },
		],
		[t]
	);

	const loadSessions = useCallback(async () => {
		setLoadingTeachers(true);
		setTeachersError("");
		try {
			const data = await fetchAllDawaratSessions();
			setSessions(Array.isArray(data) ? data : []);
		} catch (err) {
			setTeachersError(extractApiErrors(err).message);
		} finally {
			setLoadingTeachers(false);
		}
	}, []);

	useEffect(() => {
		if (activeTab === "teachers") {
			loadSessions();
		}
	}, [activeTab, loadSessions]);

	const columns = useMemo(
		() => [
			{
				key: "dawarat",
				header: t("dawarat"),
				cellClassName: "font-medium",
				render: (row) =>
					[row.group?.module, row.group?.name].filter(Boolean).join(" — ") || "—",
			},
			{
				key: "schedule",
				header: t("schedule"),
				mono: true,
				render: (row) => formatSessionWindow(row.starts_at, row.ends_at, dateLocale),
			},
			{
				key: "repeating",
				header: t("type"),
				render: (row) => (
					<StatusBadge tone={row.repeating === "once" ? "primary" : "neutral"}>
						{row.repeating === "once" ? t("oneTime") : translateStatus(row.repeating)}
					</StatusBadge>
				),
			},
			{
				key: "session_teachers",
				header: t("sessionTeachers"),
				nowrap: false,
				render: (row) => {
					const list = row.session_teachers ?? [];
					if (list.length === 0) {
						return <span className="text-xs text-muted">{t("noSessionTeachers")}</span>;
					}
					return (
						<div className="flex flex-wrap gap-1.5">
							{list.map((st) => {
								const name =
									[st.teacher?.user?.firstname, st.teacher?.user?.lastname]
										.filter(Boolean)
										.join(" ")
										.trim() || t("roleTeacher");
								const cutLabel =
									st.cut_type === "fixed"
										? formatCurrency(st.cut_value ?? 0, "DZD")
										: `${st.cut_value ?? 0}%`;
								return (
									<StatusBadge key={st.id ?? st.teacher_id} tone="info">
										<span>{name}</span>
										<span className="font-mono-num opacity-85">({cutLabel})</span>
									</StatusBadge>
								);
							})}
						</div>
					);
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (row) => (
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						dataLabel={`manage-session-teachers-${row.id}`}
						onClick={() => setEditingSession(row)}
					>
						<i className="fa-solid fa-user-plus text-xs" aria-hidden="true" />
						<span>{t("assignTeachers")}</span>
					</ActionButton>
				),
			},
		],
		[dateLocale, t]
	);

	return (
		<div className="flex w-full flex-col gap-4">
			<SessionTeachersDialog
				open={Boolean(editingSession)}
				onClose={() => setEditingSession(null)}
				session={editingSession}
				onSaved={loadSessions}
			/>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2.5">
					<h4 className="font-display text-lg font-semibold text-foreground">{t("navSessions")}</h4>
					<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
				</div>
				<SegmentedTabs
					items={sessionTabs}
					activeId={activeTab}
					onChange={setActiveTab}
				/>
			</div>

			<SafeBoundary
				variant="section"
				title={t("unableToLoadSessions")}
				fallback={<CalendarSkeleton />}
			>
				{activeTab === "edit" ? (
					<ProgramEditing />
				) : activeTab === "teachers" ? (
					<DataTable
						title={t("sessionTeachers")}
						subtitle={t("oneTimeWorkshopSessionsSub")}
						dataLabel="dawarat-session-teachers-table"
						columns={columns}
						data={sessions}
						rowKey={(row, idx) => row.id ?? idx}
						loading={loadingTeachers}
						error={teachersError}
						onRetry={loadSessions}
						retryLabel={t("commonRetry")}
						emptyMessage={t("noSessionsScheduled")}
					/>
				) : (
					<ProgramCalendar />
				)}
			</SafeBoundary>
		</div>
	);
}
