import { useCallback, useMemo, useState } from "react";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { useTickets, useDeleteTicket, usePayTicket, useCancelTicket } from "@/hooks/useTickets.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

const TICKET_STATUS_TONES = {
	paid: "success",
	waiting: "warning",
	canceled: "danger",
};

function formatDawaratLabel(ticket) {
	const parts = [
		ticket?.dawarat?.module,
		ticket?.dawarat?.teacher?.user?.firstname,
		ticket?.dawarat?.level?.year,
		ticket?.dawarat?.level?.specialty,
		ticket?.dawarat?.level?.education,
	].filter(Boolean);
	return parts.length > 0 ? parts.join(" ") : ticket?.title || "—";
}

export function Tickets() {
	const [ticket, setTicket] = useState(null);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const ticketsQuery = useTickets({ sortBy, sortDirection, search, group_id, student_id });
	const { optimisticTickets, deleteTicket, deletingId } = useDeleteTicket();
	const pay = usePayTicket(ticketsQuery.reload);
	const cancel = useCancelTicket(ticketsQuery.reload);

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const showForm = useCallback((action, data = null) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	}, []);

	const hide = useCallback(() => setForm(false), []);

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
				render: (t) => formatDawaratLabel(t),
			},
			{
				key: "student",
				header: "Student",
				render: (t) =>
					[t?.student?.user?.firstname, t?.student?.user?.lastname]
						.filter(Boolean)
						.join(" ") || "—",
			},
			{
				key: "status",
				header: "Status",
				sortable: true,
				render: (t) => (
					<StatusBadge tone={TICKET_STATUS_TONES[t.status] || "neutral"}>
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
									onClick={() => deleteTicket(t.id)}
								>
									<i className="fa-solid fa-trash inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{t.status === "paid" && (
								<IconButton
									tone="neutral"
									size="md"
									aria-label="Print ticket"
									title="Print"
									disabled={isAnyActioning}
									onClick={() => {
										setTicket(t);
										setPrintTicket(true);
									}}
								>
									<i className="fa-solid fa-print inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
						</>
					);
				},
			},
		],
		[pay, cancel, deleteTicket, deletingId, isAnyActioning, showForm]
	);

	const editSubtitle = ticket
		? [ticket?.dawarat?.module, ticket?.student?.user?.firstname].filter(Boolean).join(" — ") || undefined
		: undefined;

	return (
		<SafeBoundary variant="section" title="Tickets error">
			<Dialog
				open={form}
				size="lg"
				title={method === "edit" ? "Edit ticket" : "Add ticket"}
				subtitle={
					method === "edit"
						? editSubtitle
						: "Select a dawarat, assign a student, and choose an available seat."
				}
				onClose={hide}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>

			<Dialog
				open={printTicket}
				size="md"
				title="Print ticket"
				subtitle={ticket?.student?.user?.firstname || undefined}
				onClose={() => setPrintTicket(false)}
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>

			<DataTable
				title="Tickets"
				subtitle="Manage dawarat enrollments, payment statuses, discounts, and printable receipts."
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						onClick={() => showForm("add")}
					>
						<i className="fa-solid fa-plus inline-flex items-center justify-center leading-none" aria-hidden="true" />
						<span>Add ticket</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder="Search by title or status..."
				searchId="tickets-search"
				columns={columns}
				data={optimisticTickets ?? []}
				rowKey={(t, idx) => t.id ?? idx}
				getRowTone={(t) =>
					t.status === "waiting"
						? "warning"
						: t.status === "canceled"
							? "danger"
							: "default"
				}
				loading={ticketsQuery.isLoading && optimisticTickets.length === 0}
				skeletonRows={6}
				error={ticketsQuery.error}
				onRetry={ticketsQuery.reload}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				emptyTitle="No tickets found"
				emptyDescription={
					search
						? "No tickets match your current search filter."
						: "Create a ticket to enroll a student in a dawarat and assign a seat."
				}
				emptyActionLabel={search ? undefined : "Add ticket"}
				onEmptyAction={search ? undefined : () => showForm("add")}
			/>
		</SafeBoundary>
	);
}
