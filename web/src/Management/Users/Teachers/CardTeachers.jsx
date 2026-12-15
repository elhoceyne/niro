import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useDeleteTeacher, useTeachers } from "@/hooks/useTeachers.js";
import { TeacherForm } from "./TeacherForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardTeachers() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [teacher, setTeacher] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const { totalPages, isLoading, error, reload } = useTeachers({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
	});

	const { optimisticTeachers, deleteTeacher, deletingId } = useDeleteTeacher();

	const showForm = (action, data) => {
		setMethod(action);
		setTeacher(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const formatModules = (raw) =>
		String(raw ?? "")
			.split("|")
			.filter(Boolean)
			.map((id) => t(`subject_${id}`, { defaultValue: id }))
			.join(", ");

	const columns = [
		{
			key: "name",
			header: t("colName"),
			sortable: true,
			cellClassName: "font-semibold",
			render: (item) => item.user?.firstname,
		},
		{
			key: "email",
			header: t("colEmail"),
			sortable: true,
			render: (item) => item.user?.email,
		},
		{
			key: "phone_numbers",
			header: t("colPhone"),
			sortable: true,
			cellClassName: "text-muted",
			render: (item) => formatPhones(item.user?.phone_numbers),
		},
		{
			key: "modules",
			header: t("modulesLabel"),
			nowrap: false,
			cellClassName: "capitalize",
			render: (item) => formatModules(item.modules),
		},
		{
			key: "percentage",
			header: t("teacherDefaultCutCol", { defaultValue: "Default Cut" }),
			mono: true,
			render: (item) => {
				const targetId = item.user?.id ?? item.user_id ?? item.id;
				return (
					<StatusBadge tone="info" data-label={`teacher-cut-badge-${targetId}`}>
						{item.percentage != null ? `${item.percentage}%` : "—"}
					</StatusBadge>
				);
			},
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 3,
			render: (item) => {
				const targetId = item.user?.id ?? item.user_id ?? item.id;
				const isDeleting = deletingId === targetId;
				return (
					<>
						<IconButton
							tone="neutral"
							size="md"
							data-label={`view-teacher-${targetId}`}
							aria-label={t("viewTeacher")}
							onClick={() => navigate(`/users/${item.user_id}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							data-label={`edit-teacher-${targetId}`}
							aria-label={t("editTeacher")}
							onClick={() => showForm("edit", item)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							data-label={`delete-teacher-${targetId}`}
							aria-label={t("deleteTeacher")}
							loading={isDeleting}
							disabled={isDeleting}
							onClick={() => deleteTeacher(targetId)}
						>
							<i className="fa-solid fa-trash" aria-hidden="true" />
						</IconButton>
					</>
				);
			},
		},
	];

	return (
		<SafeBoundary>
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				dataLabel="teacher-form-dialog"
				title={method === "edit" ? t("editTeacher") : t("addTeacher")}
				closeLabel={t("close")}
			>
				<TeacherForm action={method} data={teacher} hide={hide} />
			</Dialog>

			<DataTable
				title={t("teachers")}
				dataLabel="teachers-table"
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						data-label="add-teacher-btn"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>{t("addTeacher")}</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder={t("searchTeachersPlaceholder")}
				searchId="teachers-search"
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={optimisticTeachers}
				rowKey={(item, idx) => item.id ?? idx}
				emptyMessage={t("noTeachersFound")}
				pagination={{
					currentPage,
					totalPages,
					disabled: isLoading,
					onPageChange: setCurrentPage,
				}}
			/>
		</SafeBoundary>
	);
}
