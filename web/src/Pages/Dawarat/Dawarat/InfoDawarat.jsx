import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { TicketReceipt } from "@/Components/Receipts/TicketReceipt";
import { DawaratSessions } from "./DawaratSessions.jsx";
import { ProgramEditing } from "../Sessions/ProgramEditing.jsx";
import { useDawarat } from "@/hooks/useDawarat.js";
import { payTicket, cancelTicket, deleteTicket } from "@/services/dawarat.js";
import { TicketForm } from "../Tickets/TicketForm.jsx";

export function InfoDawarat({ id }) {
	const { dawarat, reload } = useDawarat(id);
	const [option, setOption] = useState("tickets");
	const [ticket, setTicket] = useState(null);
	const [form, setForm] = useState(false);
	const [method, setMethod] = useState("add");
	const [printTicket, setPrintTicket] = useState(false);

	const showForm = (action, data) => { setMethod(action); setTicket(data); setForm(true); };
	const hideForm = () => setForm(false);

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

	const handleDelete = async (ticketId) => {
		await deleteTicket(ticketId).catch(() => {});
		toast.success("Ticket deleted successful", {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
		reload();
	};

	return (
		<>
			{form && (
				<FormModal hide={hideForm} title="Ticket Form">
					<TicketForm action={method} data={ticket} hide={hideForm} getDawarat={reload} />
				</FormModal>
			)}
			{printTicket && (
				<FormModal hide={() => setPrintTicket(false)} title="Print Ticket">
					<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
				</FormModal>
			)}
			<div className="flex gap-4 w-full flex-col p-4">
				<div className="flex flex-row items-center justify-between">
					<div className="flex flex-row gap-4">
						<Link
							className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
							role="button"
							onClick={(e) => { e.preventDefault(); setOption("tickets"); }}
						>
							Dawarat Tickets
						</Link>
						<Link
							className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
							role="button"
							onClick={(e) => { e.preventDefault(); setOption("sessions"); }}
						>
							Dawarat Sessions
						</Link>
						<Link
							className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
							role="button"
							onClick={(e) => { e.preventDefault(); setOption("editing_sessions"); }}
						>
							Edit Dawarat Sessions
						</Link>
					</div>
				</div>
				<div className="overflow-auto p-4 bg-white rounded-lg">
					{option === "tickets" ? (
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>student</th>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>status</th>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>price</th>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>discount</th>
									<th className={"uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500"}>
										<Link
											className="w-full ease-linear"
											role="button"
											onClick={(e) => { e.preventDefault(); showForm("add"); }}
										>
											Add <i className="fa-solid fa-plus" />
										</Link>
									</th>
								</tr>
							</thead>
							<tbody>
								{dawarat.tickets?.map((t, idx) => (
									<tr key={idx} className="bg-white hover:bg-slate-100">
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t?.student?.user?.firstname}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.status}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.price}.00 DA</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.discount}.00 DA</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
											{t.status === "waiting" && (
												<Link
													role="button"
													onClick={(e) => { e.preventDefault(); handlePay(t); }}
													className="hover:text-green-500 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-check" />
												</Link>
											)}
											{(t.status === "waiting" || t.status === "paid") && (
												<Link
													role="button"
													onClick={(e) => { e.preventDefault(); handleCancel(t); }}
													className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-close" />
												</Link>
											)}
											{t.status === "waiting" && (
												<Link
													role="button"
													onClick={(e) => { e.preventDefault(); showForm("edit", t); }}
													className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-pen-to-square" />
												</Link>
											)}
											{t.status === "canceled" && (
												<Link
													role="button"
													onClick={() => handleDelete(t.id)}
													className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-trash" />
												</Link>
											)}
											{t.status === "paid" && (
												<Link
													role="button"
													onClick={() => { setTicket(t); setPrintTicket(true); }}
													className="hover:text-slate-600 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-print" />
												</Link>
											)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					) : option === "sessions" ? (
						<DawaratSessions dawarat={dawarat} />
					) : option === "editing_sessions" ? (
						<ProgramEditing defaultGroup={dawarat} />
					) : null}
				</div>
			</div>
		</>
	);
}
