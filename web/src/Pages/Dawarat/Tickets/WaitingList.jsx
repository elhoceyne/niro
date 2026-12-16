import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { TicketForm } from "./TicketForm";
import { useCancelTicket, useDeleteTicket, usePayTicket, useWaitingTickets } from "@/hooks/useTickets.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

const TICKET_STATUS_TONES = {
	paid: "success",
	waiting: "warning",
	canceled: "danger",
};

export function WaitingList() {
	const { t } = useTranslation();
	const [ticket, setTicket] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);

	const { tickets, totalPages, isLoading, error, reload } = useWaitingTickets({
		page: currentPage,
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
				render: (row) => {
					const label = [
						row.dawarat?.module,
						row.dawarat?.teacher?.user?.firstname,
						row.dawarat?.level?.year,
						row.dawarat?.level?.specialty,
						row.dawarat?.level?.education,
					]
						.filter(Boolean)
						.join(" ");
					return label || row.title || "—";
				},
			},
			{
				key: "student",
				header: t("roleStudent"),
				render: (row) => {
					const name = [row.student?.user?.firstname, row.student?.user?.lastname]
						.filter(Boolean)
						.join(" ");
					return name || "—";
				},
			},
			{
				key: "status",
				header: t("status"),
				sortable: true,
				render: (row) => (
					<StatusBadge tone={TICKET_STATUS_TONES[row.status] || "neutral"} className="capitalize">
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
									dataLabel={`waiting-pay-ticket-${row.id}`}
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(row)}
								>
									<i className="fa-solid fa-check inline-flex items-center justify-center leading-none" aria-hidden="true" />
								</IconButton>
							)}
							{(row.status === "waiting" || row.status === "paid") && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("cancelTicket")}
									dataLabel={`waiting-cancel-ticket-${row.id}`}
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
									dataLabel={`waiting-edit-ticket-${row.id}`}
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
									dataLabel={`waiting-delete-ticket-${row.id}`}
									loading={isDeleting}
									disabled={isAnyActioning}
									onClick={() => handleDelete(row.id)}
								>
									<i className="fa-solid fa-trash inline-flex items-center justify-center leading-none" aria-hidden="true" />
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
		<SafeBoundary variant="section" title={t("waitingListError")} onReset={reload}>
			<Dialog
				open={form}
				size="lg"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTicket") : t("ticketForm")}
				subtitle={
					method === "edit"
						? t("editWaitingTicketSub")
						: t("addWaitingTicketSub")
				}
				onClose={closeModal}
			>
				<TicketForm action={method} data={ticket} hide={hide} />
			</Dialog>

			<DataTable
				dataLabel="dawarat-waiting-list-table"
				title={t("waitingList")}
				subtitle={t("waitingListSubtitle")}
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						dataLabel="add-waiting-ticket-btn"
						onClick={() => showForm("add")}
					>
						<i className="fa-solid fa-plus inline-flex items-center justify-center leading-none" aria-hidden="true" />
						<span>{t("add")}</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder={t("waitingListSearchPlaceholder")}
				searchId="waiting-list-search"
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading && tickets.length === 0}
				skeletonRows={6}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={tickets}
				rowKey={(row, idx) => row.id ?? idx}
				emptyTitle={t("noWaitingTicketsFound")}
				emptyDescription={
					search
						? t("noWaitingTicketsMatch")
						: t("noWaitingTicketsEmptyDesc")
				}
				emptyActionLabel={search ? undefined : t("addTicket")}
				onEmptyAction={search ? undefined : () => showForm("add")}
				pagination={{
					currentPage,
					totalPages,
					onPageChange: setCurrentPage,
					disabled: isLoading,
				}}
			/>
		</SafeBoundary>
	);
}
