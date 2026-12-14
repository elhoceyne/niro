import { useCallback, useMemo, useState } from "react";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { TicketForm } from "./TicketForm";
import { useCancelTicket, useDeleteTicket, usePayTicket, useWaitingTickets } from "@/hooks/useTickets.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

const TICKET_STATUS_TONES = {
	paid: "success",
	waiting: "warning",
	canceled: "danger",
};

export function WaitingList() {
	const [ticket, setTicket] = useState(null);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);

	const { tickets, isLoading, error, reload } = useWaitingTickets({
		sortBy,
		sortDirection,
		search,
		group_id,
		student_id,
	});
	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const showForm = useCallback((action, data = null) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	}, []);

	const closeModal = useCallback(() => {
		setForm(false);
	}, []);

	const hide = useCallback(() => {
		setForm(false);
		reload();
	}, [reload]);

	const handleDelete = useCallback(
		async (id) => {
			const res = await deleteTicket(id);
			if (res?.success) {
				await reload();
			}
		},
		[deleteTicket, reload]
	);

	const handleSort = useCallback(
		(colKey) => {
			if (sortBy === colKey) {
				setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
				return;
			}
			setSortBy(colKey);
			setSortDirection("asc");
		},
		[sortBy]
	);

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	const columns = useMemo(
		() => [
			{
				key: "dawarat",
				header: "Dawarat",
				nowrap: false,
				cellClassName: "font-medium",
				render: (t) => {
					const label = [
						t.dawarat?.module,
						t.dawarat?.teacher?.user?.firstname,
						t.dawarat?.level?.year,
						t.dawarat?.level?.specialty,
						t.dawarat?.level?.education,
					]
						.filter(Boolean)
						.join(" ");
					return label || t.title || "—";
				},
			},
			{
				key: "student",
				header: "Student",
				render: (t) => {
					const name = [t.student?.user?.firstname, t.student?.user?.lastname]
						.filter(Boolean)
						.join(" ");
					return name || "—";
				},
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				render: (t) => (
					<StatusBadge tone={TICKET_STATUS_TONES[t.status] || "neutral"} className="capitalize">
						{t.status || "—"}
					</StatusBadge>
				),
			},
			{
				key: "price",
				header: "Price",
				sortable: true,
				mono: true,
				render: (t) => `${t.price ?? 0}.00 DA`,
			},
			{
				key: "discount",
				header: "Discount",
				sortable: true,
				mono: true,
				render: (t) => `${t.discount ?? 0}.00 DA`,
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				align: "end",
				skeletonActions: 3,
				render: (t) => {
					const isPaying = pay.actioningId === t.id;
					const isCanceling = cancel.actioningId === t.id;
					const isDeleting = deletingId === t.id;
					return (
						<>
							{t.status === "waiting" && (
								<IconButton
									tone="success"
									size="md"
									aria-label="Pay ticket"
									title="Pay"
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(t)}
								>
									<i className="fa-solid fa-check inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{(t.status === "waiting" || t.status === "paid") && (
								<IconButton
									tone="danger"
									size="md"
									aria-label="Cancel ticket"
									title="Cancel"
									loading={isCanceling}
									disabled={isAnyActioning}
									onClick={() => cancel(t)}
								>
									<i className="fa-solid fa-xmark inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{t.status === "waiting" && (
								<IconButton
									tone="warning"
									size="md"
									aria-label="Edit ticket"
									title="Edit"
									disabled={isAnyActioning}
									onClick={() => showForm("edit", t)}
								>
									<i className="fa-solid fa-pen-to-square inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{t.status === "canceled" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label="Delete ticket"
									title="Delete"
									loading={isDeleting}
									disabled={isAnyActioning}
									onClick={() => handleDelete(t.id)}
								>
									<i className="fa-solid fa-trash inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
						</>
					);
				},
			},
		],
		[pay, cancel, deletingId, isAnyActioning, showForm, handleDelete]
	);

	return (
		<SafeBoundary variant="section" title="Waiting list error" onReset={reload}>
			<Dialog
				open={form}
				size="lg"
				title={method === "edit" ? "Edit Ticket" : "Ticket Form"}
				subtitle={
					method === "edit"
						? "Update waiting ticket details and seat assignment."
						: "Assign a student to a Dawarat session and reserve a seat."
				}
				onClose={closeModal}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>

			<DataTable
				title="Waiting List"
				subtitle="Manage Dawarat tickets awaiting payment confirmation."
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						onClick={() => showForm("add")}
					>
						<i className="fa-solid fa-plus inline-flex items-center justify-center leading-none" aria-hidden="true" />
						<span>Add</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Search waiting tickets..."
				searchId="waiting-list-search"
				error={error}
				onRetry={reload}
				loading={isLoading && tickets.length === 0}
				skeletonRows={6}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={tickets}
				rowKey={(t, idx) => t.id ?? idx}
				emptyTitle="No waiting tickets found"
				emptyDescription={
					search
						? "No waiting tickets match your current search filter."
						: "Add a ticket to place a student on the waiting list."
				}
				emptyActionLabel={search ? undefined : "Add ticket"}
				onEmptyAction={search ? undefined : () => showForm("add")}
			/>
		</SafeBoundary>
	);
}
