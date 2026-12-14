import { useMemo, useState } from "react";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { StatusBadge } from "@/Components/UI/Primitives";
import { useUserGroups } from "@/hooks/useStudents.js";

function getGroupTitle(group) {
	return [group?.module, group?.name].filter(Boolean).join(" ");
}

function getTeacherName(group) {
	return [group?.teacher?.user?.firstname, group?.teacher?.user?.lastname]
		.filter(Boolean)
		.join(" ");
}

function getGroupLevel(group) {
	return [
		group?.level?.year,
		group?.level?.education,
		group?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");
}

function getStatusTone(status) {
	if (status === "active") return "success";
	if (status === "stopped") return "danger";
	return "neutral";
}

export function MyGroups() {
	const groups = useUserGroups();
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("module");
	const [sortDirection, setSortDirection] = useState("asc");

	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const visibleGroups = useMemo(() => {
		const term = search.trim().toLowerCase();
		const filtered = term
			? groups.filter((group) => {
					const title = getGroupTitle(group).toLowerCase();
					const teacher = getTeacherName(group).toLowerCase();
					const level = getGroupLevel(group).toLowerCase();
					const type = (group.type || "").toLowerCase();
					const status = (group.pivot?.status || "").toLowerCase();
					return (
						title.includes(term) ||
						teacher.includes(term) ||
						level.includes(term) ||
						type.includes(term) ||
						status.includes(term)
					);
				})
			: [...groups];

		const dir = sortDirection === "asc" ? 1 : -1;
		return filtered.sort((a, b) => {
			const valA =
				sortBy === "teacher"
					? getTeacherName(a)
					: sortBy === "level"
						? getGroupLevel(a)
						: sortBy === "type"
							? a.type || ""
							: sortBy === "status"
								? a.pivot?.status || ""
								: getGroupTitle(a);
			const valB =
				sortBy === "teacher"
					? getTeacherName(b)
					: sortBy === "level"
						? getGroupLevel(b)
						: sortBy === "type"
							? b.type || ""
							: sortBy === "status"
								? b.pivot?.status || ""
								: getGroupTitle(b);
			return valA.localeCompare(valB, undefined, { sensitivity: "base" }) * dir;
		});
	}, [groups, search, sortBy, sortDirection]);

	const columns = [
		{
			key: "module",
			header: "Group",
			sortable: true,
			cellClassName: "font-semibold",
			render: (group) => getGroupTitle(group) || "—",
		},
		{
			key: "teacher",
			header: "Teacher",
			sortable: true,
			render: (group) => getTeacherName(group) || "—",
		},
		{
			key: "level",
			header: "Level",
			sortable: true,
			cellClassName: "text-muted",
			render: (group) => getGroupLevel(group) || "—",
		},
		{
			key: "type",
			header: "Type",
			sortable: true,
			cellClassName: "capitalize",
			render: (group) => group.type || "—",
		},
		{
			key: "status",
			header: "Status",
			sortable: true,
			render: (group) =>
				group.pivot?.status ? (
					<StatusBadge
						tone={getStatusTone(group.pivot.status)}
						className="capitalize"
					>
						{group.pivot.status}
					</StatusBadge>
				) : (
					<span className="text-muted">—</span>
				),
		},
	];

	return (
		<SafeBoundary title="Unable to load groups" onReset={groups.reload}>
			<DataTable
				title="My Groups"
				subtitle="Groups you are enrolled in"
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Search groups..."
				searchId="student-groups-search"
				error={groups.error}
				onRetry={groups.reload}
				loading={groups.isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={visibleGroups}
				rowKey={(group, idx) => group.id ?? idx}
				emptyMessage={
					search.trim() ? "No matching groups found." : "No groups found."
				}
			/>
		</SafeBoundary>
	);
}
