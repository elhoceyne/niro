import { useState } from "react";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { TicketReceipt } from "@/Pages/Dawarat/Tickets/TicketReceipt";
import { DawaratSessions } from "./DawaratSessions";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { useDawaratDetail } from "@/hooks/useDawarat.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { TicketForm } from "../Tickets/TicketForm";
import { DetailSkeleton, FormErrorBanner, InlineSpinner, SafeBoundary } from "@/Components/Resilience";

export function InfoDawarat({ id }) {
	const { dawarat, isLoading, error, reload } = useDawaratDetail(id, { include: "workspace" });
	const [option, setOption] = useState("tickets");
	const [ticket, setTicket] = useState(null);
	const [form, setForm] = useState(false);
	const [method, setMethod] = useState("add");
	const [printTicket, setPrintTicket] = useState(false);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const showForm = (action, data) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	};
	const hideForm = () => setForm(false);

	const handleDelete = async (ticketId) => {
		const res = await deleteTicket(ticketId);
		if (res?.success) {
			await reload();
		}
	};

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	return (
		<SafeBoundary variant="section" title="Dawarat details error">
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

			{isLoading && !dawarat?.id ? (
				<DetailSkeleton />
			) : (
				<div className="flex gap-4 w-full flex-col p-4">
					<FormErrorBanner message={error} />
					<div className="flex flex-row items-center justify-between">
						<div className="flex flex-row gap-4">
							<button
								type="button"
								className={`ease-linear transition-all duration-150 font-bold uppercase ${
									option === "tickets" ? "text-primary underline" : "text-foreground"
								}`}
								onClick={() => setOption("tickets")}
							>
								Dawarat Tickets
							</button>
							<button
								type="button"
								className={`ease-linear transition-all duration-150 font-bold uppercase ${
									option === "sessions" ? "text-primary underline" : "text-foreground"
								}`}
								onClick={() => setOption("sessions")}
							>
								Dawarat Sessions
							</button>
							<button
								type="button"
								className={`ease-linear transition-all duration-150 font-bold uppercase ${
									option === "editing_sessions" ? "text-primary underline" : "text-foreground"
								}`}
								onClick={() => setOption("editing_sessions")}
							>
								Edit Dawarat Sessions
							</button>
						</div>
					</div>
					<div className="overflow-auto p-4 bg-canvas rounded-lg">
						{option === "tickets" ? (
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">student</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">status</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">price</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">discount</th>
										<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground">
											<button
												type="button"
												className="w-full ease-linear"
												onClick={() => showForm("add", { dawarat })}
											>
												Add <i className="fa-solid fa-plus" />
											</button>
										</th>
									</tr>
								</thead>
								<tbody>
									{dawarat.tickets?.map((t) => {
										const isPaying = pay.actioningId === t.id;
										const isCanceling = cancel.actioningId === t.id;
										const isDeleting = deletingId === t.id;
										return (
											<tr key={t.id} className="bg-canvas bg-surface">
												<td className="whitespace-nowrap border-accent text-left align-middle">
													{t?.student?.user?.firstname}
												</td>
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
															onClick={() => handleDelete(t.id)}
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
						) : option === "sessions" ? (
							<DawaratSessions dawarat={dawarat} />
						) : option === "editing_sessions" ? (
							<ProgramEditing defaultGroup={dawarat} />
						) : null}
					</div>
				</div>
			)}
		</SafeBoundary>
	);
}
