import { useState } from "react";
import { Link } from "react-router-dom";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { TicketForm } from "./TicketForm.jsx";
import { TicketReceipt } from "./TicketReceipt.jsx";
import { ticketsAtom, useTickets, useDeleteTicket, usePayTicket, useCancelTicket } from "@/hooks/useTickets.js";
import { useAtom } from "jotai";

export function Tickets() {
	const [ticket, setTicket] = useState(null);
	const [sortBy] = useState("created_at");
	const [sortDirection] = useState("desc");
	const [search] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const reload = useTickets({ sortBy, sortDirection, search, group_id, student_id });
	const [tickets] = useAtom(ticketsAtom);
	const { optimisticTickets, deleteTicket } = useDeleteTicket();
	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const showForm = (action, data = null) => { setMethod(action); setTicket(data); setForm(true); };
	const hide = () => setForm(false);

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
			<div className="bg-white shadow-lg rounded-lg p-8 border">
				<h4 className="font-bold">Tickets</h4>
				<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>dawarat</th>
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
								{optimisticTickets?.map((t, id) => (
									<tr key={id} className="bg-white hover:bg-slate-100">
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
											{t.dawarat?.module} {t.dawarat?.teacher?.user?.firstname} {t.dawarat?.level?.year} {t.dawarat?.level?.specialty} {t.dawarat?.level?.education}
										</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t?.student?.user?.firstname}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.status}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.price}.00 DA</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.discount}.00 DA</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
											{t.status === "waiting" && (
												<Link role="button" onClick={(e) => { e.preventDefault(); pay(t); }}
													className="hover:text-green-500 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
													<i className="fa-solid fa-check" />
												</Link>
											)}
											{(t.status === "waiting" || t.status === "paid") && (
												<Link role="button" onClick={(e) => { e.preventDefault(); cancel(t); }}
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
												<Link role="button" onClick={() => deleteTicket(t.id)}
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
			</div>
		</>
	);
}
