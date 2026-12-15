import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton } from "@/Components/UI/Primitives";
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

export function MyGroups() {
	const { t } = useTranslation();
	const groups = useUserGroups();
	const navigate = useNavigate();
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
					const capacity = String(group.capacity ?? "").toLowerCase();
					return (
						title.includes(term) ||
						teacher.includes(term) ||
						level.includes(term) ||
						type.includes(term) ||
						capacity.includes(term)
					);
				})
			: [...groups];

		const dir = sortDirection === "asc" ? 1 : -1;
		return filtered.sort((a, b) => {
			if (sortBy === "capacity") {
				return ((Number(a.capacity) || 0) - (Number(b.capacity) || 0)) * dir;
			}
			const valA =
				sortBy === "teacher"
					? getTeacherName(a)
					: sortBy === "level"
						? getGroupLevel(a)
						: sortBy === "type"
							? a.type || ""
							: getGroupTitle(a);
			const valB =
				sortBy === "teacher"
					? getTeacherName(b)
					: sortBy === "level"
						? getGroupLevel(b)
						: sortBy === "type"
							? b.type || ""
							: getGroupTitle(b);
			return valA.localeCompare(valB, undefined, { sensitivity: "base" }) * dir;
		});
	}, [groups, search, sortBy, sortDirection]);

	const columns = [
		{
			key: "module",
			header: t("groupLabel"),
			sortable: true,
			cellClassName: "font-semibold",
			render: (group) => getGroupTitle(group) || "—",
		},
		{
			key: "capacity",
			header: t("capacity"),
			sortable: true,
			mono: true,
			cellClassName: "font-semibold",
			render: (group) => group.capacity ?? "—",
		},
		{
			key: "teacher",
			header: t("roleTeacher"),
			sortable: true,
			render: (group) => getTeacherName(group) || "—",
		},
		{
			key: "level",
			header: t("level"),
			sortable: true,
			cellClassName: "text-muted",
			render: (group) => getGroupLevel(group) || "—",
		},
		{
			key: "type",
			header: t("typeLabel"),
			sortable: true,
			cellClassName: "capitalize",
			render: (group) => group.type || "—",
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 1,
			render: (group) =>
				group.id ? (
					<IconButton
						tone="neutral"
						size="md"
						title={t("viewGroup")}
						aria-label={t("viewGroup")}
						onClick={(e) => {
							e.stopPropagation();
							navigate(`/groups/${group.id}`);
						}}
					>
						<i className="fa-solid fa-info" aria-hidden="true" />
					</IconButton>
				) : null,
		},
	];

	return (
		<SafeBoundary title={t("unableToLoadGroups")} onReset={groups.reload}>
			<DataTable
				title={t("myGroupsTitle")}
				subtitle={t("teacherGroupsSubtitle")}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder={t("searchGroupsPlaceholder")}
				searchId="teacher-groups-search"
				error={groups.error}
				onRetry={groups.reload}
				retryLabel={t("commonRetry")}
				loading={groups.isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={visibleGroups}
				rowKey={(group, idx) => group.id ?? idx}
				onRowClick={(group) => {
					if (group?.id) {
						navigate(`/groups/${group.id}`);
					}
				}}
				emptyMessage={
					search.trim() ? t("noMatchingGroups") : t("noGroupsFound")
				}
			/>
		</SafeBoundary>
	);
}
