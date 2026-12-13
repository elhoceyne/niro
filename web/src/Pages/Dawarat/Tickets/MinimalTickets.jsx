import { useCallback, useEffect, useState } from "react";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { TicketForm } from "./TicketForm";
import { TicketReceipt } from "./TicketReceipt";
import { fetchTickets } from "@/services/tickets.js";
import { extractApiErrors } from "@/config/axios.js";
import { useCancelTicket, useDeleteTicket, usePayTicket } from "@/hooks/useTickets.js";
import { FormErrorBanner, InlineSpinner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function MinimalTickets({ user, onRefresh }) {
	const hasPreloaded = Array.isArray(user?.student?.tickets);
	const [tickets, setTickets] = useState(() => (hasPreloaded ? user.student.tickets : []));
	const [isLoading, setIsLoading] = useState(!hasPreloaded && Boolean(user?.student?.id));
	const [error, setError] = useState("");
	const [ticket, setTicket] = useState(null);
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [printTicket, setPrintTicket] = useState(false);

	const studentId = user?.student?.id;

	const reload = useCallback(async () => {
		if (!studentId) {
			setTickets([]);
			setIsLoading(false);
			return;
		}
		setIsLoading(true);
		setError("");
		try {
			const res = await fetchTickets({ student_id: studentId });
			setTickets(res?.data ?? []);
			await onRefresh?.();
		} catch (err) {
			setError(extractApiErrors(err).message);
		} finally {
			setIsLoading(false);
		}
	}, [studentId, onRefresh]);

	useEffect(() => {
		if (Array.isArray(user?.student?.tickets)) {
			setTickets(user.student.tickets);
			setIsLoading(false);
			return;
		}
		if (studentId) {
			reload();
		} else {
			setTickets([]);
			setIsLoading(false);
		}
	}, [studentId, user?.student?.tickets, reload]);

	const pay = usePayTicket(reload);
	const cancel = useCancelTicket(reload);
	const { deleteTicket, deletingId } = useDeleteTicket();

	const showForm = (action, data = null) => {
		setMethod(action);
		setTicket(data);
		setForm(true);
	};
	const hide = () => {
		setForm(false);
		reload();
	};

	const handleDelete = async (id) => {
		const res = await deleteTicket(id);
		if (res?.success) {
			await reload();
		}
	};

	const isAnyActioning = Boolean(pay.actioningId || cancel.actioningId || deletingId);

	return (
		<SafeBoundary variant="section" title="Student tickets error">
			{form && (
				<FormModal hide={() => setForm(false)} title="Ticket Form">
					<TicketForm action={method} data={ticket} hide={hide} />
				</FormModal>
			)}
			{printTicket && (
				<FormModal hide={() => setPrintTicket(false)} title="Print Ticket">
					<TicketReceipt ticket={ticket} hide={() => setPrintTicket(false)} />
				</FormModal>
			)}
			<FormErrorBanner message={error} className="my-2" />
			<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
				{isLoading && tickets.length === 0 ? (
					<TableSkeleton rows={5} columns={5} />
				) : (
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">dawarat</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">location</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">row - seat</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">price</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">action</th>
								</tr>
							</thead>
							<tbody>
								{tickets?.map((t) => {
									const isPaying = pay.actioningId === t.id;
									const isCanceling = cancel.actioningId === t.id;
									const isDeleting = deletingId === t.id;
									return (
										<tr
											key={t.id}
											className={
												t.status === "paid"
													? "bg-canvas bg-surface"
													: t.status === "waiting"
														? "bg-accent hover:bg-accent-hover"
														: "bg-rose-100 hover:bg-rose-200"
											}
										>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{t.dawarat
													? `${t.dawarat.module ?? ""} ${t.dawarat.teacher?.user?.firstname ?? ""} ${t.dawarat.level?.year ?? ""} ${t.dawarat.level?.specialty ?? ""} ${t.dawarat.level?.education ?? ""}`.trim()
													: t.title || "—"}
											</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{t.location}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{t.row} - {t.seat}
											</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{(t.price ?? 0) - (t.discount ?? 0)}.00 DA
											</td>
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
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
