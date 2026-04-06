import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import moment from "moment";
import ReactToPrint from "@/Components/ReactToPrint";
import {
	markDawaratPresence,
	removeDawaratPresence,
	cancelDawaratSession,
} from "@/services/sessions.js";

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
	const [students, setStudents] = useState(presence.students);
	const ComponentRef = useRef();

	useEffect(() => {
		setStudents(presence.students);
	}, [presence.students]);

	const handleCancel = (id) => {
		setIds(ids.filter((item) => item !== id));
	};

	const handleMarkPresence = (presenceId, studentId) => {
		markDawaratPresence(presenceId, studentId).then((res) => {
			if (res?.message) {
				toast.error(res.message, {
					position: "top-center", autoClose: 3000, hideProgressBar: true,
					closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
				});
			} else {
				toast.success("Action Completed successfuly", {
					position: "top-center", autoClose: 3000, hideProgressBar: true,
					closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
				});
			}
			getPresences();
		}).catch(() => {});
	};

	const handleRemovePresence = (presenceId, studentId) => {
		removeDawaratPresence(presenceId, studentId).then(() => {
			toast.success("Action Completed successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			getPresences();
		}).catch(() => {});
	};

	const handleCancelSession = (p) => {
		cancelDawaratSession(p.id).then(() => {
			toast.success("Action Completed successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			handleCancel(p.id);
		}).catch(() => {});
	};

	const filter = (input) => {
		setStudents(presence.students.filter((s) => s.user.firstname.toLowerCase().includes(input.toLowerCase())));
	};

	const presenceTable = (
		<table className="w-full border-collapse border">
			<thead className="sticky top-0">
				<tr>
					<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>Student</th>
					<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>Presence</th>
				</tr>
			</thead>
			<tbody>
				{students.map((student, id) => (
					<tr key={id} className="bg-white hover:bg-slate-100">
						<th className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
							<span className="font-bold">{student.user.firstname}</span>
						</th>
						<td className={"border border-slate-200 align-middle h-full"}>
							<input
								type="checkbox"
								defaultChecked={student.pivot.status === "present"}
								className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded-lg focus:ring-blue-500 focus:ring-2"
								onChange={(e) => {
									if (e.target.checked) handleMarkPresence(presence.id, student.id);
									else handleRemovePresence(presence.id, student.id);
								}}
							/>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);

	return (
		<div className="p-2 flex flex-col gap-2 my-2 w-full bg-white shadow-lg rounded-lg overflow-x-auto">
			<div className="flex flex-col justify-between w-full">
				<div className="w-full flex flex-row justify-between">
					<div>
						<h6 className="p-0 m-0 uppercase font-semibold text-left text-slate-500">
							{presence.group.module} {presence.group.type}
						</h6>
						<p className="uppercase font-semibold text-left text-slate-500">{presence.group.teacher.user.firstname}</p>
					</div>
					<div className="flex items-start gap-2">
						<button
							onClick={() => handleCancelSession(presence)}
							className="text-red-600 bg-white rounded-lg shadow hover:bg-slate-100 w-8 h-8 ease-linear transition-all duration-150"
						>
							<i className="fa-solid fa-close" />
						</button>
						<button
							onClick={() => handleCancel(presence.id)}
							className="text-green-600 bg-white rounded-lg shadow hover:bg-slate-100 w-8 h-8 ease-linear transition-all duration-150"
						>
							<i className="fa-solid fa-check" />
						</button>
					</div>
				</div>
				<div className="flex flex-row w-full justify-between font-bold mt-4">
					<span>
						{moment(presence.starts_at).format("dddd HH:mm")}
						{" - "}
						{moment(presence.ends_at).format("HH:mm")}
					</span>
					<span>{presence.present_count} / {presence.students.length}</span>
				</div>
			</div>
			<div className="flex flex-row gap-2 w-full">
				<input
					type="text"
					className="border flex-1 p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg focus:outline-none focus:ring ease-linear transition-all duration-150"
					placeholder="Search"
					onChange={(e) => filter(e.target.value)}
				/>
				<ReactToPrint
					trigger={() => (
						<button className="border p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 w-fit ease-linear transition-all duration-150">
							<i className="fa-solid fa-print" />
						</button>
					)}
					onAfterPrint={() => {
						toast.success("Printing completed successful", {
							position: "top-center", autoClose: 3000, hideProgressBar: true,
							closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
						});
					}}
					content={() => ComponentRef}
				/>
			</div>
			<div className="hidden">
				<div ref={ComponentRef}>{presenceTable}</div>
			</div>
			<div className="max-h-36 overflow-auto">{presenceTable}</div>
		</div>
	);
}
