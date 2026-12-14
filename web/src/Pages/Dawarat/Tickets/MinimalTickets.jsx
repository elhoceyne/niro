import { useCallback, useEffect, useMemo, useState } from "react";
import { Dialog } from "@/Components/UI/Dialog";
import { DataTable } from "@/Components/UI/DataTable";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { fetchTickets } from "@/services/tickets.js";
import { extractApiErrors } from "@/config/axios.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { SafeBoundary } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";

export function MinimalTickets({ user, loading: externalLoading = false, onRefresh }) {
	const hasPreloaded = Array.isArray(user?.student?.tickets);
	const [tickets, setTickets] = useState(() => (hasPreloaded ? user.student.tickets : []));
	const [isLoading, setIsLoading] = useState(!hasPreloaded && Boolean(user?.student?.id));
	const [error, setError] = useState("");
	const [ticket, setTicket] = useState(null);
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const studentId = user?.student?.id;

	const reload = useCallback(async () => {
		if (!studentId) {
			setTickets([]);
			setIsLoading(false);
			return;
		}
		setIsLoading(true);
		setError("");
		try {
			const res = await fetchTickets({ student_id: studentId });
			setTickets(res?.data ?? []);
			await onRefresh?.();
		} catch (err) {
			setError(extractApiErrors(err).message);
		} finally {
			setIsLoading(false);
		}
	}, [studentId, onRefresh]);

	useEffect(() => {
		if (Array.isArray(user?.student?.tickets)) {
			setTickets(user.student.tickets);
			setIsLoading(false);
			return;
		}
		if (studentId) {
			reload();
		} else {
			setTickets([]);
			setIsLoading(false);
		}
	}, [studentId, user?.student?.tickets, reload]);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const showForm = useCallback((action, data = null) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	}, []);
	const hide = () => {
		setForm(false);
		reload();
	};

	const handleDelete = useCallback(
		async (id) => {
			const res = await deleteTicket(id);
			if (res?.success) {
				await reload();
			}
		},
		[deleteTicket, reload]
	);

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	const columns = useMemo(
		() => [
			{
				key: "dawarat",
				header: "Dawarat",
				nowrap: false,
				cellClassName: "font-medium",
				render: (t) =>
					t.dawarat
						? `${t.dawarat.module ?? ""} ${t.dawarat.teacher?.user?.firstname ?? ""} ${t.dawarat.level?.year ?? ""} ${t.dawarat.level?.specialty ?? ""} ${t.dawarat.level?.education ?? ""}`.trim()
						: t.title || "—",
			},
			{
				key: "location",
				header: "Location",
				render: (t) => t.location || "—",
			},
			{
				key: "seat",
				header: "Row - Seat",
				mono: true,
				render: (t) => `${t.row ?? "—"} - ${t.seat ?? "—"}`,
			},
			{
				key: "price",
				header: "Price",
				mono: true,
				render: (t) => `${(t.price ?? 0) - (t.discount ?? 0)}.00 DA`,
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				align: "end",
				skeletonActions: 2,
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
		<SafeBoundary variant="section" title="Student tickets error">
			<Dialog
				open={form}
				size="lg"
				title={method === "edit" ? "Edit Ticket" : "Ticket Form"}
				onClose={() => setForm(false)}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>
			<Dialog
				open={printTicket}
				size="md"
				title="Print Ticket"
				onClose={() => setPrintTicket(false)}
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>
			<DataTable
				columns={columns}
				data={tickets}
				rowKey={(t, idx) => t.id ?? idx}
				getRowTone={(t) =>
					t.status === "paid"
						? "default"
						: t.status === "waiting"
							? "warning"
							: "danger"
				}
				loading={Boolean(externalLoading || (isLoading && tickets.length === 0))}
				skeletonRows={5}
				error={error}
				onRetry={reload}
				emptyMessage="No tickets found."
			/>
		</SafeBoundary>
	);
}
