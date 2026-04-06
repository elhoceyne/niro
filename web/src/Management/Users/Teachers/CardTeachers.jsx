import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { TeacherForm } from "./TeacherForm.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { teachersAtom, useTeachers, useDeleteTeacher } from "@/hooks/useTeachers.js";

export function CardTeachers() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [teacher, setTeacher] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages_local, setTotalPagesLocal] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const [teachers] = useAtom(teachersAtom);
	const totalPages = useTeachers({ page: currentPage, sortBy, sortDirection, perPage, search, gender });

	const { optimisticTeachers, deleteTeacher } = useDeleteTeacher();

	const showForm = (action, data) => {
		setMethod(action);
		setTeacher(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<>
			{form ? (
				<FormModal hide={hide} title={"Teacher Form"}>
					<TeacherForm action={method} data={teacher} hide={hide}></TeacherForm>
				</FormModal>
			) : (
				""
			)}
			<h4 className=" font-bold">Teachers</h4>
			<div className="flex w-full justify-between align-middle items-center mb-4 gap-2">
				<div></div>
				<div className="flex flex-col ">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 items-center bg-white rounded-lg shadow w-full ease-linear transition-all duration-150 ">
						<input
							className="focus:outline-none"
							type="text"
							value={search}
							onChange={(event) => setSearch(event.target.value)}
						></input>
						<i className="fa-solid fa-search"></i>
					</div>
				</div>
			</div>
			<div className="break-words w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className=" w-full border-collapse ">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>
									<button
										className=""
										onClick={(event) => {
											event.preventDefault();
											setSortBy("name");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter"></i>
									</button>
									Name
								</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>
									<button
										className=""
										onClick={(event) => {
											event.preventDefault();
											setSortBy("email");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter"></i>
									</button>
									Email
								</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>
									<button
										className=""
										onClick={(event) => {
											event.preventDefault();
											setSortBy("phone_number");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter"></i>
									</button>
									Phone Number
								</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Modules</th>
								<th className={" uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500"}>
									<Link
										className="w-full ease-linear "
										role={"button"}
										onClick={(event) => {
											event.preventDefault();
											showForm("add");
										}}
									>
										Add
										<i className="fa-solid fa-plus "></i>
									</Link>
								</th>
							</tr>
						</thead>
						<tbody>
							{optimisticTeachers.map((teacher, id) => {
								return (
									<tr key={id} className="bg-white hover:bg-slate-100">
										<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											<span className={"font-bold "}>{teacher.user.firstname}</span>
										</th>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{teacher.user.email}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{teacher.user.phone_number}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle capitalize"}>{teacher.modules.replace("|", ", ")}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
											<Link
												role={"button"}
												onClick={(event) => {
													event.preventDefault();
													navigate("/users/" + teacher.user_id);
												}}
												className="hover:text-blue-500 transition duration-150 ease-in-out  bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-info"></i>
											</Link>
											<Link
												role={"button"}
												onClick={(event) => {
													event.stopPropagation();
													showForm("edit", teacher);
												}}
												className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-pen-to-square"></i>
											</Link>
											<Link
												role={"button"}
												onClick={(event) => {
													event.stopPropagation();
													deleteTeacher(teacher.user.id);
												}}
												className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-trash"></i>
											</Link>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</div>
			<div className="flex flex-row justify-center gap-2 my-4 ">
				<button
					className="px-4 py-2  flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward "></i>
					Previous
				</button>
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next
					<i className="fa-solid fa-forward "></i>
				</button>
			</div>
		</>
	);
}
