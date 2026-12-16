import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useTeacherStudents } from "@/hooks/useTeachers.js";
import { translateStatus } from "@/utils/i18nDynamic.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

function getStudentName(student) {
	return [student?.user?.firstname, student?.user?.lastname]
		.filter(Boolean)
		.join(" ");
}

function getStudentLevel(student) {
	return [
		student?.level?.year,
		student?.level?.education,
		student?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");
}

export function MyStudents() {
	const { t } = useTranslation();
	const students = useTeacherStudents();
	const navigate = useNavigate();
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("name");
	const [sortDirection, setSortDirection] = useState("asc");

	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const visibleStudents = useMemo(() => {
		const deduped = Array.from(
			new Map(
				(Array.isArray(students) ? students : [])
					.filter(Boolean)
					.map((s) => [s.id ?? s.user_id, s])
			).values()
		);
		const term = search.trim().toLowerCase();
		const filtered = term
			? deduped.filter((student) => {
					const name = getStudentName(student).toLowerCase();
					const email = (student.user?.email || "").toLowerCase();
					const level = getStudentLevel(student).toLowerCase();
					const phone = formatPhones(student.user?.phone_numbers).toLowerCase();
					return (
						name.includes(term) ||
						email.includes(term) ||
						level.includes(term) ||
						phone.includes(term)
					);
				})
			: deduped;

		const dir = sortDirection === "asc" ? 1 : -1;
		return filtered.sort((a, b) => {
			const valA =
				sortBy === "email"
					? a.user?.email || ""
					: sortBy === "level"
						? getStudentLevel(a)
						: getStudentName(a);
			const valB =
				sortBy === "email"
					? b.user?.email || ""
					: sortBy === "level"
						? getStudentLevel(b)
						: getStudentName(b);
			return valA.localeCompare(valB, undefined, { sensitivity: "base" }) * dir;
		});
	}, [students, search, sortBy, sortDirection]);

	const columns = [
		{
			key: "name",
			header: t("colName"),
			sortable: true,
			cellClassName: "font-semibold capitalize",
			render: (student) => getStudentName(student) || "—",
		},
		{
			key: "email",
			header: t("colEmail"),
			sortable: true,
			render: (student) => student.user?.email || "—",
		},
		{
			key: "level",
			header: t("level"),
			sortable: true,
			cellClassName: "text-muted",
			render: (student) => getStudentLevel(student) || "—",
		},
		{
			key: "phone",
			header: t("contactPhoneNumber"),
			mono: true,
			cellClassName: "text-muted",
			render: (student) => formatPhones(student.user?.phone_numbers) || "—",
		},
		{
			key: "status",
			header: t("statusLabel"),
			render: (student) => (
				<StatusBadge tone={student.active ? "success" : "danger"}>
					{student.active ? translateStatus("active") : t("inactive")}
				</StatusBadge>
			),
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 1,
			render: (student) =>
				student.user_id ? (
					<IconButton
						tone="neutral"
						size="md"
						aria-label={t("viewStudent")}
						onClick={(e) => {
							e.stopPropagation();
							navigate(`/users/${student.user_id}`);
						}}
					>
						<i className="fa-solid fa-info" aria-hidden="true" />
					</IconButton>
				) : null,
		},
	];

	return (
		<SafeBoundary>
			<DataTable
				title={t("myStudentsTitle")}
				subtitle={t("teacherStudentsSubtitle")}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder={t("searchStudentsPlaceholder")}
				searchId="teacher-students-search"
				error={students.error}
				onRetry={students.reload}
				retryLabel={t("commonRetry")}
				loading={students.isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={visibleStudents}
				rowKey={(student, idx) => student.id ?? idx}
				getRowTone={(student) => (student.active ? "default" : "danger")}
				onRowClick={(student) => {
					if (student?.user_id) {
						navigate(`/users/${student.user_id}`);
					}
				}}
				emptyMessage={
					search.trim() ? t("noMatchingStudents") : t("noStudentsFound")
				}
			/>
		</SafeBoundary>
	);
}
