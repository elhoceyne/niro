import { useMemo, useState } from "react";
import { AmphiForm } from "./AmphiForm";
import { useAmphitheaters, useDeleteAmphitheater } from "@/hooks/useAmphitheaters.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";

export function Amphitheaters() {
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const { isLoading, error, reload } = useAmphitheaters({
		sortBy,
		sortDirection,
		search,
		group_id,
		student_id,
	});
	const { optimisticAmphitheaters, deleteAmphitheater, deletingId } = useDeleteAmphitheater();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState(null);

	const showForm = (action, data = null) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handleSort = (colKey) => {
		if (sortBy === colKey) {
			setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
			return;
		}
		setSortBy(colKey);
		setSortDirection("asc");
	};

	const columns = useMemo(
		() => [
			{
				key: "name",
				header: "Name",
				sortable: true,
				cellClassName: "font-medium",
				render: (amphi) => amphi.name || "—",
			},
			{
				key: "capacity",
				header: "Capacity",
				sortable: true,
				mono: true,
				render: (amphi) => amphi.capacity ?? "—",
			},
			{
				key: "location",
				header: "Location",
				sortable: true,
				cellClassName: "text-muted",
				render: (amphi) => amphi.location || "—",
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				align: "end",
				skeletonActions: 2,
				render: (amphi) => {
					const isDeleting = deletingId === amphi.id;
					return (
						<>
							<IconButton
								tone="warning"
								size="md"
								aria-label="Edit amphitheater"
								title="Edit"
								disabled={deletingId !== null}
								onClick={() => showForm("edit", amphi)}
							>
								<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="md"
								aria-label="Delete amphitheater"
								title="Delete"
								loading={isDeleting}
								disabled={deletingId !== null}
								onClick={() => deleteAmphitheater(amphi.id)}
							>
								<i className="fa-solid fa-trash" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		[deletingId, deleteAmphitheater]
	);

	return (
		<SafeBoundary variant="section" title="Amphitheaters error">
			<Dialog
				open={form}
				size="lg"
				title={method === "edit" ? "Edit amphitheater" : "Add amphitheater"}
				subtitle={
					method === "edit"
						? selected?.name || undefined
						: "Set venue details and drag across the grid to map seating sections."
				}
				onClose={hide}
			>
				<AmphiForm action={method} data={selected} hide={hide} />
			</Dialog>

			<DataTable
				title="Amphitheaters"
				subtitle="Manage lecture halls, seating capacities, and floor section layouts."
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						onClick={() => showForm("add")}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>Add amphitheater</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Search by name or location..."
				searchId="amphitheaters-search"
				columns={columns}
				data={optimisticAmphitheaters ?? []}
				rowKey={(amphi, idx) => amphi.id ?? idx}
				loading={isLoading && optimisticAmphitheaters.length === 0}
				skeletonRows={5}
				error={error}
				onRetry={reload}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				emptyTitle="No amphitheaters found"
				emptyDescription={
					search
						? "No amphitheaters match your current search filter."
						: "Add your first amphitheater to start assigning seating sections."
				}
				emptyActionLabel={search ? undefined : "Add amphitheater"}
				onEmptyAction={search ? undefined : () => showForm("add")}
			/>
		</SafeBoundary>
	);
}
