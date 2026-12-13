import { useState } from "react";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { useTickets, useDeleteTicket, usePayTicket, useCancelTicket } from "@/hooks/useTickets.js";
import { FormErrorBanner, InlineSpinner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Tickets() {
	const [ticket, setTicket] = useState(null);
	const [sortBy] = useState("created_at");
	const [sortDirection] = useState("desc");
	const [search] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const ticketsQuery = useTickets({ sortBy, sortDirection, search, group_id, student_id });
	const { optimisticTickets, deleteTicket, deletingId } = useDeleteTicket();
	const pay = usePayTicket(ticketsQuery.reload);
	const cancel = useCancelTicket(ticketsQuery.reload);

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const showForm = (action, data = null) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	return (
		<SafeBoundary variant="section" title="Tickets error">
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
			<FormErrorBanner message={ticketsQuery.error} className="my-2" />
			<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
				{ticketsQuery.isLoading && optimisticTickets.length === 0 ? (
					<TableSkeleton rows={6} columns={6} />
				) : (
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">dawarat</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">student</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">status</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">price</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">discount</th>
									<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground">
										<button
											type="button"
											className="w-full ease-linear"
											onClick={() => showForm("add")}
										>
											Add <i className="fa-solid fa-plus" />
										</button>
									</th>
								</tr>
							</thead>
							<tbody>
								{optimisticTickets?.map((t) => {
									const isPaying = pay.actioningId === t.id;
									const isCanceling = cancel.actioningId === t.id;
									const isDeleting = deletingId === t.id;
									return (
										<tr key={t.id} className="bg-canvas bg-surface">
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{t.dawarat?.module} {t.dawarat?.teacher?.user?.firstname} {t.dawarat?.level?.year}{" "}
												{t.dawarat?.level?.specialty} {t.dawarat?.level?.education}
											</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{t?.student?.user?.firstname}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{t.status}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{t.price}.00 DA</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{t.discount}.00 DA</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												{t.status === "waiting" && (
													<button
														type="button"
														disabled={isAnyActioning}
														onClick={() => pay(t)}
														className="hover:text-success transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
													>
														{isPaying ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-check" />}
													</button>
												)}
												{(t.status === "waiting" || t.status === "paid") && (
													<button
														type="button"
														disabled={isAnyActioning}
														onClick={() => cancel(t)}
														className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
													>
														{isCanceling ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-close" />}
													</button>
												)}
												{t.status === "waiting" && (
													<button
														type="button"
														disabled={isAnyActioning}
														onClick={() => showForm("edit", t)}
														className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
													>
														<i className="fa-solid fa-pen-to-square" />
													</button>
												)}
												{t.status === "canceled" && (
													<button
														type="button"
														disabled={isAnyActioning}
														onClick={() => deleteTicket(t.id)}
														className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
													>
														{isDeleting ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-trash" />}
													</button>
												)}
												{t.status === "paid" && (
													<button
														type="button"
														disabled={isAnyActioning}
														onClick={() => {
															setTicket(t);
															setPrintTicket(true);
														}}
														className="hover:text-secondary-hover transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
													>
														<i className="fa-solid fa-print" />
													</button>
												)}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
