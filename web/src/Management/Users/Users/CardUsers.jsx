import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
	ActionButton,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useDeleteUser, useUsersQuery } from "@/hooks/useUsers.js";
import { UserForm } from "./UserForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardUsers() {
	const { t } = useTranslation();
	const navigate = useNavigate();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [user, setUser] = useState({});
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [role, setRole] = useState("");

	const { totalPages, isLoading, error, reload } = useUsersQuery({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
		role,
	});
	const { optimisticUsers, deleteUser, deletingId } = useDeleteUser();

	const showForm = (action, data) => {
		setMethod(action);
		setUser(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handlePageChange = (page) => setCurrentPage(page);

	return (
		<SafeBoundary>
			{form ? (
				<FormModal hide={hide} title={t("usersFormModal")}>
					<UserForm action={method} data={user} hide={hide} />
				</FormModal>
			) : null}

			<div className="mb-3 flex items-center justify-between">
				<h4 className="font-bold text-foreground">{t("usersTitle")}</h4>
				<ActionButton type="button" onClick={() => showForm("add", {})}>
					<i className="fa-solid fa-plus" />
					<span>{t("usersAddUser")}</span>
				</ActionButton>
			</div>

			<div className="mb-4 flex w-full flex-wrap items-center justify-between gap-3">
				<div className="flex flex-row gap-3">
					<div className="flex flex-col">
						<label className="text-xs font-medium text-muted" htmlFor="users-role-filter">
							{t("usersRoleFilter")}
						</label>
						<select
							id="users-role-filter"
							value={role}
							className="mt-1 rounded-lg border border-border bg-surface p-2 text-sm text-foreground shadow-sm"
							onChange={(event) => {
								setCurrentPage(1);
								setRole(event.target.value);
							}}
						>
							<option value="">{t("roleAll")}</option>
							<option value="teacher">{t("roleTeacher")}</option>
							<option value="student">{t("roleStudent")}</option>
							<option value="admin">{t("roleAdmin")}</option>
							<option value="sub-admin">{t("roleSubAdmin")}</option>
							<option value="employee">{t("roleEmployee")}</option>
						</select>
					</div>
				</div>

				<div className="flex flex-col">
					<label className="text-xs font-medium text-muted" htmlFor="users-search">
						{t("commonSearch")}
					</label>
					<div className="mt-1 flex flex-row items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
						<input
							id="users-search"
							className="bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
							placeholder={t("usersSearchPlaceholder")}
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

			{error && !isLoading ? (
				<div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
					<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" onClick={reload}>
						{t("commonRetry")}
					</ActionButton>
				</div>
			) : null}

			{isLoading ? (
				<TableSkeleton rows={5} columns={6} />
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
											setSortBy("firstname");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									{t("colName")}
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
									{t("colEmail")}
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									<button
										type="button"
										className="me-1.5 text-muted hover:text-foreground"
										onClick={() => {
											setSortBy("role");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									{t("colRole")}
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									<button
										type="button"
										className="me-1.5 text-muted hover:text-foreground"
										onClick={() => {
											setSortBy("gender");
											setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
										}}
									>
										<i className="fa-solid fa-filter" />
									</button>
									{t("colGender")}
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									{t("colPhone")}
								</th>
								<th className="px-3 py-3 text-start text-xs font-semibold uppercase text-foreground">
									{t("commonActions")}
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{optimisticUsers.length === 0 ? (
								<tr>
									<td colSpan={6} className="px-4 py-8 text-center text-sm text-muted">
										{t("usersEmpty")}
									</td>
								</tr>
							) : (
								optimisticUsers.map((u, idx) => {
									const isDeleting = deletingId === u.id;
									return (
										<tr key={u.id ?? idx} className="bg-surface hover:bg-surface-elevated">
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle font-bold text-foreground">
												{u.firstname}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-foreground">
												{u.email}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm capitalize text-foreground">
												{u.role}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm capitalize text-foreground">
												{u.gender}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-muted">
												{formatPhones(u.phone_numbers)}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-start">
												<div className="flex items-center justify-start gap-2">
													<button
														type="button"
														title="View user"
														onClick={() => navigate(`/users/${u.id}`)}
														className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-foreground shadow-sm transition-colors hover:bg-accent"
													>
														<i className="fa-solid fa-info" />
													</button>
													<button
														type="button"
														title="Edit user"
														disabled={deletingId !== null}
														onClick={() => showForm("edit", u)}
														className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-foreground shadow-sm transition-colors hover:text-warning disabled:cursor-not-allowed disabled:opacity-50"
													>
														<i className="fa-solid fa-pen-to-square" />
													</button>
													{u.role === "employee" ? (
														<button
															type="button"
															title="Delete user"
															disabled={deletingId !== null}
															onClick={() => deleteUser(u.id)}
															className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-danger shadow-sm transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-50"
														>
															{isDeleting ? (
																<InlineSpinner className="h-3.5 w-3.5" />
															) : (
																<i className="fa-solid fa-trash" />
															)}
														</button>
													) : null}
												</div>
											</td>
										</tr>
									);
								})
							)}
						</tbody>
					</table>
				</div>
			)}

			<div className="my-4 flex flex-row justify-center gap-4">
				<ActionButton
					type="button"
					variant="secondary"
					disabled={currentPage <= 1 || isLoading}
					onClick={() => handlePageChange(currentPage - 1)}
				>
					<i className="fa-solid fa-backward rtl:rotate-180" />
					<span>Previous</span>
				</ActionButton>
				<ActionButton
					type="button"
					variant="secondary"
					disabled={currentPage >= totalPages || isLoading}
					onClick={() => handlePageChange(currentPage + 1)}
				>
					<span>Next</span>
					<i className="fa-solid fa-forward rtl:rotate-180" />
				</ActionButton>
			</div>
		</SafeBoundary>
	);
}
