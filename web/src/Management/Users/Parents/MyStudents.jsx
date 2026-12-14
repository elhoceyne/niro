import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useTeacherStudents } from "@/hooks/useTeachers.js";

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
		const term = search.trim().toLowerCase();
		const filtered = term
			? students.filter((student) => {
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
			: [...students];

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
			header: "Name",
			sortable: true,
			cellClassName: "font-semibold capitalize",
			render: (student) => getStudentName(student) || "—",
		},
		{
			key: "email",
			header: "Email",
			sortable: true,
			render: (student) => student.user?.email || "—",
		},
		{
			key: "level",
			header: "Level",
			sortable: true,
			cellClassName: "text-muted",
			render: (student) => getStudentLevel(student) || "—",
		},
		{
			key: "phone",
			header: "Phone number",
			mono: true,
			cellClassName: "text-muted",
			render: (student) => formatPhones(student.user?.phone_numbers) || "—",
		},
		{
			key: "status",
			header: "Status",
			render: (student) => (
				<StatusBadge tone={student.active ? "success" : "danger"}>
					{student.active ? "Active" : "Inactive"}
				</StatusBadge>
			),
		},
		{
			key: "actions",
			header: "Actions",
			type: "actions",
			align: "end",
			skeletonActions: 1,
			render: (student) =>
				student.user_id ? (
					<IconButton
						tone="neutral"
						size="md"
						title="View student"
						aria-label="View student"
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
				title="My Students"
				subtitle="Students linked to your parent account"
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Search students..."
				searchId="parent-students-search"
				error={students.error}
				onRetry={students.reload}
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
					search.trim() ? "No matching students found." : "No students found."
				}
			/>
		</SafeBoundary>
	);
}
