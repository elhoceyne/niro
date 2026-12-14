import { useCallback, useMemo, useState } from "react";
import { TicketReceipt } from "@/Pages/Dawarat/Tickets/TicketReceipt";
import { DawaratSessions } from "./DawaratSessions";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { useDawaratDetail } from "@/hooks/useDawarat.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { TicketForm } from "../Tickets/TicketForm";
import { ActionButton, DetailSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";

const TICKET_STATUS_TONES = {
	paid: "success",
	waiting: "warning",
	canceled: "danger",
};

const DAWARAT_TABS = [
	{ id: "tickets", label: "Dawarat Tickets" },
	{ id: "sessions", label: "Dawarat Sessions" },
	{ id: "editing_sessions", label: "Edit Dawarat Sessions" },
];

export function InfoDawarat({ id }) {
	const { dawarat, isLoading, error, reload } = useDawaratDetail(id, { include: "workspace" });
	const [option, setOption] = useState("tickets");
	const [ticket, setTicket] = useState(null);
	const [form, setForm] = useState(false);
	const [method, setMethod] = useState("add");
	const [printTicket, setPrintTicket] = useState(false);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const showForm = useCallback((action, data) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	}, []);
	const hideForm = () => setForm(false);

	const handleDelete = useCallback(
		async (ticketId) => {
			const res = await deleteTicket(ticketId);
			if (res?.success) {
				await reload();
			}
		},
		[deleteTicket, reload]
	);

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	const ticketColumns = useMemo(
		() => [
			{
				key: "student",
				header: "Student",
				cellClassName: "font-medium",
				render: (t) => t?.student?.user?.firstname || "—",
			},
			{
				key: "status",
				header: "Status",
				render: (t) => (
					<StatusBadge tone={TICKET_STATUS_TONES[t.status] || "neutral"}>
						{t.status}
					</StatusBadge>
				),
			},
			{
				key: "price",
				header: "Price",
				mono: true,
				render: (t) => `${t.price ?? 0}.00 DA`,
			},
			{
				key: "discount",
				header: "Discount",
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
									aria-label="Mark ticket paid"
									title="Pay"
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(t)}
								>
									<i className="fa-solid fa-check" aria-hidden="true" />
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
									<i className="fa-solid fa-xmark" aria-hidden="true" />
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
									<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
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
									<i className="fa-solid fa-trash" aria-hidden="true" />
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
									<i className="fa-solid fa-print" aria-hidden="true" />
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
		<SafeBoundary variant="section" title="Dawarat details error" onReset={reload}>
			<Dialog
				open={form}
				onClose={hideForm}
				size="lg"
				title={method === "edit" ? "Edit Ticket" : "Ticket Form"}
			>
				<TicketForm action={method} data={ticket} hide={hideForm} getDawarat={reload} />
			</Dialog>

			<Dialog
				open={printTicket}
				onClose={() => setPrintTicket(false)}
				size="md"
				title="Print Ticket"
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>

			{isLoading && !dawarat?.id ? (
				<DetailSkeleton variant="modal" />
			) : error && !dawarat?.id ? (
				<div className="flex flex-col gap-3">
					<FormErrorBanner message={error} />
					<div>
						<ActionButton variant="secondary" size="sm" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				</div>
			) : (
				<div className="flex w-full flex-col gap-4">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<SegmentedTabs
							items={DAWARAT_TABS}
							activeId={option}
							onChange={setOption}
						/>
					</div>

					{option === "tickets" ? (
						<DataTable
							title="Tickets"
							headerActions={
								<ActionButton
									variant="primary"
									size="sm"
									onClick={() => showForm("add", { dawarat })}
								>
									<i className="fa-solid fa-plus" aria-hidden="true" />
									<span>Add Ticket</span>
								</ActionButton>
							}
							columns={ticketColumns}
							data={dawarat?.tickets ?? []}
							rowKey={(t, idx) => t.id ?? idx}
							getRowTone={(t) =>
								t.status === "paid"
									? "default"
									: t.status === "waiting"
										? "warning"
										: t.status === "canceled"
											? "danger"
											: "default"
							}
							loading={isLoading}
							skeletonRows={5}
							error={error}
							onRetry={reload}
							emptyMessage="No tickets found."
						/>
					) : option === "sessions" ? (
						<DawaratSessions dawarat={dawarat} />
					) : option === "editing_sessions" ? (
						<ProgramEditing defaultGroup={dawarat} />
					) : null}
				</div>
			)}
		</SafeBoundary>
	);
}
