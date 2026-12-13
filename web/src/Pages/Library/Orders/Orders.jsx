import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { useOrders } from "@/hooks/useOrders.js";
import { payOrder, fetchOrderReceipt, updateOrder, deleteOrder } from "@/services/orders.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { Form } from "./Form";
import { OrderReceipt } from "./OrderReceipt";

function OrdersTable({ displayOrders = [], isLoading = false, onReload }) {
	const [form, setForm] = useState(false);
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [actioningId, setActioningId] = useState(null);
	const actioningRef = useRef(null);
	const navigate = useNavigate();

	const pay = async (o) => {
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
			setReceipt(res?.order ?? {});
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
	};

	const print = async (o) => {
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
	};

	const cancelOrder = async (id) => {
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
	};

	const destroy = async (id) => {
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
	};

	return (
		<>
			{form && (
				<FormModal hide={() => setForm(false)} title="Order Form">
					<Form hide={() => setForm(false)} />
				</FormModal>
			)}
			{receiptForm && (
				<FormModal hide={() => setReceiptForm(false)} title="Print Order's Receipt">
					<SafeBoundary title="Unable to render order receipt">
						<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
					</SafeBoundary>
				</FormModal>
			)}
			<h4 className="font-bold">Orders</h4>
			<SafeBoundary title="Unable to display orders table" onReset={onReload}>
				{isLoading ? (
					<TableSkeleton rows={6} columns={6} />
				) : (
					<div className="w-full shadow-lg overflow-auto border-0">
						<div className="w-full">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Client name</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Phone number</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Total</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Status</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Date</th>
										<th className="px-3 py-2 text-start text-xs font-semibold uppercase text-on-primary bg-primary">
											<div className="flex items-center justify-between gap-2">
												<span>Actions</span>
												<button
													type="button"
													aria-label="Add Order"
													title="Add Order"
													className="inline-flex h-6 w-6 items-center justify-center rounded bg-white/20 text-on-primary transition-colors hover:bg-white/30"
													onClick={() => setForm(true)}
												>
													<i className="fa-solid fa-plus text-[11px]" />
												</button>
											</div>
										</th>
									</tr>
								</thead>
								<tbody>
									{displayOrders.map((o, idx) => {
										const isRowBusy = actioningId === o.id;
										return (
											<tr key={o.id ?? idx} className="bg-canvas bg-surface">
												<th className="whitespace-nowrap border-accent text-left align-middle">
													<span className="font-bold">{o.client?.user?.firstname}</span>
												</th>
												<td className="whitespace-nowrap border-accent text-left align-middle">
													{o.client?.user?.phone_numbers}
												</td>
												<td className="whitespace-nowrap border-accent text-left align-middle">{o.total}</td>
												<td className="whitespace-nowrap border-accent text-left align-middle">{o.status}</td>
												<td className="whitespace-nowrap border-accent text-left align-middle">
													{moment(o.created_at).format("MMMM Do YYYY, h:mm")}
												</td>
												<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
													<button
														type="button"
														onClick={() => navigate("/library/orders/" + o.id)}
														className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
													>
														<i className="fa-solid fa-info" />
													</button>
													{o.status !== "paid" && (
														<button
															type="button"
															disabled={isRowBusy}
															onClick={() => pay(o)}
															title="Pay Order"
															className="hover:text-success transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
														>
															<i className="fa-solid fa-dollar" />
														</button>
													)}
													{o.status === "paid" && (
														<button
															type="button"
															disabled={isRowBusy}
															onClick={() => print(o)}
															title="Print Receipt"
															className="hover:text-accent transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
														>
															<i className="fa-solid fa-receipt" />
														</button>
													)}
													{o.status === "pending" && (
														<>
															<button
																type="button"
																disabled={isRowBusy}
																onClick={() => cancelOrder(o.id)}
																title="Cancel Order"
																className="text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
															>
																<i className="fa-solid fa-ban" />
															</button>
															<button
																type="button"
																disabled={isRowBusy}
																onClick={() => destroy(o.id)}
																title="Delete Order"
																className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
															>
																<i className="fa-solid fa-trash" />
															</button>
														</>
													)}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</div>
				)}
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
