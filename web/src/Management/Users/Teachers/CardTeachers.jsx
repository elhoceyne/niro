import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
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

	const columns = [
		{
			key: "name",
			header: "Name",
			sortable: true,
			cellClassName: "font-semibold",
			render: (item) => item.user?.firstname,
		},
		{
			key: "email",
			header: "Email",
			sortable: true,
			render: (item) => item.user?.email,
		},
		{
			key: "phone_numbers",
			header: "Phone Number",
			sortable: true,
			cellClassName: "text-muted",
			render: (item) => formatPhones(item.user?.phone_numbers),
		},
		{
			key: "modules",
			header: "Modules",
			nowrap: false,
			cellClassName: "capitalize",
			render: (item) => String(item.modules ?? "").replaceAll("|", ", "),
		},
		{
			key: "actions",
			header: "Actions",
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
							title="View teacher"
							aria-label="View teacher"
							onClick={() => navigate(`/users/${item.user_id}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							title="Edit teacher"
							aria-label="Edit teacher"
							onClick={() => showForm("edit", item)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							title="Delete teacher"
							aria-label="Delete teacher"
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
				title={method === "edit" ? "Edit Teacher" : "Add Teacher"}
			>
				<TeacherForm action={method} data={teacher} hide={hide} />
			</Dialog>

			<DataTable
				title="Teachers"
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>Add Teacher</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder="Search teachers..."
				searchId="teachers-search"
				error={error}
				onRetry={reload}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={optimisticTeachers}
				rowKey={(item, idx) => item.id ?? idx}
				emptyMessage="No teachers found."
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
