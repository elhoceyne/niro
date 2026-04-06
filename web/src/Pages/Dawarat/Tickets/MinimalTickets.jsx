import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { TicketForm } from "./TicketForm.jsx";
import { TicketReceipt } from "./TicketReceipt.jsx";
import { fetchTickets, payTicket, cancelTicket, deleteTicket } from "@/services/tickets.js";
import { toast } from "react-toastify";

export function MinimalTickets({ user }) {
	const [tickets, setTickets] = useState([]);
	const [ticket, setTicket] = useState(null);
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const reload = () => {
		fetchTickets({ student_id: user?.student?.id }).then((res) => {
			setTickets(res.data ?? []);
		}).catch(() => {});
	};

	useEffect(() => { reload(); }, [user?.student?.id]);

	const showForm = (action, data = null) => { setMethod(action); setTicket(data); setForm(true); };
	const hide = () => setForm(false);

	const handlePay = async (t) => {
		await payTicket(t.id).catch(() => {});
		toast.success("Ticket paid successful", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
		reload();
	};

	const handleCancel = async (t) => {
		await cancelTicket(t.id).catch(() => {});
		toast.success("Ticket canceled successful", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
		reload();
	};

	const handleDelete = async (id) => {
		await deleteTicket(id).catch(() => {});
		toast.success("Ticket deleted successful", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
		reload();
	};

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Ticket Form">
					<TicketForm action={method} data={ticket} hide={hide} />
				</FormModal>
			)}
			{printTicket && (
				<FormModal hide={() => setPrintTicket(false)} title="Print Ticket">
					<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
				</FormModal>
			)}
			<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
				<div className="w-full">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>dawarat</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>location</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>row - seat</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>price</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>action</th>
							</tr>
						</thead>
						<tbody>
							{tickets?.map((t, id) => (
								<tr
									key={id}
									className={
										t.status === "paid" ? "bg-white hover:bg-slate-100"
										: t.status === "waiting" ? "bg-amber-100 hover:bg-amber-200"
										: "bg-rose-100 hover:bg-rose-200"
									}
								>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
										{t.dawarat?.module} {t.dawarat?.teacher?.user?.firstname} {t.dawarat?.level?.year} {t.dawarat?.level?.specialty} {t.dawarat?.level?.education}
									</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.location}</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.row} - {t.seat}</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.price - t.discount}.00 DA</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
										{t.status === "waiting" && (
											<Link role="button" onClick={(e) => { e.preventDefault(); handlePay(t); }}
												className="hover:text-green-500 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-check" />
											</Link>
										)}
										{(t.status === "waiting" || t.status === "paid") && (
											<Link role="button" onClick={(e) => { e.preventDefault(); handleCancel(t); }}
												className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-close" />
											</Link>
										)}
										{t.status === "waiting" && (
											<Link role="button" onClick={(e) => { e.preventDefault(); showForm("edit", t); }}
												className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-pen-to-square" />
											</Link>
										)}
										{t.status === "canceled" && (
											<Link role="button" onClick={() => handleDelete(t.id)}
												className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-trash" />
											</Link>
										)}
										{t.status === "paid" && (
											<Link role="button" onClick={() => { setTicket(t); setPrintTicket(true); }}
												className="hover:text-slate-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-print" />
											</Link>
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
