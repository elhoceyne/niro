import { useCallback, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { Ban, DollarSign, Info, Plus, Receipt, Trash2 } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useOrders } from "@/hooks/useOrders.js";
import { payOrder, fetchOrderReceipt, updateOrder, deleteOrder } from "@/services/orders.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { Form } from "./Form";
import { OrderReceipt } from "./OrderReceipt";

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
				title: "Confirm payment",
				text: `Mark this order (${o.total ?? 0} DA) as paid?`,
				confirmText: "Yes, pay order",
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
				notifySuccess("Order paid successfully");
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload]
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
				title: "Cancel order?",
				text: "Do you want to mark this order as canceled?",
				confirmText: "Yes, cancel it",
				confirmButtonColor: "#d97706",
			});
			if (!confirmed) return;

			actioningRef.current = id;
			setActioningId(id);
			try {
				await updateOrder(id, { action: "canceled" });
				notifySuccess("Order canceled");
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload]
	);

	const destroy = useCallback(
		async (id) => {
			if (!id || actioningRef.current !== null) return;

			const confirmed = await confirmAction({
				title: "Delete order?",
				text: "Do you really want to delete this order? This action cannot be undone!",
				confirmText: "Yes, delete it!",
			});
			if (!confirmed) return;

			actioningRef.current = id;
			setActioningId(id);
			try {
				await deleteOrder(id);
				notifySuccess("Order deleted");
				onReload?.();
			} catch (err) {
				notifyError(extractApiErrors(err).message);
			} finally {
				actioningRef.current = null;
				setActioningId(null);
			}
		},
		[onReload]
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
				header: "Client name",
				cellClassName: "font-semibold",
				render: (o) => formatOrderClientName(o),
			},
			{
				key: "phone",
				header: "Phone number",
				mono: true,
				cellClassName: "text-muted",
				render: (o) => formatOrderPhones(o) || "—",
			},
			{
				key: "total",
				header: "Total",
				mono: true,
				cellClassName: "font-semibold",
				render: (o) => o.total ?? "—",
			},
			{
				key: "status",
				header: "Status",
				render: (o) => (
					<StatusBadge tone={getStatusTone(o.status)} className="capitalize">
						{o.status}
					</StatusBadge>
				),
			},
			{
				key: "date",
				header: "Date",
				cellClassName: "text-muted",
				render: (o) => (o.created_at ? moment(o.created_at).format("MMMM Do YYYY, h:mm") : "—"),
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				skeletonActions: 3,
				render: (o) => {
					const isRowBusy = actioningId === o.id;
					return (
						<>
							<IconButton
								tone="info"
								size="sm"
								onClick={() => navigate("/library/orders/" + o.id)}
								aria-label="Order details"
								title="Order details"
							>
								<Info className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							{o.status !== "paid" && (
								<IconButton
									tone="success"
									size="sm"
									loading={isRowBusy}
									disabled={isRowBusy}
									onClick={() => pay(o)}
									aria-label="Pay order"
									title="Pay order"
								>
									<DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							)}
							{o.status === "paid" && (
								<IconButton
									tone="primary"
									size="sm"
									loading={isRowBusy}
									disabled={isRowBusy}
									onClick={() => print(o)}
									aria-label="Print receipt"
									title="Print receipt"
								>
									<Receipt className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							)}
							{o.status === "pending" && (
								<>
									<IconButton
										tone="warning"
										size="sm"
										disabled={isRowBusy}
										onClick={() => cancelOrder(o.id)}
										aria-label="Cancel order"
										title="Cancel order"
									>
										<Ban className="h-3.5 w-3.5" aria-hidden="true" />
									</IconButton>
									<IconButton
										tone="danger"
										size="sm"
										disabled={isRowBusy}
										onClick={() => destroy(o.id)}
										aria-label="Delete order"
										title="Delete order"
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
		[actioningId, navigate, pay, print, cancelOrder, destroy]
	);

	return (
		<>
			<Dialog
				open={form}
				onClose={() => setForm(false)}
				size="lg"
				title="New order"
			>
				<Form hide={() => setForm(false)} />
			</Dialog>
			<Dialog
				open={receiptForm}
				onClose={() => setReceiptForm(false)}
				size="md"
				title="Order receipt"
			>
				<SafeBoundary title="Unable to render order receipt">
					<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
				</SafeBoundary>
			</Dialog>
			<SafeBoundary title="Unable to display orders table" onReset={onReload}>
				<DataTable
					title="Orders"
					headerActions={
						<ActionButton
							type="button"
							variant="primary"
							size="sm"
							aria-label="Add order"
							onClick={() => setForm(true)}
						>
							<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Add order</span>
						</ActionButton>
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search orders..."
					searchId="library-orders-search"
					columns={columns}
					data={filteredOrders}
					rowKey={(o, idx) => o.id ?? idx}
					loading={isLoading}
					skeletonRows={6}
					error={error}
					onRetry={onReload}
					emptyMessage={search.trim() ? "No matching orders found." : "No orders found."}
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
