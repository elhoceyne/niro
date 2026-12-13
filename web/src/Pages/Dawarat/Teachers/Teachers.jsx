import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { TeacherForm } from "./TeacherForm";
import { useDeleteTeacher, useTeachers } from "@/hooks/useTeachers.js";
import { FormErrorBanner, InlineSpinner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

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

	const { totalPages, isLoading, error } = useTeachers({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
	});
	const { optimisticTeachers, deleteTeacher, deletingId } = useDeleteTeacher();

	const showForm = (action, data = {}) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const toggleSort = (field) => {
		setSortBy(field);
		setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
	};

	const allPerPage = Math.max(1, (Number(totalPages) || 1) * (Number(perPage) || 5));

	return (
		<SafeBoundary variant="section" title="Teachers error">
			{form && (
				<FormModal hide={hide} title="Teacher Form">
					<TeacherForm action={method} data={selected} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Teachers</h4>
			<div className="flex w-full justify-between align-middle items-center gap-2">
				<div className="flex flex-row py-4 flex-nowrap overflow-auto w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
					<div className="flex flex-col">
						<label>Teachers Per Page:</label>
						<select
							className="bg-canvas p-2 rounded-lg shadow ease-linear transition-all duration-150"
							value={perPage}
							onChange={(e) => setPerPage(e.target.value)}
						>
							<option value={allPerPage}>All</option>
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
							className="bg-canvas p-2 rounded-lg shadow ease-linear transition-all duration-150"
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
					<div className="flex flex-row flex-nowrap p-2 items-center bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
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

			<FormErrorBanner message={error} className="my-2" />

			<div className="break-words w-full shadow-lg overflow-auto border-0">
				{isLoading && optimisticTeachers.length === 0 ? (
					<TableSkeleton rows={5} columns={4} />
				) : (
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
										<button type="button" onClick={() => toggleSort("name")}>
											<i className="fa-solid fa-filter" />
										</button>{" "}
										Name
									</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
										<button type="button" onClick={() => toggleSort("email")}>
											<i className="fa-solid fa-filter" />
										</button>{" "}
										Email
									</th>
									<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
										<button type="button" onClick={() => toggleSort("gender")}>
											<i className="fa-solid fa-filter" />
										</button>{" "}
										Gender
									</th>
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
								{optimisticTeachers.map((teacher) => {
									const targetId = teacher.user_id ?? teacher.user?.id ?? teacher.id;
									const isDeleting = deletingId === targetId;
									return (
										<tr key={teacher.id ?? targetId} className="bg-canvas bg-surface">
											<th className="whitespace-nowrap border-accent text-left align-middle">
												<span className="font-bold">{teacher.user?.firstname}</span>
											</th>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{teacher.user?.email}
											</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{teacher.user?.gender}
											</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												<button
													type="button"
													disabled={deletingId !== null}
													onClick={() => navigate("/users/" + teacher.user_id)}
													className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
												>
													<i className="fa-solid fa-info" />
												</button>
												<button
													type="button"
													disabled={deletingId !== null}
													onClick={() => showForm("edit", teacher)}
													className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
												<button
													type="button"
													disabled={deletingId !== null}
													onClick={() => deleteTeacher(targetId)}
													className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
												>
													{isDeleting ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-trash" />}
												</button>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</div>

			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</SafeBoundary>
	);
}
