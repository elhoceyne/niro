import { useRef, useState } from "react";
import moment from "moment/moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { useMyOrders } from "@/hooks/useOrders.js";
import { fetchOrderReceipt } from "@/services/orders.js";
import { notifyError } from "@/utils/feedback.js";
import { OrderReceipt } from "./OrderReceipt";

export function MyOrders() {
	const { orders, isLoading, reload } = useMyOrders();
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [actioningId, setActioningId] = useState(null);
	const actioningRef = useRef(null);

	const handlePrint = async (o) => {
		if (!o?.id || actioningRef.current !== null) return;
		actioningRef.current = o.id;
		setActioningId(o.id);
		try {
			const res = await fetchOrderReceipt(o.id);
			setReceipt(res?.receipt ?? {});
			setOrder(res?.order ?? o);
			setReceiptForm(true);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			actioningRef.current = null;
			setActioningId(null);
		}
	};

	return (
		<>
			{receiptForm && (
				<FormModal hide={() => setReceiptForm(false)} title="Print Order's Receipt">
					<SafeBoundary title="Unable to render order receipt">
						<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
					</SafeBoundary>
				</FormModal>
			)}
			<SafeBoundary title="Unable to display your orders" onReset={reload}>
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
										<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
											Actions
										</th>
									</tr>
								</thead>
								<tbody>
									{orders.map((o, idx) => (
										<tr key={o.id ?? idx} className="bg-canvas bg-surface">
											<th className="whitespace-nowrap border-accent text-left align-middle">
												<span className="font-bold">{o.client?.user?.firstname}</span>
											</th>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{o.client?.user?.phone_numbers ?? o.client?.user?.phone_num}
											</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{o.total}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{o.status}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{moment(o.created_at).format("MMMM Do YYYY, h:mm")}
											</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												{o.status === "paid" && (
													<button
														type="button"
														disabled={actioningId === o.id}
														onClick={() => handlePrint(o)}
														className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
													>
														<i className="fa-solid fa-print" />
													</button>
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				)}
			</SafeBoundary>
		</>
	);
}
