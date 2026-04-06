import { useState } from "react";
import { Link } from "react-router-dom";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { AmphiForm } from "./AmphiForm.jsx";
import { amphitheatersAtom, useAmphitheaters, useDeleteAmphitheater } from "@/hooks/useAmphitheaters.js";
import { useAtom } from "jotai";

export function Amphitheaters() {
	const [sortBy] = useState("created_at");
	const [sortDirection] = useState("desc");
	const [search] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	useAmphitheaters({ sortBy, sortDirection, search, group_id, student_id });
	const [amphitheaters] = useAtom(amphitheatersAtom);
	const { optimisticAmphitheaters, deleteAmphitheater } = useDeleteAmphitheater();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState(null);

	const showForm = (action, data = null) => { setMethod(action); setSelected(data); setForm(true); };
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title={"Amphitheater Form"}>
					<AmphiForm action={method} data={selected} hide={hide}></AmphiForm>
				</FormModal>
			)}
			<div className="bg-white shadow-lg rounded-lg p-8 border ">
				<h4 className=" font-bold">Amphitheaters</h4>

				<div className="break-words my-4 w-full shadow-lg h-fit overflow-auto   border-0">
					<div className="w-full">
						<table className=" w-full border-collapse ">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className={"    align-middle   uppercase   font-semibold text-left bg-slate-50 text-slate-500 "}>name</th>
									<th className={"    align-middle   uppercase   font-semibold text-left bg-slate-50 text-slate-500 "}>capacity</th>
									<th className={"  align-middle    uppercase  font-semibold text-left bg-slate-50 text-slate-500  "}>location</th>
									<th className={"    uppercase  font-semibold flex justify-around   transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500"}>
										<Link
											className="w-full ease-linear   "
											role={"button"}
											onClick={(event) => { event.preventDefault(); showForm("add"); }}
										>
											Add
											<i className="fa-solid fa-plus  "></i>
										</Link>
									</th>
								</tr>
							</thead>
							<tbody>
								{optimisticAmphitheaters?.map((amphi, id) => (
									<tr key={id} className=" bg-white hover:bg-slate-100 ">
										<td className={" whitespace-nowrap  border border-slate-200  text-left align-middle"}>{amphi.name}</td>
										<td className={" whitespace-nowrap  border border-slate-200  text-left align-middle"}>{amphi.capacity}</td>
										<td className={" whitespace-nowrap  border border-slate-200  text-left align-middle"}>{amphi.location}</td>
										<td className={" whitespace-nowrap  border border-slate-200  text-left items-center flex justify-evenly gap-2"}>
											<Link
												role={"button"}
												onClick={(event) => { event.preventDefault(); showForm("edit", amphi); }}
												className="hover:text-yellow-400 transition duration-150 ease-in-out  bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-pen-to-square"></i>
											</Link>
											<Link
												role={"button"}
												onClick={() => deleteAmphitheater(amphi.id)}
												className="hover:text-red-600 transition duration-150 ease-in-out  bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-trash"></i>
											</Link>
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
