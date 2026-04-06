import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { usersAtom, useUsers, useDeleteUser } from "@/hooks/useUsers.js";
import { UserForm } from "./UserForm.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";

export function CardUsers() {
	const navigate = useNavigate();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [user, setUser] = useState({});
	const [users] = useAtom(usersAtom);
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [role, setRole] = useState("");

	const totalPages = useUsers({ page: currentPage, sortBy, sortDirection, perPage, search, gender, role });
	const { optimisticUsers, deleteUser } = useDeleteUser();

	const showForm = (action, data) => {
		setMethod(action);
		setUser(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handlePageChange = (page) => setCurrentPage(page);

	return (
		<>
			{form ? (
				<FormModal hide={hide} title={"Level Form"} width={"50%"}>
					<UserForm action={method} data={user} hide={hide} />
				</FormModal>
			) : (
				""
			)}
			<h4 className=" font-bold">Users</h4>
			<div className="flex w-full justify-between align-middle items-center gap-2">
				<div className="flex flex-row flex-nowrap overflow-auto w-3/4 gap-2 whitespace-nowrap scrollbar-hide ">
					<div className="flex flex-col my-2">
						<label>Role Filter:</label>
						<select
							value={role}
							className="my-2 p-2 bg-white rounded-lg shadow ease-linear transition-all duration-150 "
							onChange={(event) => {
								setRole(event.target.value);
							}}
						>
							<option value="">All</option>
							<option value="teacher">Teacher</option>
							<option value="student">Student</option>
							<option value="admin">Amin</option>
							<option value="sub-admin">Sub-Admin</option>
							<option value="employee">Employee</option>
						</select>
					</div>
				</div>
				<div className="flex flex-col my-2">
					<label>Search</label>
					<div className="flex p-2 my-2 items-center flex-row flex-nowrap bg-white rounded-lg shadow w-full ease-linear transition-all duration-150 ">
						<input
							className="focus:outline-none"
							type="text"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
							}}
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
											setSortBy("role");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter"></i>
									</button>
									Role
								</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>
									<button
										className=""
										onClick={(event) => {
											event.preventDefault();
											setSortBy("gender");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter"></i>
									</button>
									Gender
								</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Phone Number</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Actions</th>
							</tr>
						</thead>
						<tbody>
							{optimisticUsers.map((u, id) => (
								<tr key={id} className="bg-white hover:bg-slate-100">
									<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
										<span className={"font-bold "}>{u.firstname}</span>
									</th>
									<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{u.email}</td>
									<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{u.role}</td>
									<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{u.gender}</td>
									<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{u.phone_number}</td>
									<td className={" whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
										<Link
											role={"button"}
											onClick={(event) => {
												event.preventDefault();
												navigate("/users/" + u.id);
											}}
											className="hover:text-blue-500 transition duration-150 ease-in-out  bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-info"></i>
										</Link>
										<Link
											role={"button"}
											onClick={(event) => {
												event.stopPropagation();
												showForm("edit", u);
											}}
											className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-pen-to-square"></i>
										</Link>
										{u.role === "employee" ? (
											<Link
												role={"button"}
												onClick={(event) => {
													event.stopPropagation();
													deleteUser(u.id);
												}}
												className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-trash"></i>
											</Link>
										) : (
											""
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
			<div className="flex flex-row justify-center gap-4 my-4 ">
				<button
					className=" shadow hover:shadow-lg px-4 py-2 gap-4 flex items-center bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === 1}
					onClick={() => handlePageChange(currentPage - 1)}
				>
					<i className="fa-solid fa-backward "></i>
					Previous
				</button>
				<button
					className=" shadow hover:shadow-lg px-4 py-2 gap-4 flex items-center bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === totalPages}
					onClick={() => handlePageChange(currentPage + 1)}
				>
					Next
					<i className="fa-solid fa-forward "></i>
				</button>
			</div>
		</>
	);
}
