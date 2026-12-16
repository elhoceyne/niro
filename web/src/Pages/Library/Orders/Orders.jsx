import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Ban, DollarSign, Info, Plus, Receipt, Trash2, Wallet } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useOrders } from "@/hooks/useOrders.js";
import { payOrder, fetchOrderReceipt, updateOrder, deleteOrder } from "@/services/orders.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { Form } from "./Form";
import { OrderReceipt } from "./OrderReceipt";

function formatDateTime(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function getStatusTone(status) {
	if (status === "paid") return "success";
	if (status === "canceled") return "danger";
	if (status === "pending") return "warning";
	return "neutral";
}

function formatOrderClientName(o) {
	return (
		[o.client?.user?.firstname, o.client?.user?.lastname].filter(Boolean).join(" ") ||
		o.client?.name ||
		"—"
	);
}

function formatOrderPhones(o) {
	const raw = o.client?.user?.phone_numbers ?? o.client?.user?.phone_num;
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw ? String(raw) : "";
}

function OrdersTable({ displayOrders = [], isLoading = false, error = null, onReload }) {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const [form, setForm] = useState(false);
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [search, setSearch] = useState("");
	const [actioningId, setActioningId] = useState(null);
	const actioningRef = useRef(null);
	const navigate = useNavigate();

	const pay = useCallback(
		async (o) => {
			if (!o?.id || actioningRef.current !== null) return;

			const confirmed = await confirmAction({
				title: t("confirmPaymentTitle"),
				text: t("confirmPayOrderText", { amount: formatCurrency(o.total ?? 0, "DZD") }),
				confirmText: t("yesPayOrder"),
				cancelText: t("cancel"),
				icon: "question",
				confirmButtonColor: "#16a34a",
			});
			if (!confirmed) return;

			actioningRef.current = o.id;
			setActioningId(o.id);
			try {
				const res = await payOrder(o.id, { total: o.total });
				setReceipt(res?.receipt ?? res?.order ?? {});
				setOrder(res?.order ?? {});
				setReceiptForm(true);
				notifySuccess(t("orderPaidSuccess"));
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload, t]
	);

	const print = useCallback(async (o) => {
		if (!o?.id || actioningRef.current !== null) return;

		actioningRef.current = o.id;
		setActioningId(o.id);
		try {
			const res = await fetchOrderReceipt(o.id);
			setReceipt(res?.receipt ?? {});
			setOrder(res?.order ?? {});
			setReceiptForm(true);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			actioningRef.current = null;
			setActioningId(null);
		}
	}, []);

	const cancelOrder = useCallback(
		async (id) => {
			if (!id || actioningRef.current !== null) return;

			const confirmed = await confirmAction({
				title: t("cancelOrderTitle"),
				text: t("cancelOrderConfirmText"),
				confirmText: t("yesCancelOrder"),
				cancelText: t("cancel"),
				confirmButtonColor: "#d97706",
			});
			if (!confirmed) return;

			actioningRef.current = id;
			setActioningId(id);
			try {
				await updateOrder(id, { action: "canceled" });
				notifySuccess(t("orderCanceledSuccess"));
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload, t]
	);

	const destroy = useCallback(
		async (id) => {
			if (!id || actioningRef.current !== null) return;

			const confirmed = await confirmAction({
				title: t("deleteOrderTitle"),
				text: t("deleteOrderConfirmText"),
				confirmText: t("yesDeleteIt"),
				cancelText: t("cancel"),
			});
			if (!confirmed) return;

			actioningRef.current = id;
			setActioningId(id);
			try {
				await deleteOrder(id);
				notifySuccess(t("orderDeletedSuccess"));
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload, t]
	);

	const filteredOrders = useMemo(() => {
		const term = search.trim().toLowerCase();
		if (!term) return displayOrders;
		return displayOrders.filter((o) => {
			const name = formatOrderClientName(o).toLowerCase();
			const phone = formatOrderPhones(o).toLowerCase();
			const status = (o.status ?? "").toLowerCase();
			const total = String(o.total ?? "").toLowerCase();
			return name.includes(term) || phone.includes(term) || status.includes(term) || total.includes(term);
		});
	}, [displayOrders, search]);

	const columns = useMemo(
		() => [
			{
				key: "client",
				header: t("clientName"),
				cellClassName: "font-semibold",
				render: (o) => formatOrderClientName(o),
			},
			{
				key: "phone",
				header: t("contactPhoneNumber"),
				mono: true,
				cellClassName: "text-muted",
				render: (o) => formatOrderPhones(o) || "—",
			},
			{
				key: "total",
				header: t("total"),
				mono: true,
				cellClassName: "font-semibold",
				render: (o) =>
					o.total !== null && o.total !== undefined
						? formatCurrency(o.total, "DZD")
						: "—",
			},
			{
				key: "status",
				header: t("status"),
				render: (o) => (
					<StatusBadge tone={getStatusTone(o.status)} className="capitalize">
						{translateStatus(o.status)}
					</StatusBadge>
				),
			},
			{
				key: "date",
				header: t("date"),
				cellClassName: "text-muted",
				render: (o) => formatDateTime(o.created_at, dateLocale),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				skeletonActions: 3,
				render: (o) => {
					const isRowBusy = actioningId === o.id;
					return (
						<>
							<IconButton
								tone="info"
								size="sm"
								dataLabel={`order-details-${o.id}`}
								onClick={() => navigate("/library/orders/" + o.id)}
								aria-label={t("orderDetails")}
								title={t("orderDetails")}
							>
								<Info className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							{o.status === "pending" && (
								<IconButton
									tone="success"
									size="sm"
									dataLabel={`pay-order-${o.id}`}
									loading={isRowBusy}
									disabled={isRowBusy}
									onClick={() => pay(o)}
									aria-label={t("payOrder")}
									title={t("payOrder")}
								>
									<DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							)}
							{o.status === "paid" && (
								<IconButton
									tone="primary"
									size="sm"
									dataLabel={`order-receipt-${o.id}`}
									loading={isRowBusy}
									disabled={isRowBusy}
									onClick={() => print(o)}
									aria-label={t("printReceipt")}
									title={t("printReceipt")}
								>
									<Receipt className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							)}
							{o.status === "pending" && (
								<>
									<IconButton
										tone="warning"
										size="sm"
										dataLabel={`cancel-order-${o.id}`}
										disabled={isRowBusy}
										onClick={() => cancelOrder(o.id)}
										aria-label={t("cancelOrder")}
										title={t("cancelOrder")}
									>
										<Ban className="h-3.5 w-3.5" aria-hidden="true" />
									</IconButton>
									<IconButton
										tone="danger"
										size="sm"
										dataLabel={`delete-order-${o.id}`}
										disabled={isRowBusy}
										onClick={() => destroy(o.id)}
										aria-label={t("deleteOrder")}
										title={t("deleteOrder")}
									>
										<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
									</IconButton>
								</>
							)}
						</>
					);
				},
			},
		],
		[actioningId, dateLocale, navigate, pay, print, cancelOrder, destroy, t]
	);

	return (
		<>
			<Dialog
				open={form}
				onClose={() => setForm(false)}
				size="lg"
				dataLabel="order-form-dialog"
				title={t("newOrder")}
				closeLabel={t("close")}
			>
				<Form hide={() => setForm(false)} />
			</Dialog>
			<Dialog
				open={receiptForm}
				onClose={() => setReceiptForm(false)}
				size="md"
				dataLabel="order-receipt-dialog"
				title={t("orderReceipt")}
				closeLabel={t("close")}
			>
				<SafeBoundary title={t("unableToRenderReceipt")}>
					<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
				</SafeBoundary>
			</Dialog>
			<SafeBoundary title={t("unableToDisplayOrdersTable")} onReset={onReload}>
				<DataTable
					dataLabel="library-orders-table"
					title={t("orders")}
					headerActions={
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								dataLabel="nav-author-payouts"
								onClick={() => navigate("/library/dashboard?tab=author-payouts")}
							>
								<Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("authorPayoutsTitle", { defaultValue: "Author Royalties" })}</span>
							</ActionButton>
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								dataLabel="add-order-btn"
								aria-label={t("addOrder")}
								onClick={() => setForm(true)}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("addOrder")}</span>
							</ActionButton>
						</div>
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchOrdersPlaceholder")}
					searchId="library-orders-search"
					columns={columns}
					data={filteredOrders}
					rowKey={(o, idx) => o.id ?? idx}
					loading={isLoading}
					skeletonRows={6}
					error={error}
					onRetry={onReload}
					retryLabel={t("commonRetry")}
					emptyMessage={search.trim() ? t("noMatchingOrders") : t("noOrdersFound")}
				/>
			</SafeBoundary>
		</>
	);
}

function FetchedOrders() {
	const ordersQuery = useOrders();
	return (
		<OrdersTable
			displayOrders={ordersQuery.orders ?? []}
			isLoading={ordersQuery.isLoading}
			error={ordersQuery.error}
			onReload={ordersQuery.reload}
		/>
	);
}

export function Orders({ data, onReload }) {
	if (data !== undefined) {
		return <OrdersTable displayOrders={data} isLoading={false} onReload={onReload} />;
	}
	return <FetchedOrders />;
}
