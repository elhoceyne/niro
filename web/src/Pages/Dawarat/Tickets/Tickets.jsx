import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { useTickets, useDeleteTicket, usePayTicket, useCancelTicket } from "@/hooks/useTickets.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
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
	const { t } = useTranslation();
	const [ticket, setTicket] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const ticketsQuery = useTickets({
		page: currentPage,
		sortBy,
		sortDirection,
		search,
		group_id,
		student_id,
	});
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
			setCurrentPage(1);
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
				header: t("dawarat"),
				nowrap: false,
				cellClassName: "font-medium",
				render: (row) => formatDawaratLabel(row),
			},
			{
				key: "student",
				header: t("roleStudent"),
				render: (row) =>
					[row?.student?.user?.firstname, row?.student?.user?.lastname]
						.filter(Boolean)
						.join(" ") || "—",
			},
			{
				key: "seat",
				header: t("rowSeatHeader"),
				cellClassName: "text-xs text-muted",
				render: (row) => row.seat_label || (row.row != null && row.seat != null ? `${row.row + 1} - ${row.seat + 1}` : "—"),
			},
			{
				key: "status",
				header: t("status"),
				sortable: true,
				render: (row) => (
					<StatusBadge tone={TICKET_STATUS_TONES[row.status] || "neutral"}>
						{row.status ? translateStatus(row.status) : "—"}
					</StatusBadge>
				),
			},
			{
				key: "price",
				header: t("price"),
				sortable: true,
				mono: true,
				render: (row) => formatCurrency(row.price ?? 0, "DZD"),
			},
			{
				key: "discount",
				header: t("discount"),
				sortable: true,
				mono: true,
				render: (row) => formatCurrency(row.discount ?? 0, "DZD"),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 3,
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
									dataLabel={`pay-ticket-${row.id}`}
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(row)}
								>
									<i className="fa-solid fa-check inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "waiting" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("cancelTicket")}
									dataLabel={`cancel-ticket-${row.id}`}
									loading={isCanceling}
									disabled={isAnyActioning}
									onClick={() => cancel(row)}
								>
									<i className="fa-solid fa-xmark inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "waiting" && (
								<IconButton
									tone="warning"
									size="md"
									aria-label={t("editTicket")}
									dataLabel={`edit-ticket-${row.id}`}
									disabled={isAnyActioning}
									onClick={() => showForm("edit", row)}
								>
									<i className="fa-solid fa-pen-to-square inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "canceled" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("deleteTicket")}
									dataLabel={`delete-ticket-${row.id}`}
									loading={isDeleting}
									disabled={isAnyActioning}
									onClick={() => deleteTicket(row.id)}
								>
									<i className="fa-solid fa-trash inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "paid" && (
								<IconButton
									tone="neutral"
									size="md"
									aria-label={t("printTicket")}
									dataLabel={`print-ticket-${row.id}`}
									disabled={isAnyActioning}
									onClick={() => {
										setTicket(row);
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
		[pay, cancel, deleteTicket, deletingId, isAnyActioning, showForm, t]
	);

	const editSubtitle = ticket
		? [ticket?.dawarat?.module, ticket?.student?.user?.firstname].filter(Boolean).join(" — ") || undefined
		: undefined;

	return (
		<SafeBoundary variant="section" title={t("ticketsError")}>
			<Dialog
				open={form}
				size="xl"
				dataLabel="ticket-form-dialog"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTicket") : t("addTicket")}
				subtitle={
					method === "edit"
						? editSubtitle
						: t("addTicketSubtitle")
				}
				onClose={hide}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>

			<Dialog
				open={printTicket}
				size="md"
				dataLabel="ticket-receipt-dialog"
				closeLabel={t("close")}
				title={t("printTicket")}
				subtitle={ticket?.student?.user?.firstname || undefined}
				onClose={() => setPrintTicket(false)}
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>

			<DataTable
				dataLabel="dawarat-tickets-table"
				title={t("tickets")}
				subtitle={t("ticketsPageSubtitle")}
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						dataLabel="add-ticket-btn"
						onClick={() => showForm("add")}
					>
						<i className="fa-solid fa-plus inline-flex items-center justify-center leading-none" aria-hidden="true" />
						<span>{t("addTicket")}</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder={t("ticketsSearchPlaceholder")}
				searchId="tickets-search"
				columns={columns}
				data={optimisticTickets ?? []}
				rowKey={(row, idx) => row.id ?? idx}
				getRowTone={(row) =>
					row.status === "waiting"
						? "warning"
						: row.status === "canceled"
							? "danger"
							: "default"
				}
				loading={ticketsQuery.isLoading && optimisticTickets.length === 0}
				skeletonRows={6}
				error={ticketsQuery.error}
				onRetry={ticketsQuery.reload}
				retryLabel={t("commonRetry")}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				emptyTitle={t("noTicketsFound")}
				emptyDescription={
					search
						? t("noTicketsMatch")
						: t("noTicketsEmptyDesc")
				}
				emptyActionLabel={search ? undefined : t("addTicket")}
				onEmptyAction={search ? undefined : () => showForm("add")}
				pagination={{
					currentPage,
					totalPages: ticketsQuery.totalPages,
					onPageChange: setCurrentPage,
					disabled: ticketsQuery.isLoading,
				}}
			/>
		</SafeBoundary>
	);
}
