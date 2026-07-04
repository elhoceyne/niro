import { useState } from "react";
import { Link } from "react-router-dom";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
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
			<h4 className="font-bold">Tickets</h4>
			<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
				<div className="w-full">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={"align-middle uppercase font-semibold text-left bg-surface text-foreground"}>dawarat</th>
								<th className={"align-middle uppercase font-semibold text-left bg-surface text-foreground"}>student</th>
								<th className={"align-middle uppercase font-semibold text-left bg-surface text-foreground"}>status</th>
								<th className={"align-middle uppercase font-semibold text-left bg-surface text-foreground"}>price</th>
								<th className={"align-middle uppercase font-semibold text-left bg-surface text-foreground"}>discount</th>
								<th className={"uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary"}>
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
								<tr key={id} className="bg-canvas bg-surface">
									<td className={"whitespace-nowrap  border-accent text-left align-middle"}>
										{t.dawarat?.module} {t.dawarat?.teacher?.user?.firstname} {t.dawarat?.level?.year} {t.dawarat?.level?.specialty} {t.dawarat?.level?.education}
									</td>
									<td className={"whitespace-nowrap  border-accent text-left align-middle"}>{t?.student?.user?.firstname}</td>
									<td className={"whitespace-nowrap  border-accent text-left align-middle"}>{t.status}</td>
									<td className={"whitespace-nowrap  border-accent text-left align-middle"}>{t.price}.00 DA</td>
									<td className={"whitespace-nowrap  border-accent text-left align-middle"}>{t.discount}.00 DA</td>
									<td className={"whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2"}>
										{t.status === "waiting" && (
											<Link role="button" onClick={(e) => { e.preventDefault(); pay(t); }}
												className="hover:text-success transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-check" />
											</Link>
										)}
										{(t.status === "waiting" || t.status === "paid") && (
											<Link role="button" onClick={(e) => { e.preventDefault(); cancel(t); }}
												className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-close" />
											</Link>
										)}
										{t.status === "waiting" && (
											<Link role="button" onClick={(e) => { e.preventDefault(); showForm("edit", t); }}
												className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-pen-to-square" />
											</Link>
										)}
										{t.status === "canceled" && (
											<Link role="button" onClick={() => deleteTicket(t.id)}
												className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
												<i className="fa-solid fa-trash" />
											</Link>
										)}
										{t.status === "paid" && (
											<Link role="button" onClick={() => { setTicket(t); setPrintTicket(true); }}
												className="hover:text-secondary-hover transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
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
