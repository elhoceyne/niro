import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { TicketReceipt } from "@/Pages/Dawarat/Tickets/TicketReceipt";
import { DawaratSessions } from "./DawaratSessions";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { useDawaratDetail } from "@/hooks/useDawarat.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { TicketForm } from "../Tickets/TicketForm";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { ActionButton, DetailSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";

const TICKET_STATUS_TONES = {
	paid: "success",
	waiting: "warning",
	canceled: "danger",
};

export function InfoDawarat({ id }) {
	const { t } = useTranslation();
	const { dawarat, isLoading, error, reload } = useDawaratDetail(id, { include: "workspace" });
	const [option, setOption] = useState("tickets");
	const [ticket, setTicket] = useState(null);
	const [form, setForm] = useState(false);
	const [method, setMethod] = useState("add");
	const [printTicket, setPrintTicket] = useState(false);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const dawaratTabs = useMemo(
		() => [
			{ id: "tickets", label: t("dawaratTickets") },
			{ id: "sessions", label: t("dawaratSessions") },
			{ id: "editing_sessions", label: t("editDawaratSessions") },
		],
		[t]
	);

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
				header: t("roleStudent"),
				cellClassName: "font-medium",
				render: (row) => row?.student?.user?.firstname || "—",
			},
			{
				key: "status",
				header: t("status"),
				render: (row) => (
					<StatusBadge tone={TICKET_STATUS_TONES[row.status] || "neutral"}>
						{translateStatus(row.status)}
					</StatusBadge>
				),
			},
			{
				key: "price",
				header: t("price"),
				mono: true,
				render: (row) => formatCurrency(row.price ?? 0, "DZD"),
			},
			{
				key: "discount",
				header: t("discount"),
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
									aria-label={t("markTicketPaid")}
									title={t("pay")}
									loading={isPaying}
									disabled={isAnyActioning}
									onClick={() => pay(row)}
								>
									<i className="fa-solid fa-check" aria-hidden="true" />
								</IconButton>
							)}
							{(row.status === "waiting" || row.status === "paid") && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("cancelTicket")}
									title={t("cancel")}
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
									title={t("edit")}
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
									title={t("delete")}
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
									title={t("print")}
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
		<SafeBoundary variant="section" title={t("dawaratDetailsError")} onReset={reload}>
			<Dialog
				open={form}
				onClose={hideForm}
				size="lg"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTicket") : t("ticketForm")}
			>
				<TicketForm action={method} data={ticket} hide={hideForm} getDawarat={reload} />
			</Dialog>

			<Dialog
				open={printTicket}
				onClose={() => setPrintTicket(false)}
				size="md"
				closeLabel={t("close")}
				title={t("printTicket")}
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
							{t("commonRetry")}
						</ActionButton>
					</div>
				</div>
			) : (
				<div className="flex w-full flex-col gap-4">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<SegmentedTabs
							items={dawaratTabs}
							activeId={option}
							onChange={setOption}
						/>
					</div>

					{option === "tickets" ? (
						<DataTable
							title={t("tickets")}
							headerActions={
								<ActionButton
									variant="primary"
									size="sm"
									onClick={() => showForm("add", { dawarat })}
								>
									<i className="fa-solid fa-plus" aria-hidden="true" />
									<span>{t("addTicket")}</span>
								</ActionButton>
							}
							columns={ticketColumns}
							data={dawarat?.tickets ?? []}
							rowKey={(row, idx) => row.id ?? idx}
							getRowTone={(row) =>
								row.status === "paid"
									? "default"
									: row.status === "waiting"
										? "warning"
										: row.status === "canceled"
											? "danger"
											: "default"
							}
							loading={isLoading}
							skeletonRows={5}
							error={error}
							onRetry={reload}
							retryLabel={t("commonRetry")}
							emptyMessage={t("noTicketsFound")}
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
