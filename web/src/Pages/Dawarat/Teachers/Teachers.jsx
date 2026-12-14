import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { TeacherForm } from "./TeacherForm";
import { useDeleteTeacher, useTeachers } from "@/hooks/useTeachers.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

export function Teachers() {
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
			header: "Name",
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
			header: "Email",
			sortable: true,
			cellClassName: "text-muted",
			render: (teacher) => teacher.user?.email || "—",
		},
		{
			key: "gender",
			header: "Gender",
			sortable: true,
			render: (teacher) => {
				const value = teacher.user?.gender;
				const tone = value === "female" ? "primary" : value === "male" ? "info" : "neutral";
				return (
					<StatusBadge tone={tone} className="capitalize">
						{value || "—"}
					</StatusBadge>
				);
			},
		},
		{
			key: "actions",
			header: "Actions",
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
							aria-label="Teacher details"
							title="Details"
							disabled={deletingId !== null}
							onClick={() => navigate(`/users/${teacher.user_id ?? targetId}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							aria-label="Edit teacher"
							title="Edit"
							disabled={deletingId !== null}
							onClick={() => showForm("edit", teacher)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							aria-label="Delete teacher"
							title="Delete"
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
		<SafeBoundary variant="section" title="Teachers error">
			<Dialog
				open={form}
				onClose={hide}
				size="lg"
				title={method === "edit" ? "Edit teacher" : "Add teacher"}
				subtitle={
					method === "edit"
						? selected?.user?.email || "Update teacher profile and assignments"
						: "Create a new teacher profile"
				}
			>
				<TeacherForm action={method} data={selected} hide={hide} />
			</Dialog>

			<DataTable
				title="Teachers"
				subtitle="Manage Dawarat teachers, subjects, and account access."
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>Add teacher</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder="Search teachers..."
				searchId="dawarat-teachers-search"
				toolbar={
					<>
						<div>
							<label className="mb-1 block text-xs font-medium text-muted" htmlFor="teachers-per-page">
								Teachers per page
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
								<option value={allPerPage}>All</option>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>
						<div>
							<label className="mb-1 block text-xs font-medium text-muted" htmlFor="teachers-gender">
								Gender filter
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
								<option value="">All</option>
								<option value="male">Male</option>
								<option value="female">Female</option>
							</select>
						</div>
					</>
				}
				error={error}
				onRetry={reload}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={toggleSort}
				columns={columns}
				data={optimisticTeachers}
				rowKey={(teacher, idx) => teacher.id ?? teacher.user_id ?? idx}
				emptyTitle="No teachers found"
				emptyDescription={
					search || gender
						? "Try adjusting your search or filter criteria."
						: "Add a teacher to get started."
				}
				emptyActionLabel={!search && !gender ? "Add teacher" : undefined}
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
