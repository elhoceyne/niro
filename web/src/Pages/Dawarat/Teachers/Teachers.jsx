import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { TeacherForm } from "./TeacherForm.jsx";
import { teachersAtom, useTeachers } from "@/hooks/useTeachers.js";
import { useAtom } from "jotai";

export function Teachers() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender, setGender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const totalPages = useTeachers({ page: currentPage, sortBy, sortDirection, perPage, search, gender });
	const [teachers] = useAtom(teachersAtom);

	const showForm = (action, data = {}) => { setMethod(action); setSelected(data); setForm(true); };
	const hide = () => setForm(false);

	const toggleSort = (field) => {
		setSortBy(field);
		setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
	};

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Teacher Form">
					<TeacherForm action={method} data={selected} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Teachers</h4>
			<div className="flex w-full justify-between align-middle items-center gap-2">
				<div className="flex flex-row py-4 flex-nowrap overflow-auto w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
					<div className="flex flex-col">
						<label>Students Per Page:</label>
						<select
							className="bg-white p-2 rounded-lg shadow ease-linear transition-all duration-150"
							value={perPage}
							onChange={(e) => setPerPage(e.target.value)}
						>
							<option value={totalPages * perPage}>All</option>
							<option value="5">5</option>
							<option value="10">10</option>
							<option value="20">20</option>
							<option value="50">50</option>
						</select>
					</div>
					<div className="flex flex-col">
						<label>Gender Filter:</label>
						<select
							value={gender}
							className="bg-white p-2 rounded-lg shadow ease-linear transition-all duration-150"
							onChange={(e) => setGender(e.target.value)}
						>
							<option value="">All</option>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
					</div>
				</div>
				<div className="flex flex-col">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 items-center bg-white rounded-lg shadow w-full ease-linear transition-all duration-150">
						<input
							className="focus:outline-none"
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
						<i className="fa-solid fa-search" />
					</div>
				</div>
			</div>
			<div className="break-words w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
									<button onClick={() => toggleSort("name")}><i className="fa-solid fa-filter" /></button>
									Name
								</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
									<button onClick={() => toggleSort("email")}><i className="fa-solid fa-filter" /></button>
									Email
								</th>
								<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
									<button onClick={() => toggleSort("gender")}><i className="fa-solid fa-filter" /></button>
									Gender
								</th>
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
							{teachers.map((teacher, id) => (
								<tr key={id} className="bg-white hover:bg-slate-100">
									<th className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
										<span className="font-bold">{teacher.user.firstname}</span>
									</th>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{teacher.user.email}</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{teacher.user.gender}</td>
									<td className={"whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
										<Link
											role="button"
											onClick={(e) => { e.preventDefault(); navigate("/users/" + teacher.user_id); }}
											className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-info" />
										</Link>
										<Link
											role="button"
											onClick={(e) => { e.stopPropagation(); showForm("edit", teacher); }}
											className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-pen-to-square" />
										</Link>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
