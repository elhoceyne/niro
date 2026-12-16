import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Banknote, Calendar, Download, RefreshCw, Ticket, Users } from "lucide-react";
import { extractApiErrors } from "@/config/axios.js";
import { TicketReceipt } from "@/Pages/Dawarat/Tickets/TicketReceipt";
import { DawaratSessions } from "./DawaratSessions";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { SessionTeachersDialog } from "../Sessions/SessionForm";
import { useDawaratDetail } from "@/hooks/useDawarat.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { TicketForm } from "../Tickets/TicketForm";
import {
	previewPayouts,
	fetchPayouts,
	settlePayout,
	voidPayout,
	exportPayoutsCsv,
} from "@/services/payouts.js";
import { downloadCsvRows } from "@/utils/exportCsv.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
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

const PAYMENT_METHOD_OPTIONS = [
	{ value: "cash", labelKey: "methodCash" },
	{ value: "bank_transfer", labelKey: "methodBankTransfer" },
	{ value: "ccp", labelKey: "methodCcp" },
	{ value: "card", labelKey: "methodCard" },
	{ value: "wallet", labelKey: "methodWallet" },
	{ value: "other", labelKey: "methodOther" },
];

function parseUtcDate(value) {
	if (!value) return null;
	const raw = String(value).trim();
	const normalized = /Z$|[+-]\d{2}:?\d{2}$/i.test(raw) ? raw : `${raw.replace(" ", "T")}Z`;
	const dt = new Date(normalized);
	return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatUtcWindow(startsAt, endsAt, locale) {
	if (!startsAt) return "—";
	const start = parseUtcDate(startsAt);
	const end = parseUtcDate(endsAt);
	if (!start) return String(startsAt);
	const datePart = new Intl.DateTimeFormat(locale, {
		dateStyle: "medium",
		timeStyle: "short",
		timeZone: "UTC",
	}).format(start);
	const endPart = end
		? new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone: "UTC" }).format(end)
		: "";
	return endPart ? `${datePart} – ${endPart}` : datePart;
}

function formatDateTimeLocal(value, locale) {
	if (!value) return "—";
	const dt = new Date(value);
	if (Number.isNaN(dt.getTime())) return String(value);
	return new Intl.DateTimeFormat(locale, {
		dateStyle: "medium",
		timeStyle: "short",
	}).format(dt);
}

function resolveRemainingPlaces(dawarat) {
	const capacity = Number(dawarat?.capacity ?? 0);
	const activeCount =
		dawarat?.tickets_count != null
			? Number(dawarat.tickets_count)
			: (dawarat?.tickets?.filter((tk) => tk.status !== "canceled").length ?? 0);
	const remaining =
		dawarat?.remaining_places != null
			? Number(dawarat.remaining_places)
			: Math.max(0, capacity - activeCount);
	return { capacity, remaining, activeCount };
}

export function DawaratPayoutsPanel({ dawaratId = null, onSettled }) {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const [previewRows, setPreviewRows] = useState([]);
	const [historyRows, setHistoryRows] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [settleTarget, setSettleTarget] = useState(null);
	const [paymentMethod, setPaymentMethod] = useState("cash");
	const [notes, setNotes] = useState("");
	const [settleError, setSettleError] = useState("");
	const [isSettling, setIsSettling] = useState(false);
	const [voidingId, setVoidingId] = useState(null);
	const settlingRef = useRef(false);
	const voidingRef = useRef(null);

	const loadData = useCallback(async () => {
		setIsLoading(true);
		setError("");
		const baseParams = {
			category: "dawarat_teacher",
			...(dawaratId ? { dawarat_id: dawaratId } : {}),
		};
		try {
			const [previewRes, historyRes] = await Promise.all([
				previewPayouts(baseParams),
				fetchPayouts(baseParams),
			]);
			setPreviewRows(Array.isArray(previewRes) ? previewRes : (previewRes?.data ?? []));
			setHistoryRows(Array.isArray(historyRes) ? historyRes : (historyRes?.data ?? []));
		} catch (err) {
			setError(extractApiErrors(err).message);
		} finally {
			setIsLoading(false);
		}
	}, [dawaratId]);

	useEffect(() => {
		loadData();
	}, [loadData]);

	const summaryTotals = useMemo(
		() =>
			previewRows.reduce(
				(acc, row) => ({
					gross: acc.gross + Number(row.gross_collected ?? 0),
					earned: acc.earned + Number(row.earned_total ?? 0),
					paid: acc.paid + Number(row.already_paid ?? 0),
					unpaid: acc.unpaid + Number(row.unpaid_balance ?? 0),
				}),
				{ gross: 0, earned: 0, paid: 0, unpaid: 0 }
			),
		[previewRows]
	);

	const openSettleDialog = useCallback((row) => {
		if (!row || Number(row.unpaid_balance ?? 0) <= 0 || !row.unpaid_items?.length) {
			return;
		}
		setSettleTarget(row);
		setPaymentMethod("cash");
		setNotes("");
		setSettleError("");
	}, []);

	const closeSettleDialog = () => {
		if (isSettling) return;
		setSettleTarget(null);
		setSettleError("");
	};

	const handleConfirmSettle = async (event) => {
		event.preventDefault();
		if (!settleTarget || settlingRef.current) return;
		if (Number(settleTarget.unpaid_balance ?? 0) <= 0 || !settleTarget.unpaid_items?.length) {
			return;
		}

		settlingRef.current = true;
		setIsSettling(true);
		setSettleError("");

		try {
			await settlePayout({
				category: "dawarat_teacher",
				recipient_key: settleTarget.recipient_key,
				recipient_type: settleTarget.recipient_type || "teacher",
				recipient_teacher_id: settleTarget.recipient_teacher_id || null,
				recipient_name: settleTarget.recipient_name,
				department_id: settleTarget.department_id || null,
				payment_method: paymentMethod,
				notes: notes.trim() || null,
				items: settleTarget.unpaid_items,
			});
			notifySuccess(t("payoutSettledSuccess"));
			setSettleTarget(null);
			await loadData();
			await onSettled?.();
		} catch (err) {
			const msg = extractApiErrors(err).message;
			setSettleError(msg);
			notifyError(msg);
		} finally {
			settlingRef.current = false;
			setIsSettling(false);
		}
	};

	const handleVoidPayout = useCallback(
		async (payout) => {
			if (!payout?.id || voidingRef.current) return;
			const confirmed = await confirmAction({
				title: t("voidPayoutConfirmTitle"),
				text: t("voidPayoutConfirmText"),
				confirmText: t("voidPayout"),
				cancelText: t("cancel"),
			});
			if (!confirmed) return;

			voidingRef.current = payout.id;
			setVoidingId(payout.id);
			try {
				await voidPayout(payout.id);
				notifySuccess(t("payoutVoidedSuccess"));
				await loadData();
				await onSettled?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				voidingRef.current = null;
				setVoidingId(null);
			}
		},
		[loadData, onSettled, t]
	);

	const handleExportPreviewCsv = () => {
		const headers = [
			t("roleTeacher"),
			t("grossCollected"),
			t("earnedTotal"),
			t("alreadyPaid"),
			t("unpaidBalance"),
		];
		const rows = previewRows.map((row) => [
			row.recipient_name ?? "",
			Number(row.gross_collected ?? 0).toFixed(2),
			Number(row.earned_total ?? 0).toFixed(2),
			Number(row.already_paid ?? 0).toFixed(2),
			Number(row.unpaid_balance ?? 0).toFixed(2),
		]);
		downloadCsvRows(
			dawaratId ? `dawarat-${dawaratId}-teacher-payouts.csv` : "dawarat-teacher-payouts-preview.csv",
			headers,
			rows
		);
	};

	const handleExportHistoryCsv = async () => {
		const fallbackName = dawaratId
			? `dawarat-${dawaratId}-payout-history.csv`
			: "dawarat-payout-history.csv";
		try {
			await exportPayoutsCsv(
				{
					category: "dawarat_teacher",
					...(dawaratId ? { dawarat_id: dawaratId } : {}),
				},
				fallbackName
			);
		} catch {
			const headers = [
				t("referenceCode"),
				t("roleTeacher"),
				t("grossCollected"),
				t("payoutAmount"),
				t("paymentMethod"),
				t("status"),
				t("paidAt"),
				t("notes"),
			];
			const rows = historyRows.map((row) => [
				row.reference_code ?? "",
				row.recipient_name ?? "",
				Number(row.gross_amount ?? 0).toFixed(2),
				Number(row.payout_amount ?? 0).toFixed(2),
				row.payment_method ?? "",
				row.status ?? "",
				row.paid_at ?? "",
				row.notes ?? "",
			]);
			downloadCsvRows(fallbackName, headers, rows);
		}
	};

	const previewColumns = useMemo(
		() => [
			{
				key: "recipient_name",
				header: t("roleTeacher"),
				cellClassName: "font-medium",
				accessor: "recipient_name",
			},
			{
				key: "gross_collected",
				header: t("grossCollected"),
				mono: true,
				render: (row) => formatCurrency(row.gross_collected ?? 0, "DZD"),
			},
			{
				key: "earned_total",
				header: t("earnedTotal"),
				mono: true,
				render: (row) => formatCurrency(row.earned_total ?? 0, "DZD"),
			},
			{
				key: "already_paid",
				header: t("alreadyPaid"),
				mono: true,
				render: (row) => formatCurrency(row.already_paid ?? 0, "DZD"),
			},
			{
				key: "unpaid_balance",
				header: t("unpaidBalance"),
				mono: true,
				render: (row) => {
					const unpaid = Number(row.unpaid_balance ?? 0);
					return (
						<StatusBadge tone={unpaid > 0 ? "warning" : "success"}>
							<span className="font-mono-num">{formatCurrency(unpaid, "DZD")}</span>
						</StatusBadge>
					);
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (row) => {
					const canSettle = Number(row.unpaid_balance ?? 0) > 0 && Boolean(row.unpaid_items?.length);
					return (
						<ActionButton
							type="button"
							variant={canSettle ? "primary" : "secondary"}
							size="sm"
							dataLabel={`settle-payout-btn-${row.recipient_key || row.recipient_teacher_id}`}
							disabled={!canSettle || isSettling}
							onClick={() => openSettleDialog(row)}
						>
							<i className="fa-solid fa-money-bill-wave text-xs" aria-hidden="true" />
							<span>{t("settlePayout")}</span>
						</ActionButton>
					);
				},
			},
		],
		[isSettling, openSettleDialog, t]
	);

	const historyColumns = useMemo(
		() => [
			{
				key: "reference_code",
				header: t("referenceCode"),
				mono: true,
				cellClassName: "font-medium",
				accessor: "reference_code",
			},
			{
				key: "recipient_name",
				header: t("roleTeacher"),
				accessor: "recipient_name",
			},
			{
				key: "gross_amount",
				header: t("grossCollected"),
				mono: true,
				render: (row) => formatCurrency(row.gross_amount ?? 0, "DZD"),
			},
			{
				key: "payout_amount",
				header: t("payoutAmount"),
				mono: true,
				render: (row) => formatCurrency(row.payout_amount ?? 0, "DZD"),
			},
			{
				key: "payment_method",
				header: t("paymentMethod"),
				render: (row) => {
					const match = PAYMENT_METHOD_OPTIONS.find((m) => m.value === row.payment_method);
					return match ? t(match.labelKey) : row.payment_method || "—";
				},
			},
			{
				key: "status",
				header: t("status"),
				render: (row) => (
					<StatusBadge tone={row.status === "paid" ? "success" : "danger"}>
						{row.status === "voided" ? t("payoutStatusVoided") : translateStatus(row.status)}
					</StatusBadge>
				),
			},
			{
				key: "paid_at",
				header: t("paidAt"),
				mono: true,
				render: (row) => formatDateTimeLocal(row.paid_at, dateLocale),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (row) =>
					row.status === "paid" ? (
						<IconButton
							tone="danger"
							size="md"
							aria-label={t("voidPayout")}
							dataLabel={`void-payout-btn-${row.id}`}
							loading={voidingId === row.id}
							disabled={Boolean(voidingId)}
							onClick={() => handleVoidPayout(row)}
						>
							<i className="fa-solid fa-rotate-left" aria-hidden="true" />
						</IconButton>
					) : null,
			},
		],
		[dateLocale, handleVoidPayout, t, voidingId]
	);

	return (
		<div className="flex w-full flex-col gap-4">
			<Dialog
				open={Boolean(settleTarget)}
				onClose={closeSettleDialog}
				size="lg"
				closeLabel={t("close")}
				title={t("settlePayout")}
				subtitle={settleTarget?.recipient_name}
				dataLabel="settle-dawarat-payout-dialog"
				footer={
					<>
						<ActionButton
							type="button"
							variant="secondary"
							size="md"
							dataLabel="cancel-settle-payout"
							onClick={closeSettleDialog}
							disabled={isSettling}
						>
							{t("cancel")}
						</ActionButton>
						<ActionButton
							type="submit"
							form="settle-dawarat-payout-form"
							variant="primary"
							size="md"
							dataLabel="confirm-settle-payout"
							loading={isSettling}
							loadingText={t("settling")}
							disabled={
								isSettling ||
								!settleTarget ||
								Number(settleTarget.unpaid_balance ?? 0) <= 0 ||
								!settleTarget.unpaid_items?.length
							}
						>
							{t("confirmSettlePayout")}
						</ActionButton>
					</>
				}
			>
				{settleTarget ? (
					<form id="settle-dawarat-payout-form" onSubmit={handleConfirmSettle} className="space-y-4">
						<FormErrorBanner message={settleError} />

						<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
							<div>
								<p className="text-xs text-muted">{t("roleTeacher")}</p>
								<p className="text-sm font-semibold text-foreground">{settleTarget.recipient_name}</p>
							</div>
							<div className="text-end">
								<p className="text-xs text-muted">{t("payoutAmount")}</p>
								<p className="font-mono-num text-lg font-bold text-primary">
									{formatCurrency(settleTarget.unpaid_balance ?? 0, "DZD")}
								</p>
							</div>
						</div>

						<div className="space-y-2">
							<p className="text-xs font-medium text-foreground">{t("payoutBreakdown")}</p>
							<div className="max-h-48 space-y-1.5 overflow-y-auto rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3">
								{(settleTarget.unpaid_items ?? []).map((item, idx) => (
									<div
										key={`${item.source_id}-${idx}`}
										className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-xs"
									>
										<div className="min-w-0">
											<p className="font-medium text-foreground">{item.dawarat_name || t("dawarat")}</p>
											{item.session_starts_at ? (
												<p className="font-mono-num text-[11px] text-muted">
													{formatUtcWindow(item.session_starts_at, null, dateLocale)}
												</p>
											) : null}
										</div>
										<div className="flex items-center gap-2">
											<StatusBadge tone="neutral">
												{item.cut_type === "fixed" ? t("cutTypeFixed") : t("cutTypePercentage")}
											</StatusBadge>
											<span className="font-mono-num font-semibold text-foreground">
												{formatCurrency(item.payout_amount ?? 0, "DZD")}
											</span>
										</div>
									</div>
								))}
							</div>
						</div>

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<div>
								<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-payout-method">
									{t("paymentMethod")}
								</label>
								<select
									id="dawarat-payout-method"
									data-label="dawarat-payout-method"
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={paymentMethod}
									onChange={(e) => setPaymentMethod(e.target.value)}
								>
									{PAYMENT_METHOD_OPTIONS.map((opt) => (
										<option key={opt.value} value={opt.value}>
											{t(opt.labelKey)}
										</option>
									))}
								</select>
							</div>
							<div>
								<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-payout-notes">
									{t("notes")}
								</label>
								<input
									id="dawarat-payout-notes"
									type="text"
									data-label="dawarat-payout-notes"
									placeholder={t("payoutNotesPlaceholder")}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={notes}
									onChange={(e) => setNotes(e.target.value)}
								/>
							</div>
						</div>
					</form>
				) : null}
			</Dialog>

			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
					<p className="text-xs text-muted">{t("grossCollected")}</p>
					<p className="font-mono-num mt-1 text-base font-semibold text-foreground">
						{formatCurrency(summaryTotals.gross, "DZD")}
					</p>
				</div>
				<div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
					<p className="text-xs text-muted">{t("earnedTotal")}</p>
					<p className="font-mono-num mt-1 text-base font-semibold text-foreground">
						{formatCurrency(summaryTotals.earned, "DZD")}
					</p>
				</div>
				<div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
					<p className="text-xs text-muted">{t("alreadyPaid")}</p>
					<p className="font-mono-num mt-1 text-base font-semibold text-emerald-700 dark:text-emerald-400">
						{formatCurrency(summaryTotals.paid, "DZD")}
					</p>
				</div>
				<div className="rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5">
					<p className="text-xs text-muted">{t("unpaidBalance")}</p>
					<p className="font-mono-num mt-1 text-base font-semibold text-amber-700 dark:text-amber-400">
						{formatCurrency(summaryTotals.unpaid, "DZD")}
					</p>
				</div>
			</div>

			<DataTable
				title={t("dawaratTeacherPayouts")}
				subtitle={t("dawaratTeacherPayoutsSub")}
				dataLabel="dawarat-payouts-preview"
				headerActions={
					<>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							dataLabel="refresh-dawarat-payouts"
							onClick={loadData}
							disabled={isLoading}
						>
							<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
							<span>{t("commonRetry")}</span>
						</ActionButton>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							dataLabel="export-dawarat-payouts-csv"
							onClick={handleExportPreviewCsv}
							disabled={previewRows.length === 0}
						>
							<Download className="h-3.5 w-3.5" aria-hidden="true" />
							<span>{t("exportExcelCsv")}</span>
						</ActionButton>
					</>
				}
				columns={previewColumns}
				data={previewRows}
				rowKey={(row, idx) => row.recipient_key ?? idx}
				loading={isLoading}
				skeletonRows={3}
				error={error}
				onRetry={loadData}
				retryLabel={t("commonRetry")}
				emptyMessage={t("noPayoutPreviewFound")}
			/>

			<DataTable
				title={t("payoutHistory")}
				dataLabel="dawarat-payouts-history"
				headerActions={
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						dataLabel="export-payout-history-csv"
						onClick={handleExportHistoryCsv}
						disabled={historyRows.length === 0}
					>
						<Download className="h-3.5 w-3.5" aria-hidden="true" />
						<span>{t("exportExcelCsv")}</span>
					</ActionButton>
				}
				columns={historyColumns}
				data={historyRows}
				rowKey={(row, idx) => row.id ?? idx}
				loading={isLoading}
				skeletonRows={3}
				emptyMessage={t("noPayoutHistoryFound")}
			/>
		</div>
	);
}

export function InfoDawarat({ id }) {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { dawarat, isLoading, error, reload } = useDawaratDetail(id, { include: "workspace" });
	const [option, setOption] = useState("tickets");
	const [ticket, setTicket] = useState(null);
	const [form, setForm] = useState(false);
	const [method, setMethod] = useState("add");
	const [printTicket, setPrintTicket] = useState(false);
	const [editingSession, setEditingSession] = useState(null);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const dawaratTabs = useMemo(
		() => [
			{ id: "tickets", label: t("dawaratTickets"), icon: Ticket, dataLabel: "dawarat-tab-tickets" },
			{ id: "sessions", label: t("dawaratSessions"), icon: Calendar, dataLabel: "dawarat-tab-sessions" },
			{ id: "editing_sessions", label: t("editDawaratSessions"), icon: Users, dataLabel: "dawarat-tab-editing-sessions" },
			{ id: "payouts", label: t("dawaratTeacherPayouts"), icon: Banknote, dataLabel: "dawarat-tab-payouts" },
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

	const { capacity, remaining } = resolveRemainingPlaces(dawarat);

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
									dataLabel={`info-pay-ticket-${row.id}`}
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
									dataLabel={`info-cancel-ticket-${row.id}`}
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
									dataLabel={`info-edit-ticket-${row.id}`}
									disabled={isAnyActioning}
									onClick={() => showForm("edit", { ...row, dawarat: row.dawarat ?? dawarat })}
								>
									<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
								</IconButton>
							)}
							{row.status === "canceled" && (
								<IconButton
									tone="danger"
									size="md"
									aria-label={t("deleteTicket")}
									dataLabel={`info-delete-ticket-${row.id}`}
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
									dataLabel={`dawarat-print-ticket-${row.id}`}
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
		[pay, cancel, deletingId, isAnyActioning, showForm, handleDelete, dawarat, t]
	);

	const sessionColumns = useMemo(
		() => [
			{
				key: "schedule",
				header: t("schedule"),
				mono: true,
				render: (row) => formatUtcWindow(row.starts_at, row.ends_at, dateLocale),
			},
			{
				key: "repeating",
				header: t("type"),
				render: (row) => (
					<StatusBadge tone={row.repeating === "once" ? "primary" : "neutral"}>
						{row.repeating === "once" ? t("oneTime") : translateStatus(row.repeating)}
					</StatusBadge>
				),
			},
			{
				key: "session_teachers",
				header: t("sessionTeachers"),
				nowrap: false,
				render: (row) => {
					const list = row.session_teachers ?? [];
					if (list.length === 0) {
						return <span className="text-xs text-muted">{t("noSessionTeachers")}</span>;
					}
					return (
						<div className="flex flex-wrap gap-1.5">
							{list.map((st) => {
								const name =
									[st.teacher?.user?.firstname, st.teacher?.user?.lastname]
										.filter(Boolean)
										.join(" ")
										.trim() || t("roleTeacher");
								const cutLabel =
									st.cut_type === "fixed"
										? formatCurrency(st.cut_value ?? 0, "DZD")
										: `${st.cut_value ?? 0}%`;
								return (
									<StatusBadge key={st.id ?? st.teacher_id} tone="info">
										<span>{name}</span>
										<span className="font-mono-num opacity-85">({cutLabel})</span>
									</StatusBadge>
								);
							})}
						</div>
					);
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (row) => (
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						dataLabel={`assign-session-teachers-${row.id}`}
						onClick={() => setEditingSession(row)}
					>
						<i className="fa-solid fa-user-plus text-xs" aria-hidden="true" />
						<span>{t("assignTeachers")}</span>
					</ActionButton>
				),
			},
		],
		[dateLocale, t, dawarat, isAnyActioning]
	);

	return (
		<SafeBoundary variant="section" title={t("dawaratDetailsError")} onReset={reload}>
			<Dialog
				open={form}
				onClose={hideForm}
				size="lg"
				dataLabel="info-ticket-form-dialog"
				closeLabel={t("close")}
				title={method === "edit" ? t("editTicket") : t("ticketForm")}
			>
				<TicketForm action={method} data={ticket} hide={hideForm} getDawarat={reload} />
			</Dialog>

			<Dialog
				open={printTicket}
				onClose={() => setPrintTicket(false)}
				size="md"
				dataLabel="info-ticket-receipt-dialog"
				closeLabel={t("close")}
				title={t("printTicket")}
			>
				<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
			</Dialog>

			<SessionTeachersDialog
				open={Boolean(editingSession)}
				onClose={() => setEditingSession(null)}
				session={editingSession}
				onSaved={reload}
			/>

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
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4">
						<div className="min-w-0 space-y-1">
							<div className="flex flex-wrap items-center gap-2">
								<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
								<span className="text-sm font-semibold text-foreground">
									{[dawarat?.module, dawarat?.name].filter(Boolean).join(" — ") || t("dawarat")}
								</span>
							</div>
							<p className="text-xs text-muted">
								{[dawarat?.teacher?.user?.firstname, dawarat?.teacher?.user?.lastname]
									.filter(Boolean)
									.join(" ")}{" "}
								{dawarat?.level
									? `• ${[dawarat.level.year, dawarat.level.education, dawarat.level.specialty].filter(Boolean).join(" ")}`
									: ""}
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<StatusBadge tone="neutral">
								<span className="font-mono-num">
									{t("fixedSessionsCount")}: {dawarat?.nb_session ?? 0}
								</span>
							</StatusBadge>
							<StatusBadge tone={remaining > 5 ? "success" : remaining > 0 ? "warning" : "danger"}>
								<span className="font-mono-num" data-label="dawarat-available-places">
									{t("availablePlaces")}: {remaining} / {capacity}
								</span>
							</StatusBadge>
							<StatusBadge tone="info">
								<span className="font-mono-num">
									{dawarat?.teacher_cut_type === "fixed"
										? `${t("cutTypeFixed")}: ${formatCurrency(dawarat?.teacher_fixed_cut ?? 0, "DZD")}`
										: `${t("percentage")}: ${dawarat?.percentage ?? 0}%`}
								</span>
							</StatusBadge>
						</div>
					</div>

					<div className="flex flex-wrap items-center justify-between gap-3">
						<SegmentedTabs
							items={dawaratTabs}
							activeId={option}
							onChange={(nextTab) => {
								setOption(nextTab);
								if (nextTab === "sessions" || nextTab === "tickets") {
									reload();
								}
							}}
						/>
					</div>

					{option === "tickets" ? (
						<DataTable
							dataLabel="info-dawarat-tickets-table"
							title={t("tickets")}
							headerActions={
								<ActionButton
									variant="primary"
									size="sm"
									dataLabel="info-add-ticket-btn"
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
						<div className="flex flex-col gap-4">
							<DataTable
								title={t("sessionTeachers")}
								subtitle={t("oneTimeWorkshopSessionsSub")}
								dataLabel="info-dawarat-session-teachers"
								columns={sessionColumns}
								data={dawarat?.sessions ?? []}
								rowKey={(row, idx) => row.id ?? idx}
								loading={isLoading}
								skeletonRows={3}
								emptyMessage={t("noSessionsScheduled")}
							/>
							<DawaratSessions dawarat={dawarat} />
						</div>
					) : option === "editing_sessions" ? (
						<ProgramEditing defaultGroup={dawarat} />
					) : option === "payouts" ? (
						<DawaratPayoutsPanel dawaratId={dawarat?.id} onSettled={reload} />
					) : null}
				</div>
			)}
		</SafeBoundary>
	);
}
