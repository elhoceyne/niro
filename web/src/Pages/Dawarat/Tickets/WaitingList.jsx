import { useState } from "react";
import { Link } from "react-router-dom";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { TicketForm } from "./TicketForm.jsx";
import { useAtom } from "jotai";
import { atom } from "jotai";
import { useEffect } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fetchWaitingTickets, payTicket, cancelTicket, deleteTicket } from "@/services/tickets.js";

export function WaitingList() {
	const [tickets, setTickets] = useState([]);
	const [ticket, setTicket] = useState(null);
	const [sortBy] = useState("created_at");
	const [sortDirection] = useState("desc");
	const [search] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);

	const reload = () => {
		fetchWaitingTickets({ sortBy, sortDirection, search, group_id, student_id }).then((res) => {
			setTickets(res.data ?? []);
		}).catch(() => {});
	};

	useEffect(() => { reload(); }, [sortBy, sortDirection, search, group_id, student_id]);

	const showForm = (action, data = null) => { setMethod(action); setTicket(data); setForm(true); };
	const hide = () => setForm(false);

	const handlePay = async (t) => {
		const result = await Swal.fire({
			title: "Are you sure?",
			text: "Do you really want to mark this ticket as paid? This action cannot be undone!",
			icon: "warning",
			showCancelButton: true,
			confirmButtonColor: "#3085d6",
			cancelButtonColor: "#d33",
			confirmButtonText: "Yes, pay it!",
			cancelButtonText: "Cancel",
		});
		if (result.isConfirmed) {
			await payTicket(t.id).catch(() => {});
			toast.success("Ticket paid successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			reload();
		}
	};

	const handleCancel = async (t) => {
		const result = await Swal.fire({
			title: "Are you sure?",
			text: "Do you really want to cancel this ticket? This action cannot be undone!",
			icon: "warning",
			showCancelButton: true,
			confirmButtonColor: "#3085d6",
			cancelButtonColor: "#d33",
			confirmButtonText: "Yes, cancel it!",
			cancelButtonText: "Cancel",
		});
		if (result.isConfirmed) {
			await cancelTicket(t.id).catch(() => {});
			toast.success("Ticket canceled successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			reload();
		}
	};

	const handleDelete = async (id) => {
		const result = await Swal.fire({
			title: "Are you sure?",
			text: "Do you really want to delete this ticket? This action cannot be undone!",
			icon: "warning",
			showCancelButton: true,
			confirmButtonColor: "#3085d6",
			cancelButtonColor: "#d33",
			confirmButtonText: "Yes, delete it!",
			cancelButtonText: "Cancel",
		});
		if (result.isConfirmed) {
			await deleteTicket(id).catch(() => {});
			toast.success("Ticket deleted successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			reload();
		}
	};

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Ticket Form">
					<TicketForm action={method} data={ticket} hide={hide} />
				</FormModal>
			)}
			<div className="bg-white shadow-lg rounded-lg p-8 border">
				<h4 className="font-bold">Waiting List</h4>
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
								{tickets?.map((t, id) => (
									<tr key={id} className="bg-white hover:bg-slate-100">
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
											{t.dawarat?.module} {t.dawarat?.teacher?.user?.firstname} {t.dawarat?.level?.year} {t.dawarat?.level?.specialty} {t.dawarat?.level?.education}
										</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.student?.user?.firstname}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.status}</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.price}.00 DA</td>
										<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{t.discount}.00 DA</td>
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
