import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useClients } from "@/hooks/useClients.js";
import { ClientForm } from "./ClientForm";

export function Clients() {
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const navigate = useNavigate();

	const { clients, totalPages, isLoading, reload } = useClients({
		page: currentPage,
		perPage,
		search,
		sortBy,
		sortDirection,
	});

	const showForm = (action, data = {}) => {
		setMethod(action);
		setClient(data);
		setForm(true);
	};
	const hide = () => setForm(false);
	const toggleSort = (field) => {
		setSortBy(field);
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	const allCount = Math.max(1, (Number(totalPages) || 1) * (Number(perPage) || 5));

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Client Form">
					<ClientForm action={method} data={client} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Clients</h4>
			<div className="flex w-full justify-between align-middle items-center gap-2">
				<div className="flex flex-row flex-nowrap overflow-auto w-3/4 py-4 gap-2 whitespace-nowrap scrollbar-hide">
					<div className="flex flex-col">
						<label>Clients Per Page:</label>
						<select
							className="bg-canvas p-2 rounded-lg shadow ease-linear transition-all duration-150"
							value={perPage}
							onChange={(e) => setPerPage(e.target.value)}
						>
							<option value={allCount}>All</option>
							<option value="5">5</option>
							<option value="10">10</option>
							<option value="20">20</option>
							<option value="50">50</option>
						</select>
					</div>
				</div>
				<div className="flex flex-col my-4">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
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
			<SafeBoundary title="Unable to display clients table" onReset={reload}>
				{isLoading ? (
					<TableSkeleton rows={6} columns={4} />
				) : (
					<div className="w-full shadow-lg overflow-auto border-0">
						<div className="w-full">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
											<button type="button" onClick={() => toggleSort("name")}>
												<i className="fa-solid fa-filter" />
											</button>
											Name
										</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
											<button type="button" onClick={() => toggleSort("email")}>
												<i className="fa-solid fa-filter" />
											</button>
											Email
										</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
											<button type="button" onClick={() => toggleSort("phone_numbers")}>
												<i className="fa-solid fa-filter" />
											</button>
											Phone Number
										</th>
										<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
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
									{clients.map((c, idx) => (
										<tr key={c.id ?? idx} className="bg-canvas bg-surface">
											<th className="whitespace-nowrap border-accent text-left align-middle">
												<span className="font-bold">{c.name}</span>
											</th>
											<td className="whitespace-nowrap border-accent text-left align-middle">{c.email}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{c.phone_numbers}</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												<button
													type="button"
													onClick={() => navigate("/library/clients/" + c.id)}
													className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-info" />
												</button>
												<button
													type="button"
													onClick={() => showForm("edit", c)}
													className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				)}
			</SafeBoundary>
			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					type="button"
					className="flex items-center justify-center gap-4 px-4 py-2 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage <= 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					type="button"
					className="flex items-center justify-center gap-4 px-4 py-2 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage >= totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
