import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog } from "@/Components/UI/Dialog";
import { DataTable } from "@/Components/UI/DataTable";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { fetchTickets } from "@/services/tickets.js";
import { extractApiErrors } from "@/config/axios.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { SafeBoundary } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";

export function MinimalTickets({ user, loading: externalLoading = false, onRefresh }) {
	const { t } = useTranslation();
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
				header: t("dawarat"),
				nowrap: false,
				cellClassName: "font-medium",
				render: (row) =>
					row.dawarat
						? `${row.dawarat.module ?? ""} ${row.dawarat.teacher?.user?.firstname ?? ""} ${row.dawarat.level?.year ?? ""} ${row.dawarat.level?.specialty ?? ""} ${row.dawarat.level?.education ?? ""}`.trim()
						: row.title || "—",
			},
			{
				key: "location",
				header: t("location"),
				render: (row) => row.location || "—",
			},
			{
				key: "seat",
				header: t("rowSeatHeader"),
				mono: true,
				render: (row) => row.seat_label || `${row.row ?? "—"} - ${row.seat ?? "—"}`,
			},
			{
				key: "price",
				header: t("price"),
				mono: true,
				render: (row) => formatCurrency((row.price ?? 0) - (row.discount ?? 0), "DZD"),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 2,
				render: (row) => {
					const isPaying = pay.actioningId === row.id;
					const isCanceling = cancel.actioningId === row.id;
					const isDeleting = deletingId === row.id;
					return (
						<>
							{row.status === "waiting" && (
								<IconButton
									tone="success"
									size="md"
									aria-label={t("payTicket")}
									dataLabel={`minimal-pay-ticket-${row.id}`}
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(row)}
								>
									<i className="fa-solid fa-check" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "waiting" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("cancelTicket")}
									dataLabel={`minimal-cancel-ticket-${row.id}`}
									loading={isCanceling}
									disabled={isAnyActioning}
									onClick={() => cancel(row)}
								>
									<i className="fa-solid fa-xmark" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "waiting" && (
								<IconButton
									tone="warning"
									size="md"
									aria-label={t("editTicket")}
									dataLabel={`minimal-edit-ticket-${row.id}`}
									disabled={isAnyActioning}
									onClick={() => showForm("edit", row)}
								>
									<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "canceled" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("deleteTicket")}
									dataLabel={`minimal-delete-ticket-${row.id}`}
									loading={isDeleting}
									disabled={isAnyActioning}
									onClick={() => handleDelete(row.id)}
								>
									<i className="fa-solid fa-trash" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "paid" && (
								<IconButton
									tone="neutral"
									size="md"
									aria-label={t("printTicket")}
									dataLabel={`minimal-print-ticket-${row.id}`}
									disabled={isAnyActioning}
									onClick={() => {
										setTicket(row);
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
		[pay, cancel, deletingId, isAnyActioning, showForm, handleDelete, t]
	);

	return (
		<SafeBoundary variant="section" title={t("studentTicketsError")}>
			<Dialog
				open={form}
				size="lg"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTicket") : t("ticketForm")}
				onClose={() => setForm(false)}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>
			<Dialog
				open={printTicket}
				size="md"
				closeLabel={t("close")}
				title={t("printTicket")}
				onClose={() => setPrintTicket(false)}
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>
			<DataTable
				columns={columns}
				data={tickets}
				rowKey={(row, idx) => row.id ?? idx}
				getRowTone={(row) =>
					row.status === "paid"
						? "default"
						: row.status === "waiting"
							? "warning"
							: "danger"
				}
				loading={Boolean(externalLoading || (isLoading && tickets.length === 0))}
				skeletonRows={5}
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				emptyMessage={t("noTicketsFound")}
			/>
		</SafeBoundary>
	);
}
