import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { TeacherForm } from "./TeacherForm";
import { useDeleteTeacher, useTeachers } from "@/hooks/useTeachers.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

export function Teachers() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender, setGender] = useState("");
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

	const showForm = (action, data = {}) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const toggleSort = (field) => {
		setCurrentPage(1);
		if (sortBy === field) {
			setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(field);
			setSortDirection("asc");
		}
	};

	const allPerPage = Math.max(1, (Number(totalPages) || 1) * (Number(perPage) || 5));

	const columns = [
		{
			key: "name",
			header: t("colName"),
			sortable: true,
			cellClassName: "font-medium",
			render: (teacher) => {
				const fullName = [teacher.user?.firstname, teacher.user?.lastname]
					.filter(Boolean)
					.join(" ");
				return fullName || "—";
			},
		},
		{
			key: "email",
			header: t("colEmail"),
			sortable: true,
			cellClassName: "text-muted",
			render: (teacher) => teacher.user?.email || "—",
		},
		{
			key: "gender",
			header: t("colGender"),
			sortable: true,
			render: (teacher) => {
				const value = teacher.user?.gender;
				const tone = value === "female" ? "primary" : value === "male" ? "info" : "neutral";
				return (
					<StatusBadge tone={tone} className="capitalize">
						{value ? translateGender(value) : "—"}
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
			render: (teacher) => {
				const targetId = teacher.user_id ?? teacher.user?.id ?? teacher.id;
				const isDeleting = deletingId === targetId;
				return (
					<>
						<IconButton
							tone="info"
							size="md"
							aria-label={t("teacherDetails")}
							title={t("details")}
							disabled={deletingId !== null}
							onClick={() => navigate(`/users/${teacher.user_id ?? targetId}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							aria-label={t("editTeacher")}
							title={t("edit")}
							disabled={deletingId !== null}
							onClick={() => showForm("edit", teacher)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							aria-label={t("deleteTeacher")}
							title={t("delete")}
							loading={isDeleting}
							disabled={deletingId !== null}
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
		<SafeBoundary variant="section" title={t("teachersError")}>
			<Dialog
				open={form}
				onClose={hide}
				size="lg"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTeacher") : t("addTeacher")}
				subtitle={
					method === "edit"
						? selected?.user?.email || t("editTeacherSubtitle")
						: t("addTeacherSubtitle")
				}
			>
				<TeacherForm action={method} data={selected} hide={hide} />
			</Dialog>

			<DataTable
				title={t("teachers")}
				subtitle={t("teachersPageSubtitle")}
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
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
				searchId="dawarat-teachers-search"
				toolbar={
					<>
						<div>
							<label className="mb-1 block text-xs font-medium text-muted" htmlFor="teachers-per-page">
								{t("teachersPerPage")}
							</label>
							<select
								id="teachers-per-page"
								className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(e) => {
									setCurrentPage(1);
									setPerPage(e.target.value);
								}}
							>
								<option value={allPerPage}>{t("all")}</option>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>
						<div>
							<label className="mb-1 block text-xs font-medium text-muted" htmlFor="teachers-gender">
								{t("genderFilter")}
							</label>
							<select
								id="teachers-gender"
								value={gender}
								className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => {
									setCurrentPage(1);
									setGender(e.target.value);
								}}
							>
								<option value="">{t("all")}</option>
								<option value="male">{t("genderMale")}</option>
								<option value="female">{t("genderFemale")}</option>
							</select>
						</div>
					</>
				}
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={toggleSort}
				columns={columns}
				data={optimisticTeachers}
				rowKey={(teacher, idx) => teacher.id ?? teacher.user_id ?? idx}
				emptyTitle={t("noTeachersFound")}
				emptyDescription={
					search || gender
						? t("noTeachersMatch")
						: t("noTeachersEmptyDesc")
				}
				emptyActionLabel={!search && !gender ? t("addTeacher") : undefined}
				onEmptyAction={!search && !gender ? () => showForm("add", {}) : undefined}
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
