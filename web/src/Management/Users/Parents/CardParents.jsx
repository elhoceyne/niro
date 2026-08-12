import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { ParentForm } from "./ParentForm";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { parentsAtom, useParents, useDeleteParent } from "@/hooks/useParents.js";

export function CardParents() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [parent, setParent] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender, setGender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const [parents] = useAtom(parentsAtom);
	const totalPages = useParents({ page: currentPage, sortBy, sortDirection, perPage, search, gender });

	const { optimisticParents, deleteParent } = useDeleteParent();

	const showForm = (action, data) => {
		setMethod(action);
		setParent(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<>
			{form ? (
				<FormModal hide={hide} title={"Parent Form"}>
					<ParentForm action={method} data={parent} hide={hide}></ParentForm>
				</FormModal>
			) : (
				""
			)}
			<h4 className=" font-bold">Parents</h4>
			<div className="flex w-full justify-between align-middle items-center gap-2">
				<div className="flex flex-row flex-nowrap overflow-auto w-3/4 py-4 gap-2 whitespace-nowrap scrollbar-hide ">
					<div className="flex flex-col ">
						<label>Students Per Page:</label>
						<select
							className="bg-canvas p-2 rounded-lg shadow ease-linear transition-all duration-150 "
							value={perPage}
							onChange={(event) => setPerPage(event.target.value)}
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
							className="bg-canvas p-2 rounded-lg shadow ease-linear transition-all duration-150 "
							onChange={(event) => setGender(event.target.value)}
						>
							<option value="">All</option>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
					</div>
				</div>
				<div className="flex flex-col my-4 ">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 items-center bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150 ">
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
								<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>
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
								<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>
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
								<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>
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
								<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Phone Number</th>
								<th className={" uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary"}>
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
							{optimisticParents.map((parent, id) => {
								return (
									<tr key={id} className="bg-canvas ">
										<th className={" whitespace-nowrap  border-accent text-left align-middle"}>
											<span className={"font-bold "}>{parent.user.firstname}</span>
										</th>
										<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{parent.user.email}</td>
										<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{parent.user.gender}</td>
										<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{parent.user.phone_numbers}</td>
										<td className={" whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2"}>
											<Link
												role={"button"}
												onClick={(event) => {
													event.preventDefault();
													navigate("/users/" + parent.user_id);
												}}
												className="hover:text-foreground transition duration-150 ease-in-out  bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-info"></i>
											</Link>
											<Link
												role={"button"}
												onClick={(event) => {
													event.stopPropagation();
													showForm("edit", parent);
												}}
												className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-pen-to-square"></i>
											</Link>
											<Link
												role={"button"}
												onClick={(event) => {
													event.stopPropagation();
													deleteParent(parent.user.id);
												}}
												className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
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
			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					className=" flex items-center justify-center gap-4 px-4 py-2 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward "></i>
					Previous
				</button>
				<button
					className="flex items-center justify-center gap-4 px-4 py-2 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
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
