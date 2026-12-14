import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { useDeleteParent, useParents } from "@/hooks/useParents.js";
import { ParentForm } from "./ParentForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardParents() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [parent, setParent] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender, setGender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const { totalPages, isLoading, error, reload } = useParents({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
	});

	const { optimisticParents, deleteParent, deletingId } = useDeleteParent();

	const showForm = (action, data) => {
		setMethod(action);
		setParent(data);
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
			sortKey: "name",
			cellClassName: "font-semibold",
			render: (item) =>
				[item.user?.firstname, item.user?.lastname].filter(Boolean).join(" ") || "—",
		},
		{
			key: "email",
			header: "Email",
			sortable: true,
			sortKey: "email",
			render: (item) => item.user?.email || "—",
		},
		{
			key: "gender",
			header: "Gender",
			sortable: true,
			sortKey: "gender",
			cellClassName: "capitalize",
			render: (item) => item.user?.gender || "—",
		},
		{
			key: "phone",
			header: "Phone Number",
			mono: true,
			cellClassName: "text-muted",
			render: (item) => formatPhones(item.user?.phone_numbers) || "—",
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
							title="View parent"
							aria-label="View parent"
							onClick={() => navigate(`/users/${item.user_id}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							title="Edit parent"
							aria-label="Edit parent"
							onClick={() => showForm("edit", item)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							title="Delete parent"
							aria-label="Delete parent"
							loading={isDeleting}
							disabled={isDeleting}
							onClick={() => deleteParent(targetId)}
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
				title="Parent Form"
				subtitle={method === "edit" ? "Update parent account details" : "Register a new parent account"}
			>
				<ParentForm action={method} data={parent} hide={hide} />
			</Dialog>

			<DataTable
				title="Parents"
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>Add Parent</span>
					</ActionButton>
				}
				toolbar={
					<>
						<div className="flex flex-col">
							<label className="text-xs font-medium text-muted" htmlFor="parents-per-page">
								Per page
							</label>
							<select
								id="parents-per-page"
								className="mt-1 h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(event) => {
									setCurrentPage(1);
									setPerPage(event.target.value);
								}}
							>
								<option value={String(Math.max(1, totalPages * Number(perPage || 5)))}>All</option>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>

						<div className="flex flex-col">
							<label className="text-xs font-medium text-muted" htmlFor="parents-gender">
								Gender filter
							</label>
							<select
								id="parents-gender"
								value={gender}
								className="mt-1 h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(event) => {
									setCurrentPage(1);
									setGender(event.target.value);
								}}
							>
								<option value="">All</option>
								<option value="male">Male</option>
								<option value="female">Female</option>
							</select>
						</div>
					</>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder="Search parents..."
				searchId="parents-search"
				error={error}
				onRetry={reload}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={optimisticParents}
				rowKey={(item, idx) => item.id ?? idx}
				emptyMessage="No parents found."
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
