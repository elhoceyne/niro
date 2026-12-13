import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
	ActionButton,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useDeleteTeacher, useTeachers } from "@/hooks/useTeachers.js";
import { TeacherForm } from "./TeacherForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardTeachers() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [teacher, setTeacher] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const { totalPages, isLoading, error, reload } = useTeachers({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
	});

	const { optimisticTeachers, deleteTeacher, deletingId } = useDeleteTeacher();

	const showForm = (action, data) => {
		setMethod(action);
		setTeacher(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<SafeBoundary>
			{form ? (
				<FormModal hide={hide} title="Teacher Form">
					<TeacherForm action={method} data={teacher} hide={hide} />
				</FormModal>
			) : null}

			<div className="mb-3 flex items-center justify-between">
				<h4 className="font-bold text-foreground">Teachers</h4>
			</div>

			<div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
				<div />
				<div className="flex w-full flex-col sm:w-auto">
					<label className="text-xs font-medium text-muted" htmlFor="teachers-search">
						Search
					</label>
					<div className="mt-1 flex flex-row items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
						<input
							id="teachers-search"
							className="w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
							placeholder="Search teachers..."
							type="text"
							value={search}
							onChange={(event) => {
								setCurrentPage(1);
								setSearch(event.target.value);
							}}
						/>
						<i className="fa-solid fa-search text-muted" />
					</div>
				</div>
			</div>

			{error ? (
				<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
					<FormErrorBanner message={error} className="flex-1" />
					<ActionButton type="button" variant="secondary" onClick={reload}>
						Retry
					</ActionButton>
				</div>
			) : null}

			{isLoading ? (
				<TableSkeleton rows={5} columns={5} />
			) : (
				<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
							<tr>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									<button
										type="button"
										className="me-1.5 text-muted hover:text-foreground"
										onClick={() => {
											setSortBy("name");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									Name
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									<button
										type="button"
										className="me-1.5 text-muted hover:text-foreground"
										onClick={() => {
											setSortBy("email");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									Email
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									<button
										type="button"
										className="me-1.5 text-muted hover:text-foreground"
										onClick={() => {
											setSortBy("phone_numbers");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									Phone Number
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									Modules
								</th>
								<th className="bg-primary px-3 py-2 text-center text-xs font-semibold uppercase text-on-primary">
									<button
										type="button"
										onClick={() => showForm("add", {})}
										className="inline-flex w-full items-center justify-center gap-1.5 font-semibold uppercase"
									>
										<span>Add</span>
										<i className="fa-solid fa-plus" />
									</button>
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{optimisticTeachers.length === 0 ? (
								<tr>
									<td colSpan={5} className="px-4 py-8 text-center text-sm text-muted">
										No teachers found.
									</td>
								</tr>
							) : (
								optimisticTeachers.map((item, idx) => {
									const targetId = item.user?.id ?? item.user_id ?? item.id;
									const isDeleting = deletingId === targetId;
									return (
										<tr key={item.id ?? idx} className="bg-surface hover:bg-surface-elevated">
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle font-bold text-foreground">
												{item.user?.firstname}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-foreground">
												{item.user?.email}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-muted">
												{formatPhones(item.user?.phone_numbers)}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm capitalize text-foreground">
												{String(item.modules ?? "").replaceAll("|", ", ")}
											</td>
											<td className="flex items-center justify-evenly gap-2 whitespace-nowrap px-3 py-2.5 text-start">
												<button
													type="button"
													title="View teacher"
													aria-label="View teacher"
													onClick={() => navigate(`/users/${item.user_id}`)}
													className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-foreground shadow-sm transition-colors hover:bg-accent"
												>
													<i className="fa-solid fa-info" />
												</button>
												<button
													type="button"
													title="Edit teacher"
													aria-label="Edit teacher"
													onClick={() => showForm("edit", item)}
													className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-foreground shadow-sm transition-colors hover:text-warning"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
												<button
													type="button"
													title="Delete teacher"
													aria-label="Delete teacher"
													disabled={isDeleting}
													onClick={() => deleteTeacher(targetId)}
													className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-danger shadow-sm transition-colors hover:bg-danger/10 disabled:opacity-50"
												>
													{isDeleting ? (
														<InlineSpinner className="h-3.5 w-3.5" />
													) : (
														<i className="fa-solid fa-trash" />
													)}
												</button>
											</td>
										</tr>
									);
								})
							)}
						</tbody>
					</table>
				</div>
			)}

			<div className="my-4 flex flex-row justify-center gap-2">
				<ActionButton
					type="button"
					variant="secondary"
					disabled={currentPage <= 1 || isLoading}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward rtl:rotate-180" />
					<span>Previous</span>
				</ActionButton>
				<ActionButton
					type="button"
					variant="secondary"
					disabled={currentPage >= totalPages || isLoading}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					<span>Next</span>
					<i className="fa-solid fa-forward rtl:rotate-180" />
				</ActionButton>
			</div>
		</SafeBoundary>
	);
}
