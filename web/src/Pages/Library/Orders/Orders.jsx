import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import Swal from "sweetalert2";
import moment from "moment/moment";
import { toast } from "react-toastify";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { ordersAtom, useOrders } from "@/hooks/useOrders.js";
import { payOrder, fetchOrderReceipt, updateOrder, deleteOrder } from "@/services/orders.js";
import { Form } from "./Form.jsx";
import { OrderReceipt } from "./OrderReceipt.jsx";

export function Orders({ data }) {
	const [form, setForm] = useState(false);
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [orders] = useAtom(ordersAtom);
	const navigate = useNavigate();
	const reload = useOrders();

	useEffect(() => {
		if (data) {
			// embedded mode: data passed directly from parent
		}
	}, [data]);

	const displayOrders = data ?? orders;

	const pay = async (o) => {
		const res = await payOrder(o.id, { total: o.total }).catch(() => null);
		if (res) {
			setReceipt(res.order ?? {});
			setOrder(res.order ?? {});
			setReceiptForm(true);
			toast.success("Order paid successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			reload();
		}
	};

	const print = async (o) => {
		const res = await fetchOrderReceipt(o.id).catch(() => null);
		if (res) {
			setReceipt(res.receipt ?? {});
			setOrder(res.order ?? {});
			setReceiptForm(true);
		}
	};

	const destroy = (id) => {
		Swal.fire({
			title: "Please confirm your action",
			text: "Do you want to cancel the order or delete it?",
			icon: "question",
			showCloseButton: true,
			showDenyButton: true,
			confirmButtonText: "Cancel Order",
			denyButtonText: "Delete Order",
		}).then(async (result) => {
			if (result.isConfirmed) {
				await updateOrder(id, { action: "canceled" }).catch(() => {});
				reload();
			} else if (result.isDenied) {
				await deleteOrder(id).catch(() => {});
				reload();
			}
		});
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
					<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
				</FormModal>
			)}
			<h4 className="font-bold">Orders</h4>
			<div className="w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Client name</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Phone number</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Total</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Status</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Date</th>
								<th className="uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500">
									<button className="w-full ease-linear" onClick={() => setForm(true)}>
										Add <i className="fa-solid fa-plus" />
									</button>
								</th>
							</tr>
						</thead>
						<tbody>
							{displayOrders.map((o, idx) => (
								<tr key={idx} className="bg-white hover:bg-slate-100">
									<th className="whitespace-nowrap border border-slate-200 text-left align-middle">
										<span className="font-bold">{o.client?.user?.firstname}</span>
									</th>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{o.client?.user?.phone_number}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{o.total}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{o.status}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{moment(o.created_at).format("MMMM Do YYYY, h:mm")}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2">
										<button
											onClick={() => navigate("/library/orders/" + o.id)}
											className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-info" />
										</button>
										{o.status !== "paid" && (
											<button
												onClick={() => pay(o)}
												className="hover:text-green-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-dollar" />
											</button>
										)}
										{o.status === "paid" && (
											<button
												onClick={() => print(o)}
												className="hover:text-slate-200 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-receipt" />
											</button>
										)}
										{o.status === "pending" && (
											<button
												onClick={() => destroy(o.id)}
												className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-trash" />
											</button>
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</>
	);
}
